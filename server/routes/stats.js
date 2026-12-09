import { Router } from 'express';
import { mistakeReasons } from '../../shared/mistake-reasons.js';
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

// tz — смещение часового пояса пользователя в минутах к востоку от UTC
// (Москва = 180). По умолчанию MSK для обратной совместимости.
const tzParam = (q) => {
  const n = Number(q);
  return Number.isFinite(n) ? Math.max(-720, Math.min(840, n)) : 180;
};

async function statsFor(uid, tz = 180) {
  const id = new mongoose.Types.ObjectId(String(uid));
  const user = await User.findById(id).select('name email streak createdAt lastSeen role targetScore');
  if (!user) fail(404, 'Пользователь не найден');
  const attempts = await Attempt.find({ user: id }).sort({ updatedAt: -1 }).select('title kind status primary secondary maxPrimary fullExam startedAt finishedAt items.n items.correct items.checked items.checkedAt items.secondsSpent items.answer items.score items.max items.pending items.hints items.rules assignment variant');
  const byN = {};
  let solved = 0, right = 0, hints = 0, rules = 0;
  for (const a of attempts) {
    for (const it of a.items) {
      hints += it.hints?.length || 0; rules += it.rules?.length || 0;
      if (!it.checked || it.pending) continue;   // спорные не искажают статистику
      solved++; if (it.correct) right++;
      const b = (byN[it.n] ||= { n: it.n, solved: 0, correct: 0, score: 0, max: 0, lastAt: null, timed: 0, seconds: 0 });
      const at = it.checkedAt || a.finishedAt || a.startedAt;
      if (at && (!b.lastAt || at > b.lastAt)) b.lastAt = at;
      if (it.secondsSpent > 0) { b.timed++; b.seconds += it.secondsSpent; }
      b.solved++; if (it.correct) b.correct++; b.score += it.score || 0; b.max += it.max || 0;
    }
  }
  const exams = attempts.filter((a) => a.status === 'finished' && a.fullExam);
  const [drill, practice, dueMistakes] = await Promise.all([
    DrillStat.find({ user: id }).select('cat answered correct bestStreak -_id').lean(),
    PracticeStat.find({ user: id }).select('n answered correct -_id').lean(),
    Mistake.countDocuments({ user: id, resolved: false, $or: [{ nextReviewAt: null }, { nextReviewAt: { $lte: new Date() } }] }),
  ]);
  const mistakes = await Mistake.aggregate([{ $match: { user: id } }, { $group: { _id: { n: '$n', resolved: '$resolved' }, c: { $sum: 1 }, repeats: { $sum: { $max: [0, { $subtract: ['$wrongCount', 1] }] } } } }]);
  const mByN = {};
  for (const m of mistakes) { const o = (mByN[m._id.n] ||= { open: 0, resolved: 0, repeats: 0 }); o[m._id.resolved ? 'resolved' : 'open'] += m.c; o.repeats += m.repeats; }
  // активность по дням за последние 12 недель
  const days = {};
  for (const a of attempts) {
    for (const item of a.items) {
      if (!item.checked || item.pending || !item.answer) continue;
      const at = item.checkedAt || a.finishedAt || a.startedAt;
      if (!at) continue;
      const d = new Date(at.getTime() + tz * 60000).toISOString().slice(0, 10);
      days[d] = (days[d] || 0) + 1;
    }
  }
  return {
    user: { _id: user._id, name: user.name, email: user.email, streak: user.streak, targetScore: user.targetScore ?? null, createdAt: user.createdAt, lastSeen: user.lastSeen },
    totals: {
      attempts: attempts.length, finished: attempts.filter((a) => a.status === 'finished').length,
      solved, right, percent: solved ? Math.round((right / solved) * 100) : 0, hints, rules,
      exams: exams.length,
      avgPrimary: exams.length ? Math.round(exams.reduce((s, a) => s + a.primary, 0) / exams.length) : null,
      avgSecondary: exams.length ? Math.round(exams.reduce((s, a) => s + a.secondary, 0) / exams.length) : null,
      bestSecondary: exams.length ? Math.max(...exams.map((a) => a.secondary)) : null,
      dueMistakes,
      openMistakes: Object.values(mByN).reduce((s, x) => s + x.open, 0),
    },
    byN: Object.values(byN).sort((a, b) => a.n - b.n).map((b) => ({ ...b, averageSeconds: b.timed ? Math.round(b.seconds / b.timed) : null,
      // percent — доля набранных баллов (учитывает частичные ответы),
      // accuracy — точность: верные / решённые. Для «силы темы» нужна accuracy.
      percent: b.max ? Math.round((b.score / b.max) * 100) : 0,
      accuracy: b.solved ? Math.round((b.correct / b.solved) * 100) : 0,
      mistakes: mByN[b.n] || { open: 0, resolved: 0 } })),
    mistakesByN: mByN,
    recentExams: exams.slice(0, 5).map((a) => ({ score: a.secondary, at: a.finishedAt })),
    days,
    drill, practice,
    history: attempts.slice(0, 40).map((a) => ({ _id: a._id, title: a.title, kind: a.kind, status: a.status, primary: a.primary, secondary: a.secondary, maxPrimary: a.maxPrimary, fullExam: a.fullExam, startedAt: a.startedAt, finishedAt: a.finishedAt, assignment: a.assignment, hints: a.items.reduce((s, it) => s + (it.hints?.length || 0), 0), rules: a.items.reduce((s, it) => s + (it.rules?.length || 0), 0) })),
  };
}

r.get('/me', wrap(async (req, res) => res.json(await statsFor(req.user._id, tzParam(req.query.tz)))));

r.get('/user/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Пользователь не найден');
  if (!(await canSee(req.user, req.params.id))) fail(403, 'Статистика доступна только учителю ученика');
  res.json(await statsFor(req.params.id, tzParam(req.query.tz)));
}));

async function mistakesFor(uid, q) {
  const f = { user: uid };
  if (q.n) f.n = Number(q.n);
  if (q.status === 'open') f.resolved = false;
  if (q.status === 'resolved') f.resolved = true;
  if (q.status === 'due') Object.assign(f, { resolved: false, $or: [{ nextReviewAt: null }, { nextReviewAt: { $lte: new Date() } }] });
  if (q.status === 'new') Object.assign(f, { resolved: false, wrongCount: 1 });
  if (q.status === 'repeat') Object.assign(f, { resolved: false, wrongCount: { $gt: 1 } });
  const ms = await Mistake.find(f).sort({ resolved: 1, updatedAt: -1 }).limit(200);
  const map = await getTasksByIds(ms.map((m) => m.task));
  const tasks = [...map.values()];
  await attachStats(tasks);
  const byId = Object.fromEntries(tasks.map((t) => [String(t._id), t]));
  return ms.filter((m) => byId[String(m.task)]).map((m) => ({ _id: m._id, n: m.n, wrongCount: m.wrongCount, streak: m.streak, resolved: m.resolved, lastAnswer: m.lastAnswer, reason: m.reason, reviewStage: m.reviewStage ?? m.streak, nextReviewAt: m.nextReviewAt, lastWrongAt: m.lastWrongAt || m.createdAt, updatedAt: m.updatedAt, task: publicTask(byId[String(m.task)], { reveal: true }) }));
}

r.get('/mistakes', wrap(async (req, res) => res.json({ items: await mistakesFor(req.user._id, req.query) })));
r.get('/mistakes/user/:id', wrap(async (req, res) => {
  if (!(await canSee(req.user, req.params.id))) fail(403, 'Нет доступа');
  res.json({ items: await mistakesFor(req.params.id, req.query) });
}));
r.patch('/mistakes/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Ошибка не найдена');
  const update = {};
  if (req.body.reason !== undefined) {
    if (req.body.reason !== null && !mistakeReasons.includes(req.body.reason)) fail(400, 'Неизвестная причина ошибки');
    if (req.body.reason === null) update.$unset = { reason: '' };
    else update.$set = { reason: req.body.reason };
  }
  if (req.body.resolved === true) update.$set = { ...update.$set, resolved: true };
  if (!Object.keys(update).length) fail(400, 'Нет изменений');
  const result = await Mistake.updateOne({ _id: req.params.id, user: req.user._id }, update);
  if (!result.matchedCount) fail(404, 'Ошибка не найдена');
  res.json({ ok: true });
}));

r.delete('/mistakes/:id', wrap(async (req, res) => {
  await Mistake.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ ok: true });
}));

export default r;
