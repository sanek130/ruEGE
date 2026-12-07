import { Router } from 'express';
import mongoose from 'mongoose';
import { Attempt, Mistake, User, Klass, DrillStat, PracticeStat, isId } from '../models/index.js';
import { requireAuth, isAdmin } from '../lib/auth.js';
import { publicTask } from '../lib/present.js';
import { wrap, fail } from '../lib/util.js';
import { getTasksByIds, attachStats } from '../lib/catalog.js';

const r = Router();
r.use(requireAuth);

async function canSee(viewer, uid) {
  if (String(viewer._id) === String(uid) || isAdmin(viewer)) return true;
  return !!(await Klass.exists({ teacher: viewer._id, students: uid }));
}

async function statsFor(uid) {
  const id = new mongoose.Types.ObjectId(String(uid));
  const user = await User.findById(id).select('name email streak createdAt lastSeen role');
  if (!user) fail(404, 'Пользователь не найден');
  const attempts = await Attempt.find({ user: id }).sort({ updatedAt: -1 }).select('title kind status primary secondary maxPrimary fullExam startedAt finishedAt items.n items.correct items.checked items.score items.max items.pending items.hints items.rules assignment variant');
  const byN = {};
  let solved = 0, right = 0, hints = 0, rules = 0;
  for (const a of attempts) {
    for (const it of a.items) {
      hints += it.hints?.length || 0; rules += it.rules?.length || 0;
      if (!it.checked || it.pending) continue;   // спорные не искажают статистику
      solved++; if (it.correct) right++;
      const b = (byN[it.n] ||= { n: it.n, solved: 0, correct: 0, score: 0, max: 0 });
      b.solved++; if (it.correct) b.correct++; b.score += it.score || 0; b.max += it.max || 0;
    }
  }
  const exams = attempts.filter((a) => a.status === 'finished' && a.fullExam);
  const [drill, practice] = await Promise.all([
    DrillStat.find({ user: id }).select('cat answered correct bestStreak -_id').lean(),
    PracticeStat.find({ user: id }).select('n answered correct -_id').lean(),
  ]);
  const mistakes = await Mistake.aggregate([{ $match: { user: id } }, { $group: { _id: { n: '$n', resolved: '$resolved' }, c: { $sum: 1 } } }]);
  const mByN = {};
  for (const m of mistakes) { const o = (mByN[m._id.n] ||= { open: 0, resolved: 0 }); o[m._id.resolved ? 'resolved' : 'open'] += m.c; }
  // активность по дням за последние 12 недель
  const days = {};
  for (const a of attempts) {
    const d = new Date((a.finishedAt || a.startedAt).getTime() + 3 * 3600e3).toISOString().slice(0, 10);
    days[d] = (days[d] || 0) + a.items.filter((x) => x.checked).length;
  }
  return {
    user: { _id: user._id, name: user.name, email: user.email, streak: user.streak, createdAt: user.createdAt, lastSeen: user.lastSeen },
    totals: {
      attempts: attempts.length, finished: attempts.filter((a) => a.status === 'finished').length,
      solved, right, percent: solved ? Math.round((right / solved) * 100) : 0, hints, rules,
      exams: exams.length,
      avgPrimary: exams.length ? Math.round(exams.reduce((s, a) => s + a.primary, 0) / exams.length) : null,
      avgSecondary: exams.length ? Math.round(exams.reduce((s, a) => s + a.secondary, 0) / exams.length) : null,
      bestSecondary: exams.length ? Math.max(...exams.map((a) => a.secondary)) : null,
      openMistakes: Object.values(mByN).reduce((s, x) => s + x.open, 0),
    },
    byN: Object.values(byN).sort((a, b) => a.n - b.n).map((b) => ({ ...b, percent: b.max ? Math.round((b.score / b.max) * 100) : 0, mistakes: mByN[b.n] || { open: 0, resolved: 0 } })),
    mistakesByN: mByN,
    days,
    drill, practice,
    history: attempts.slice(0, 40).map((a) => ({ _id: a._id, title: a.title, kind: a.kind, status: a.status, primary: a.primary, secondary: a.secondary, maxPrimary: a.maxPrimary, fullExam: a.fullExam, startedAt: a.startedAt, finishedAt: a.finishedAt, assignment: a.assignment, hints: a.items.reduce((s, it) => s + (it.hints?.length || 0), 0), rules: a.items.reduce((s, it) => s + (it.rules?.length || 0), 0) })),
  };
}

r.get('/me', wrap(async (req, res) => res.json(await statsFor(req.user._id))));

r.get('/user/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Пользователь не найден');
  if (!(await canSee(req.user, req.params.id))) fail(403, 'Статистика доступна только учителю ученика');
  res.json(await statsFor(req.params.id));
}));

async function mistakesFor(uid, q) {
  const f = { user: uid };
  if (q.n) f.n = Number(q.n);
  if (q.status === 'open') f.resolved = false;
  if (q.status === 'resolved') f.resolved = true;
  const ms = await Mistake.find(f).sort({ resolved: 1, updatedAt: -1 }).limit(200);
  const map = await getTasksByIds(ms.map((m) => m.task));
  const tasks = [...map.values()];
  await attachStats(tasks);
  const byId = Object.fromEntries(tasks.map((t) => [String(t._id), t]));
  return ms.filter((m) => byId[String(m.task)]).map((m) => ({ _id: m._id, n: m.n, wrongCount: m.wrongCount, streak: m.streak, resolved: m.resolved, lastAnswer: m.lastAnswer, updatedAt: m.updatedAt, task: publicTask(byId[String(m.task)], { reveal: true }) }));
}

r.get('/mistakes', wrap(async (req, res) => res.json({ items: await mistakesFor(req.user._id, req.query) })));
r.get('/mistakes/user/:id', wrap(async (req, res) => {
  if (!(await canSee(req.user, req.params.id))) fail(403, 'Нет доступа');
  res.json({ items: await mistakesFor(req.params.id, req.query) });
}));
r.delete('/mistakes/:id', wrap(async (req, res) => {
  await Mistake.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ ok: true });
}));

export default r;
