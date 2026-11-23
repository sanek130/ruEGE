import { Router } from 'express';
import { Task, Passage, isId } from '../models/index.js';
import { requireTeacher, ownerOrAdmin, isAdmin } from '../lib/auth.js';
import { publicTask } from '../lib/present.js';
import { wrap, fail, clampStr } from '../lib/util.js';
import { taskMeta } from '../../shared/subjects/index.js';

const r = Router();

function visibleFilter(user) {
  if (isAdmin(user)) return {};
  if (user) return { $or: [{ visibility: 'public' }, { author: user._id }] };
  return { visibility: 'public' };
}

// Банк заданий
r.get('/', wrap(async (req, res) => {
  const q = { subject: req.query.subject || 'russian', ...visibleFilter(req.user) };
  if (req.query.n) q.n = Number(req.query.n);
  if (req.query.type) q.type = String(req.query.type);
  if (req.query.difficulty) q.difficulty = Number(req.query.difficulty);
  if (req.query.mine && req.user) { delete q.$or; q.author = req.user._id; }
  if (req.query.q) q.$and = [{ $or: [{ body: { $regex: String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }, { instruction: { $regex: String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }] }];
  const limit = Math.min(100, Number(req.query.limit) || 40);
  const page = Math.max(0, Number(req.query.page) || 0);
  const [items, total] = await Promise.all([
    Task.find(q).sort({ n: 1, difficulty: 1, createdAt: -1 }).skip(page * limit).limit(limit).populate('author', 'name role').populate('passage', 'title'),
    Task.countDocuments(q),
  ]);
  const mine = (t) => req.user && (isAdmin(req.user) || String(t.author?._id) === String(req.user._id));
  res.json({ total, items: items.map((t) => ({ ...publicTask(t, { full: mine(t) }), canEdit: !!mine(t) })) });
}));

// Счётчики заданий по номерам (для страницы тренировок)
r.get('/counts', wrap(async (req, res) => {
  const rows = await Task.aggregate([
    { $match: { subject: req.query.subject || 'russian', visibility: 'public' } },
    { $group: { _id: { n: '$n', type: '$type', d: '$difficulty' }, c: { $sum: 1 } } },
  ]);
  res.json({ rows: rows.map((x) => ({ n: x._id.n, type: x._id.type, difficulty: x._id.d, count: x.c })) });
}));

r.get('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Задание не найдено');
  const t = await Task.findById(req.params.id).populate('author', 'name role').populate('passage');
  if (!t) fail(404, 'Задание не найдено');
  const mine = req.user && (isAdmin(req.user) || String(t.author?._id) === String(req.user._id));
  if (t.visibility === 'private' && !mine) fail(403, 'Это приватное задание');
  res.json({ task: { ...publicTask(t, { full: mine }), canEdit: !!mine } });
}));

async function applyTask(t, b, user) {
  const n = Number(b.n);
  const meta = taskMeta(b.subject || 'russian', n);
  if (!meta) fail(400, 'Неизвестный номер задания');
  t.subject = b.subject || 'russian';
  t.n = n;
  t.type = clampStr(b.type, 60);
  t.difficulty = Math.min(3, Math.max(1, Number(b.difficulty) || 1));
  t.instruction = clampStr(b.instruction, 3000);
  t.body = clampStr(b.body, 20000);
  t.answer = clampStr(b.answer, 500);
  t.answerType = ['digits', 'sequence', 'word', 'essay'].includes(b.answerType) ? b.answerType : meta.answer;
  t.hints = (Array.isArray(b.hints) ? b.hints : []).map((h) => clampStr(h, 2000)).filter((h) => h.trim()).slice(0, 10);
  t.explanation = clampStr(b.explanation, 20000);
  t.rules = (Array.isArray(b.rules) ? b.rules : []).map(String).slice(0, 20);
  t.visibility = ['public', 'unlisted', 'private'].includes(b.visibility) ? b.visibility : 'public';
  t.source = clampStr(b.source, 200);
  if (b.matching && Array.isArray(b.matching.left) && b.matching.left.length) {
    t.matching = {
      leftTitle: clampStr(b.matching.leftTitle, 200), rightTitle: clampStr(b.matching.rightTitle, 200),
      left: b.matching.left.map((x) => clampStr(x, 1000)).slice(0, 10), right: b.matching.right.map((x) => clampStr(x, 1000)).slice(0, 12),
    };
  } else t.matching = undefined;
  // Текст: выбрать существующий или создать новый
  if (b.passage && typeof b.passage === 'object' && b.passage.body) {
    if (b.passage._id && isId(b.passage._id)) {
      const p = await Passage.findById(b.passage._id);
      if (p && (isAdmin(user) || String(p.author) === String(user._id))) {
        p.title = clampStr(b.passage.title, 200); p.body = clampStr(b.passage.body, 30000); p.source = clampStr(b.passage.source, 300);
        await p.save(); t.passage = p._id;
      } else if (p) t.passage = p._id;
    } else {
      const p = await Passage.create({ subject: t.subject, title: clampStr(b.passage.title, 200), body: clampStr(b.passage.body, 30000), source: clampStr(b.passage.source, 300), author: user._id });
      t.passage = p._id;
    }
  } else if (b.passage && isId(b.passage)) t.passage = b.passage;
  else t.passage = undefined;
}

r.post('/', requireTeacher, wrap(async (req, res) => {
  const t = new Task({ author: req.user._id });
  await applyTask(t, req.body, req.user);
  await t.save();
  res.json({ task: publicTask(t, { full: true }) });
}));

r.put('/:id', requireTeacher, wrap(async (req, res) => {
  const t = await Task.findById(req.params.id);
  if (!t) fail(404, 'Задание не найдено');
  ownerOrAdmin(req.user, t);
  await applyTask(t, req.body, req.user);
  await t.save();
  res.json({ task: publicTask(t, { full: true }) });
}));

r.post('/:id/copy', requireTeacher, wrap(async (req, res) => {
  const t = await Task.findById(req.params.id);
  if (!t || (t.visibility === 'private' && String(t.author) !== String(req.user._id))) fail(404, 'Задание не найдено');
  const o = t.toObject(); delete o._id; delete o.seedKey; delete o.createdAt; delete o.updatedAt;
  const c = await Task.create({ ...o, author: req.user._id, visibility: 'private', stats: { attempts: 0, correct: 0 } });
  res.json({ task: publicTask(c, { full: true }) });
}));

r.delete('/:id', requireTeacher, wrap(async (req, res) => {
  const t = await Task.findById(req.params.id);
  if (!t) fail(404, 'Задание не найдено');
  ownerOrAdmin(req.user, t);
  await t.deleteOne();
  res.json({ ok: true });
}));

// Тексты (для заданий 1–3, 22–27)
r.get('/passages/list', requireTeacher, wrap(async (req, res) => {
  const q = isAdmin(req.user) ? {} : { $or: [{ author: req.user._id }, { seedKey: { $exists: true } }] };
  const items = await Passage.find(q).sort({ createdAt: -1 }).limit(100).select('title source createdAt');
  res.json({ items });
}));

export default r;
