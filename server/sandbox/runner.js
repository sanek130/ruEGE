// server/sandbox/runner.js
// SANDBOX RUNNER — изолированный запуск кода учеников (Python).
// Статус: ДОПИСАНО — dockerRun реализован через dockerode.
// Осталось на потом (см. roadmap): Redis-кеш вместо Map, очередь bull при нагрузке,
// образы Pascal/Kumir.
//
// АРХИТЕКТУРА:
//   Основной Express-сервер → прокси POST /api/run → этот сервис (:4001) → Docker
//   Никогда не запускать child_process прямо в Express — только через этот сервис.
//
// Запуск сервиса:  node server/sandbox/runner.js
// Сборка образа:   docker build -t ruege-sandbox server/sandbox/
// Переменные:      RUNNER_PORT (4001), SANDBOX_IMAGE (ruege-sandbox)

import express from 'express';
import crypto from 'crypto';
import Docker from 'dockerode'; // npm install dockerode

const app = express();
app.use(express.json({ limit: '64kb' }));

const PORT = Number(process.env.RUNNER_PORT || 4001);
const IMAGE = process.env.SANDBOX_IMAGE || 'ruege-sandbox';
const MAX_TIMEOUT_MS = 5000;
const MAX_MEMORY_KB = 65536; // 64 MB

const docker = new Docker();

// ── Кеш результатов по хешу (lang + code + stdin + tests) ───────────────────
// TODO: заменить на Redis для production (TTL тот же)
const runCache = new Map();
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX = 2000;

const cacheKey = (s) => crypto.createHash('sha256').update(s).digest('hex');

function cacheGet(key) {
  const rec = runCache.get(key);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) { runCache.delete(key); return null; }
  return rec.value;
}

function cacheSet(key, value) {
  if (runCache.size >= CACHE_MAX) {
    const oldest = [...runCache.entries()].sort((a, b) => a[1].at - b[1])[0];
    if (oldest) runCache.delete(oldest[0]);
  }
  runCache.set(key, { value, at: Date.now(), expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Rate limit in-memory (на пользователя/минуту) ───────────────────────────
// TODO: production — Redis sliding window
const userRunCounts = new Map();
const RATE_LIMIT_PER_MINUTE = 30;

function checkRateLimit(userId) {
  const now = Date.now();
  const rec = userRunCounts.get(userId) || { count: 0, resetAt: now + 60_000 };
  if (now > rec.resetAt) { rec.count = 0; rec.resetAt = now + 60_000; }
  if (rec.count >= RATE_LIMIT_PER_MINUTE) return false;
  rec.count++;
  userRunCounts.set(userId, rec);
  return true;
}

// ── Нормализация вывода ──────────────────────────────────────────────────────
function normalizeOutput(raw) {
  return (raw || '').trim().replace(/\r\n/g, '\n');
}

function checkTest(actual, expected) {
  return normalizeOutput(actual) === normalizeOutput(expected);
}

// ── Разбор demultiplexed-потока Docker ([type][0][len:32bit][payload]) ──────
function parseDockerStream(buf) {
  let stdout = '';
  let stderr = '';
  let pos = 0;
  while (pos + 8 <= buf.length) {
    const type = buf[pos];
    const len = buf.readUInt32BE(pos + 4);
    const payload = buf.subarray(pos + 8, Math.min(pos + 8 + len, buf.length));
    if (type === 1) stdout += payload.toString('utf8');
    else if (type === 2) stderr += payload.toString('utf8');
    pos += 8 + len;
  }
  return { stdout, stderr };
}

// ── Запуск кода в изолированном контейнере ───────────────────────────────────
// Код передаётся base64-строкой и раскладывается в /tmp/main.py обвязкой sh.
// Возвращает { stdout, stderr, exitCode, timeMs, memoryKB, killed }.
async function runInDocker({ code, stdin = '', timeoutMs = MAX_TIMEOUT_MS, memoryKB = MAX_MEMORY_KB }) {
  const t0 = Date.now();
  const codeB64 = Buffer.from(code, 'utf8').toString('base64');

  const cmd = [
    '/bin/sh', '-c',
    `printf '%s' '${codeB64}' | base64 -d > /tmp/main.py && python3 /tmp/main.py`,
  ];

  const container = await docker.createContainer({
    Image: IMAGE,
    Cmd: cmd,
    AttachStdout: true,
    AttachStderr: true,
    Tty: false,
    OpenStdin: Boolean(stdin),       // если есть stdin ученика — подключаем
    NetworkMode: 'none',             // изоляция: нет сети
    Memory: memoryKB * 1024,
    MemorySwap: memoryKB * 1024,     // запрет swap
    CpuShares: 512,                  // ~полъядра при двух ядрах
    ReadonlyRootfs: true,
    Tmpfs: { '/tmp': 'rw,noexec,nosuid,size=16m' },
    SecurityOpt: ['no-new-privileges'],
    User: '1001:1001',               // пользователь sandbox из Dockerfile
    Env: ['PYTHONDONTWRITEBYTECODE=1', 'PYTHONUNBUFFERED=1'],
    WorkingDir: '/tmp',
  });

  try {
    const stream = await container.attach({ stream: true, stdout: true, stderr: true, logs: true });
    await container.start();

    // Жёсткий таймаут: убиваем контейнер по истечении времени
    let killed = false;
    const killer = setTimeout(() => {
      killed = true;
      container.kill({ signal: 'SIGKILL' }).catch(() => {});
    }, timeoutMs);

    if (stdin) {
      // Отправляем stdin ученика в процесс (небольшой объём — в один chunk)
      try { await container.getStream().end(Buffer.from(String(stdin), 'utf8')); } catch { /* ок */ }
    }

    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    clearTimeout(killer);

    const inspect = await container.inspect();
    const exitCode = inspect.State?.ExitCode ?? 0;
    const { stdout, stderr } = parseDockerStream(Buffer.concat(chunks));

    return {
      stdout,
      stderr,
      exitCode,
      timeMs: Date.now() - t0,
      memoryKB: Math.max(((inspect.State?.SizeRw || 0) >> 10), 0),
      killed: killed || exitCode === 137,
    };
  } finally {
    await container.remove({ force: true }).catch(() => {});
  }
}

// ── POST /api/run ─────────────────────────────────────────────────────────────
// Body:  { taskId, lang, code, stdin?, userId?, examMode?, tests[]? }
// Tests: [{ id, stdin?, expectedStdout, hidden? }]
// Resp:  { runId, stdout, stderr, exitCode, timeMs, memoryKB, killed, passedTests[], cached? }
app.post('/api/run', async (req, res) => {
  const { taskId, lang = 'python', code, stdin = '', userId, examMode = false, tests = [] } = req.body;

  if (!code) return res.status(400).json({ error: 'code is required' });

  const uid = String(userId || req.ip || 'anon');
  if (!checkRateLimit(uid)) {
    return res.status(429).json({ error: 'Слишком много запусков. Подождите минуту.' });
  }

  // TODO: добавить 'pascal' (pabc) и 'kumir' когда появятся образы
  const allowedLangs = ['python', 'sympy'];
  if (!allowedLangs.includes(lang)) {
    return res.status(400).json({ error: `Язык ${lang} не поддерживается` });
  }

  const runId = crypto.randomUUID();

  // Кеш identical-запусков (тренировка): одинаковый код+stdin → без Docker
  const key = cacheKey(`${lang}\n${code}\n${stdin}`);
  const cached = cacheGet(key);
  if (cached && tests.length === 0) {
    return res.json({ ...cached, runId, cached: true });
  }

  try {
    let lastResult = null;
    const passedTests = [];

    if (tests.length > 0) {
      // Multi-test run: каждый тест отдельным запуском со своим stdin.
      // В examMode скрытые тесты сервер гоняет сам, клиент видит только 🔒.
      for (const test of tests) {
        if (examMode && test.hidden) {
          passedTests.push({ id: test.id, hidden: true, passed: null });
          continue;
        }
        const result = await runInDocker({
          code,
          stdin: typeof test.stdin === 'string' ? test.stdin : stdin,
        });
        lastResult = result;
        passedTests.push({
          id: test.id,
          passed: checkTest(result.stdout, test.expectedStdout),
          actual: result.stdout.slice(0, 2000),
          expected: String(test.expectedStdout ?? '').slice(0, 2000),
        });
      }
    } else {
      lastResult = await runInDocker({ code, stdin });
    }

    const response = {
      runId,
      taskId,
      stdout: lastResult?.stdout ?? '',
      stderr: lastResult?.stderr ?? '',
      exitCode: lastResult?.exitCode ?? 0,
      timeMs: lastResult?.timeMs ?? 0,
      memoryKB: lastResult?.memoryKB ?? 0,
      killed: lastResult?.killed ?? false,
      passedTests,
    };

    if (tests.length === 0) cacheSet(key, response);

    // Логируем запуск (учитель видит сколько раз ученик гонял код)
    // TODO: пробросить в основной сервер: POST /api/log { kind:'code_run', userId, taskId,
    //       runId, timeMs, passedCount, totalTests, examMode } — endpoint ещё не реализован
    console.log(`[runner] run ${runId} task=${taskId} user=${uid} exit=${response.exitCode} ${response.timeMs}ms`);

    return res.json(response);
  } catch (err) {
    console.error('[runner] error:', err.message);
    return res.status(500).json({ error: 'Ошибка запуска: ' + err.message, runId });
  }
});

// ── GET /api/healthz ──────────────────────────────────────────────────────────
app.get('/api/healthz', (_req, res) => res.json({ ok: true, port: PORT, image: IMAGE }));

app.listen(PORT, () => {
  console.log(`[runner] sandbox service on :${PORT}, image=${IMAGE}`);
});

export default app;