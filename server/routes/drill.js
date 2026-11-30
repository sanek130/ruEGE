// Тренинг теории: нескончаемый тренажёр. Экран «конец» не предусмотрен —
// на каждый запрос строится новый вопрос, а серия и счёт живут в DrillStat.
// Три механики: (1) реальное задание с подтверждённым эталоном, (2) ударение
// с дистракторами, (3) вопрос по правилу из реестра — резерв, чтобы любая
// категория оставалась играбельной.
import { Router } from 'express';
import { DrillStat, User } from '../models/index.js';
import { requireAuth } from '../lib/auth.js';
import {
  DRILL_CATEGORIES, DRILL_CATEGORY_BY_ID, tasksByN, solvedByN,
  stressPool, rulesByN, promptVariants, distractorsFor,
} from '../lib/drillbank.js';

const router = Router();
const day = () => new Date().toISOString().slice(0, 10);
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 10);

// Выданные вопросы: qid -> {answer, explain, taskId}. Живут в памяти процесса.
const ISSUED = new Map();
const ISSUED_MAX = 5000;
function remember(q) {
  ISSUED.set(q.id, { answer: q.answer, explain: q.explain, taskId: q.taskId, kind: q.kind });
  if (ISSUED.size > ISSUED_MAX) ISSUED.delete(ISSUED.keys().next().value);
}

// Недавно заданные вопросы, чтобы тренажёр не повторялся, пока есть свежие.
// Хранится в памяти: при перезапуске повторяемость не важна.
const RECENT = new Map();
const RECENT_MAX = 400;
function trimmed(map) {
  if (map.size <= RECENT_MAX) return;
  for (const k of [...map.keys()].slice(0, map.size - RECENT_MAX)) map.delete(k);
}

// ---------- механика 1: ударение ----------
function stressQuestion() {
  const pool = stressPool();
  if (pool.length < 4) return null;
  const fresh = pool.filter((p) => !RECENT.has(`s:${p.word}`));
  const right = pick(fresh.length ? fresh : pool);
  RECENT.set(`s:${right.word}`, Date.now());
  trimmed(RECENT);
  const vowels = [...right.word].map((c, i) => (/[аеёиоуыэюя]/.test(c) ? i : -1)).filter((i) => i >= 0);
  const correctForm = right.form;
  const stressIdx = [...correctForm].findIndex((c) => /[А-ЯЁ]/.test(c) || c === 'Ё');
  const correctVowel = vowels.indexOf(stressIdx);
  if (correctVowel < 0 || vowels.length < 3) return null;

  const distractors = [];
  for (const vi of shuffle(vowels.map((_, k) => k))) {
    if (vi === correctVowel) continue;
    const target = vowels[vi];
    const f = [...right.word].map((c, i) => (i === target ? c.toUpperCase() : c)).join('');
    if (f !== correctForm && !distractors.includes(f)) distractors.push(f);
    if (distractors.length >= 3) break;
  }
  if (distractors.length < 3) return null;

  const options = shuffle([correctForm, ...distractors]);
  return {
    q: `Выберите верное ударение в слове «${right.word}»`,
    options,
    answer: options.indexOf(correctForm),
    explain: `**${correctForm}** — верное ударение. Форма взята из орфоэпического разбора задания 4.`,
  };
}

// ---------- механика 2: реальное задание ----------
function taskQuestion(n) {
  const list = solvedByN(n);
  if (!list.length) return null;
  const fresh = list.filter((t) => !RECENT.has(`t:${t.seedKey}`));
  const t = pick(fresh.length ? fresh : list);
  RECENT.set(`t:${t.seedKey}`, Date.now());
  trimmed(RECENT);
  return {
    taskId: String(t._id),
    explain: t.explanation || '',
    answer: t.answer,
  };
}

// ---------- механика 3: вопрос по правилу ----------
// Проверяем узнавание правила: показываем формулировку и просим его название.
function ruleQuestion(n) {
  const list = rulesByN(n);
  if (!list.length) return null;
  // если правило уже спрашивали, пока не отработали остальные — смещаемся к
  // наименее спрашиваемому: у некоторых номеров правил всего два.
  // у номера может быть всего два правила — тогда набираем варианты
  // формулировки одного и того же правила, чтобы вопрос не повторялся
  const pairs = [];
  for (const r of list) for (const v of promptVariants(r)) pairs.push({ rule: r, prompt: v });
  const fresh = pairs.filter((p) => !RECENT.has(`p:${p.rule.key}|${p.prompt}`));
  const chosen = pick(fresh.length ? fresh : pairs);
  const right = chosen.rule;
  RECENT.set(`p:${right.key}|${chosen.prompt}`, Date.now());
  trimmed(RECENT);
  const options = shuffle([right.title, ...distractorsFor(right, n)]);
  if (options.length < 4) return null;
  return {
    q: `Как называется правило?\n\n«${chosen.prompt}»`,
    options,
    answer: options.indexOf(right.title),
    explain: `**${right.title}** (задание ${n}). ${right.text.slice(0, 700)}`,
  };
}

export function buildQuestion(catId) {
  const cat = DRILL_CATEGORY_BY_ID[catId];
  if (!cat) return null;
  if (catId === 'stress') {
    const q = stressQuestion();
    if (q) return { id: uid(), cat: catId, kind: 'choice', ...q };
  }
  // сначала пробуем настоящее задание с эталоном, затем правило, затем ударение
  const tq = taskQuestion(cat.n);
  if (tq) return { id: uid(), cat: catId, kind: 'task', ...tq };
  const rq = ruleQuestion(cat.n);
  if (rq) return { id: uid(), cat: catId, kind: 'choice', ...rq };
  const sq = stressQuestion();
  return sq ? { id: uid(), cat: catId, kind: 'choice', ...sq } : null;
}

router.get('/categories', (req, res) => {
  res.json(DRILL_CATEGORIES.map((c) => ({
    ...c,
    count: tasksByN(c.n).length,
    solved: solvedByN(c.n).length,
    rules: rulesByN(c.n).length,
  })));
});

// Следующий вопрос — бесконечный поток.
router.get('/:cat/next', (req, res) => {
  if (!DRILL_CATEGORY_BY_ID[req.params.cat]) return res.status(404).json({ error: 'Категория не найдена' });
  const q = buildQuestion(req.params.cat);
  if (!q) return res.status(404).json({ error: 'Нет вопросов в категории' });
  remember(q);
  const { answer, explain, ...pub } = q;
  res.json({ question: pub });
});

router.post('/:cat/answer', requireAuth, async (req, res) => {
  const { cat } = req.params;
  if (!DRILL_CATEGORY_BY_ID[cat]) return res.status(404).json({ error: 'Категория не найдена' });
  const { qid, chosen } = req.body || {};
  const rec = ISSUED.get(qid);
  if (!rec) return res.status(400).json({ error: 'Вопрос устарел, начните заново' });

  let ok = false;
  const answer = rec.answer;
  const explain = rec.explain || '';
  if (rec.taskId) {
    const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, '');
    ok = norm(chosen) === norm(answer);
  } else {
    ok = Number(chosen) === Number(answer);
  }
  ISSUED.delete(qid);

  // серия не зависит от дня — только от верности ответа
  const stat = await DrillStat.findOneAndUpdate(
    { user: req.user._id, cat },
    { $inc: { answered: 1, correct: ok ? 1 : 0 }, $set: { lastDay: day() } },
    { upsert: true, new: true },
  );
  const streak = ok ? (stat.streak || 0) + 1 : 0;
  const bestStreak = Math.max(stat.bestStreak || 0, streak);
  await DrillStat.updateOne({ _id: stat._id }, { $set: { streak, bestStreak } });

  res.json({ ok, answer, explain, streak, bestStreak, correct: stat.correct, answered: stat.answered });
});

router.get('/:cat/leaderboard', async (req, res) => {
  const { cat } = req.params;
  if (!DRILL_CATEGORY_BY_ID[cat]) return res.status(404).json({ error: 'Категория не найдена' });
  const rows = await DrillStat.find({ cat }).sort({ bestStreak: -1, correct: -1 }).limit(20).lean();
  const users = await User.find({ _id: { $in: rows.map((r) => r.user) } }).select('name email').lean();
  const name = Object.fromEntries(users.map((u) => [String(u._id), u.name || u.email]));
  res.json(rows.map((r, i) => ({
    rank: i + 1,
    name: name[String(r.user)] || 'Участник',
    bestStreak: r.bestStreak || 0,
    correct: r.correct || 0,
    answered: r.answered || 0,
    me: req.user && String(req.user._id) === String(r.user),
  })));
});

export default router;