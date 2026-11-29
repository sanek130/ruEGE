import { Router } from 'express';
import { DRILL_CATEGORIES, DRILL_QUESTIONS } from '../seed/drill.js';
import { DrillStat, User } from '../models/index.js';
import { requireAuth } from '../lib/auth.js';

const router = Router();
const byId = Object.fromEntries(DRILL_QUESTIONS.map((q) => [q.id, q]));
const day = () => new Date().toISOString().slice(0, 10);
const catOk = (c) => DRILL_CATEGORIES.some((x) => x.id === c);

const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);

router.get('/categories', (req, res) => {
  res.json(DRILL_CATEGORIES.map((c) => ({
    ...c,
    count: DRILL_QUESTIONS.filter((q) => q.cat === c.id).length,
  })));
});

router.get('/:cat/questions', (req, res) => {
  const { cat } = req.params;
  if (!catOk(cat)) return res.status(404).json({ error: 'Категория не найдена' });
  const list = shuffle(DRILL_QUESTIONS.filter((q) => q.cat === cat))
    .map((q) => ({ id: q.id, q: q.q, options: shuffle(q.options.map((t, i) => ({ i, t }))) }));
  res.json({ cat, questions: list });
});

router.post('/:cat/answer', requireAuth, async (req, res) => {
  const { cat } = req.params;
  const { qid, chosen } = req.body || {};
  const q = byId[qid];
  if (!catOk(cat) || !q || q.cat !== cat) return res.status(404).json({ error: 'Вопрос не найден' });
  const ok = Number(chosen) === q.answer;
  const today = day();
  const stat = await DrillStat.findOneAndUpdate(
    { user: req.user._id, cat },
    {
      $inc: { answered: 1, correct: ok ? 1 : 0 },
      $set: { lastDay: today },
    },
    { upsert: true, new: true },
  );
  // streak: same day keeps, new day resets/continues, wrong resets
  let streak = stat.streak || 0;
  if (ok) streak += 1; else streak = 0;
  const bestStreak = Math.max(stat.bestStreak || 0, streak);
  await DrillStat.updateOne({ _id: stat._id }, { $set: { streak, bestStreak } });
  res.json({ ok, answer: q.answer, explain: q.explain, streak, bestStreak, correct: stat.correct });
});

router.get('/:cat/leaderboard', async (req, res) => {
  const { cat } = req.params;
  if (!catOk(cat)) return res.status(404).json({ error: 'Категория не найдена' });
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
