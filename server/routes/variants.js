import { Router } from 'express';
import { Variant, Task, Attempt, isId } from '../models/index.js';
import { requireTeacher, ownerOrAdmin, isAdmin } from '../lib/auth.js';
import { userBrief } from '../lib/present.js';
import { buildResults } from '../lib/results.js';
import { wrap, fail, clampStr, makeCode } from '../lib/util.js';
import { getSubject } from '../../shared/subjects/index.js';

const r = Router();

const brief = (v, extra = {}) => ({
  _id: v._id, title: v.title, description: v.description, kind: v.kind, n: v.n, difficulty: v.difficulty,
  subject: v.subject, visibility: v.visibility, official: v.official, code: v.code, settings: v.settings,
  tasksCount: v.tasks?.length || 0, author: userBrief(v.author), attemptsCount: v.attemptsCount,
  createdAt: v.createdAt, ...extra,
});

async function withMyStatus(req, list) {
  const owner = req.user ? { user: req.user._id } : { guestKey: req.guestKey, user: null };
  const atts = await Attempt.find({ ...owner, variant: { $in: list.map((v) => v._id) } }).sort({ updatedAt: -1 }).select('variant status primary secondary maxPrimary fullExam');
  const map = {};
  for (const a of atts) {
    const k = String(a.variant);
    if (!map[k]) map[k] = { active: null, best: null };
    if (a.status === 'active' && !map[k].active) map[k].active = String(a._id);
    if (a.status === 'finished' && (!map[k].best || a.primary > map[k].best.primary)) map[k].best = { _id: a._id, primary: a.primary, secondary: a.secondary, maxPrimary: a.maxPrimary, fullExam: a.fullExam };
  }
  return list.map((v) => brief(v, { my: map[String(v._id)] || null }));
}

r.get('/', wrap(async (req, res) => {
  const q = { subject: req.query.subject || 'russian', visibility: 'public' };
  if (req.query.kind) q.kind = req.query.kind;
  if (req.query.n) q.n = Number(req.query.n);
  if (req.query.official === '1') q.official = true;
  if (req.query.official === '0') q.official = false;
  if (req.query.q) q.title = { $regex: String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const limit = Math.min(48, Number(req.query.limit) || 12);
  const page = Math.max(0, Number(req.query.page) || 0);
  const [list, total] = await Promise.all([
    Variant.find(q).sort({ official: -1, createdAt: -1 }).skip(page * limit).limit(limit).populate('author', 'name role'),
    Variant.countDocuments(q),
  ]);
  res.json({ total, page, limit, items: await withMyStatus(req, list) });
}));

r.get('/mine', wrap(async (req, res) => {
  if (!req.user) return res.json({ items: [] });
  const list = await Variant.find({ author: req.user._id }).sort({ updatedAt: -1 }).populate('author', 'name role');
  res.json({ items: await withMyStatus(req, list) });
}));

async function findVariant(key) {
  if (isId(key)) return Variant.findById(key).populate('author', 'name role');
  return Variant.findOne({ code: String(key).toUpperCase() }).populate('author', 'name role');
}

r.get('/:key', wrap(async (req, res) => {
  const v = await findVariant(req.params.key);
  if (!v) fail(404, 'Вариант не найден');
  const mine = req.user && (isAdmin(req.user) || String(v.author?._id) === String(req.user._id));
  if (v.visibility === 'private' && !mine) fail(403, 'Этот вариант приватный — его можно выполнить только по заданию учителя');
  const tasks = await Task.find({ _id: { $in: v.tasks } }).select('n difficulty type');
  const order = v.tasks.map((id) => tasks.find((t) => String(t._id) === String(id))).filter(Boolean);
  const [item] = await withMyStatus(req, [v]);
  res.json({ variant: { ...item, tasks: order.map((t) => ({ _id: t._id, n: t.n, difficulty: t.difficulty, type: t.type })), canEdit: !!mine } });
}));

async function apply(v, b) {
  v.title = clampStr(b.title, 200).trim() || 'Без названия';
  v.description = clampStr(b.description, 3000);
  v.kind = b.kind === 'training' ? 'training' : 'exam';
  v.subject = getSubject(b.subject) ? b.subject : 'russian';
  v.n = b.n ? Number(b.n) : undefined;
  v.difficulty = b.difficulty ? Number(b.difficulty) : undefined;
  v.visibility = ['public', 'unlisted', 'private'].includes(b.visibility) ? b.visibility : 'unlisted';
  const ids = (Array.isArray(b.tasks) ? b.tasks : []).filter(isId).slice(0, 60);
  v.tasks = ids;
  v.settings = {
    timeLimit: Math.max(0, Math.min(600, Number(b.settings?.timeLimit) || 0)),
    allowHints: b.settings?.allowHints !== false,
    allowRules: b.settings?.allowRules !== false,
    showTable: b.settings?.showTable !== false,
  };
}

r.post('/', requireTeacher, wrap(async (req, res) => {
  const v = new Variant({ author: req.user._id, code: makeCode() });
  await apply(v, req.body);
  if (isAdmin(req.user) && req.body.official) v.official = true;
  await v.save();
  res.json({ variant: brief(v) });
}));

r.put('/:id', requireTeacher, wrap(async (req, res) => {
  const v = await Variant.findById(req.params.id);
  if (!v) fail(404, 'Вариант не найден');
  ownerOrAdmin(req.user, v);
  await apply(v, req.body);
  if (isAdmin(req.user)) v.official = !!req.body.official;
  await v.save();
  res.json({ variant: brief(v) });
}));

r.delete('/:id', requireTeacher, wrap(async (req, res) => {
  const v = await Variant.findById(req.params.id);
  if (!v) fail(404, 'Вариант не найден');
  ownerOrAdmin(req.user, v);
  await v.deleteOne();
  res.json({ ok: true });
}));

// Сгенерировать вариант из банка: полный ЕГЭ или выбранные номера
r.post('/generate', wrap(async (req, res) => {
  const subj = getSubject(req.body.subject || 'russian');
  const numbers = (Array.isArray(req.body.numbers) && req.body.numbers.length ? req.body.numbers : subj.tasks.map((t) => t.n)).map(Number);
  const per = Math.min(5, Math.max(1, Number(req.body.perNumber) || 1));
  const f = { subject: subj.slug, visibility: 'public' };
  if (req.body.difficulty) f.difficulty = Number(req.body.difficulty);
  const ids = [];
  for (const n of numbers) {
    const got = await Task.aggregate([{ $match: { ...f, n } }, { $sample: { size: per } }, { $project: { _id: 1 } }]);
    ids.push(...got.map((x) => x._id));
  }
  if (!ids.length) fail(404, 'Не удалось подобрать задания');
  const full = numbers.length >= 26;
  const v = await Variant.create({
    subject: subj.slug, title: clampStr(req.body.title, 200) || (full ? 'Мой вариант ЕГЭ' : `Мой набор: задания ${numbers.join(', ')}`),
    kind: req.body.kind === 'training' ? 'training' : 'exam', tasks: ids, author: req.user?._id, visibility: 'unlisted', code: makeCode(),
    settings: { timeLimit: full ? subj.duration : 0, allowHints: true, allowRules: true, showTable: false },
  });
  res.json({ variant: brief(v) });
}));

// Таблица результатов по варианту (для автора; для учеников — если разрешено)
r.get('/:id/results', wrap(async (req, res) => {
  const v = await Variant.findById(req.params.id).populate('tasks', 'n');
  if (!v) fail(404, 'Вариант не найден');
  const mine = req.user && (isAdmin(req.user) || String(v.author) === String(req.user._id));
  if (!mine && !v.settings?.showTable) fail(403, 'Автор скрыл таблицу результатов');
  const data = await buildResults({ filter: { variant: v._id, assignment: null }, variant: v, viewer: req.user, anonymize: !mine, mode: 'full' });
  res.json({ title: v.title, kind: v.kind, canManage: !!mine, ...data });
}));

export default r;
