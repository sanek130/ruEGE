import { Router } from 'express';
import { createHash } from 'node:crypto';
import { ActivityLog, Attempt, Task, User, isId } from '../models/index.js';
import { requireAdmin } from '../lib/auth.js';
import { catalogTasks, catalogTaskSeeds } from '../lib/catalog.js';
import { publicTask } from '../lib/present.js';
import { wrap, fail } from '../lib/util.js';
import { taskMeta } from '../../shared/subjects/index.js';
import { previewBody } from '../../shared/dsl.js';
import { scoreAnswer } from '../../shared/scoring.js';

const r = Router();
r.use(requireAdmin);

const compact = (value) => String(value ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();
const fingerprint = (task) => createHash('sha256').update(JSON.stringify([
  task.n, compact(task.instruction), compact(previewBody(task.body || '')),
])).digest('hex');

async function inspect(input, actor) {
  if (!Array.isArray(input) || !input.length || input.length > 200) fail(400, 'Передайте JSON-массив из 1–200 заданий');
  const stored = await Task.find({ subject: 'russian' }).select('n body instruction').lean();
  const known = new Set([...catalogTasks, ...stored].map(fingerprint));
  const result = [];
  for (const [index, raw] of input.entries()) {
    const n = Number(raw?.n);
    const meta = taskMeta('russian', n);
    const issue = (message) => result.push({ row: index + 1, status: 'invalid', message });
    if (!meta || !Number.isInteger(n) || ![1, 2, 3].includes(raw?.difficulty)) {
      issue('Укажите номер задания и сложность от 1 до 3.');
      continue;
    }
    const text = ['instruction', 'body', 'answer', 'explanation'];
    if (text.some((field) => typeof raw[field] !== 'string' || raw[field].length > 12000) ||
        !raw.instruction.trim() || !raw.body.trim() || !raw.explanation.trim()) {
      issue('Нужны текстовые поля instruction, body, answer и explanation.');
      continue;
    }
    if (!meta.types.some(([type]) => type === raw.type) || !['word', 'digits', 'sequence', 'essay'].includes(raw.answerType)) {
      issue('Укажите допустимый подтип и формат ответа.');
      continue;
    }
    if ((meta.answer === 'essay') !== (raw.answerType === 'essay') || raw.passage || raw.matching) {
      issue('Импорт поддерживает только самостоятельные задания без отдельных текстов и таблиц соответствия.');
      continue;
    }
    const task = { subject: 'russian', n, difficulty: raw.difficulty, type: raw.type, answerType: raw.answerType,
      author: actor, visibility: 'private', rules: meta.rules, ...Object.fromEntries(text.map((field) => [field, raw[field].trim()])) };
    if (task.answerType !== 'essay' && (!task.answer || task.answer.split('|').some((answer) =>
      !scoreAnswer({ ...task, auto: meta.auto, max: meta.max }, answer).correct))) {
      issue('Алгоритм проверки не принимает указанный ключ.');
      continue;
    }
    task.importKey = fingerprint(task);
    if (known.has(task.importKey)) { result.push({ row: index + 1, status: 'duplicate', message: 'Совпадение условия и номера' }); continue; }
    known.add(task.importKey);
    result.push({ row: index + 1, status: 'ready', task });
  }
  return result;
}

r.post('/import/tasks', wrap(async (req, res) => {
  const result = await inspect(req.body.tasks, req.user._id);
  if (req.body.commit !== true) return res.json({ rows: result });
  if (result.some((row) => row.status === 'invalid')) fail(400, 'Исправьте ошибки перед импортом');
  const rows = result.filter((row) => row.status === 'ready');
  const imported = rows.length ? await Task.bulkWrite(rows.map(({ task }) => ({
    updateOne: { filter: { importKey: task.importKey }, update: { $setOnInsert: task }, upsert: true },
  }))) : null;
  const created = imported?.upsertedCount || 0;
  await ActivityLog.create({ actor: req.user._id, action: 'tasks.import', details: { created, skipped: result.length - created } });
  res.json({ created, skipped: result.length - created });
}));

r.get('/tasks', wrap(async (req, res) => {
  const authored = await Task.find({ seedKey: { $nin: catalogTaskSeeds } }).sort({ createdAt: -1 }).lean();
  const problem = req.query.problem;
  const n = Number(req.query.n);
  const matches = [...authored, ...catalogTasks].filter((task) => (!n || task.n === n) &&
    (problem === 'key' ? task.answerType !== 'essay' && (!task.answer || (task.answerStatus && task.answerStatus !== 'ok')) :
      problem === 'explanation' ? !task.explanation : problem === 'hidden' ? task.visibility === 'private' : true));
  const page = Math.max(0, Math.min(10000, Math.trunc(Number(req.query.page) || 0)));
  res.json({ total: matches.length, items: matches.slice(page * 20, page * 20 + 20).map((task) => publicTask(task, { full: true })) });
}));

r.patch('/tasks/:id/visibility', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Задание не найдено');
  if (req.body.visibility !== 'private') fail(400, 'Доступно только скрытие задания');
  const task = await Task.findOneAndUpdate({ _id: req.params.id, seedKey: { $nin: catalogTaskSeeds } }, { visibility: 'private' }, { new: true });
  if (!task) fail(404, 'Задание из каталога меняется в репозитории');
  await ActivityLog.create({ actor: req.user._id, action: 'tasks.hide', details: { task: task._id } });
  res.json({ ok: true });
}));

r.get('/analytics', wrap(async (req, res) => {
  const since = new Date(Date.now() - 7 * 86400e3);
  const [active, created, attempts, finished] = await Promise.all([
    User.countDocuments({ lastSeen: { $gte: since } }), User.countDocuments({ createdAt: { $gte: since } }),
    Attempt.countDocuments({ startedAt: { $gte: since } }),
    Attempt.countDocuments({ startedAt: { $gte: since }, status: 'finished' }),
  ]);
  res.json({ active, created, attempts, finished });
}));

r.get('/log', wrap(async (req, res) => {
  res.json({ items: await ActivityLog.find({}).sort({ createdAt: -1 }).limit(100).select('action details createdAt').lean() });
}));

export default r;
