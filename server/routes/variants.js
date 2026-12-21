import { Router } from 'express';
import { Variant, Attempt, isId } from '../models/index.js';
import { requireAuth, requireTeacher, ownerOrAdmin, isAdmin } from '../lib/auth.js';
import { userBrief } from '../lib/present.js';
import { buildResults } from '../lib/results.js';
import { wrap, fail, clampStr, makeCode } from '../lib/util.js';
import { getSubject } from '../../shared/subjects/index.js';
import {
  catalogVariants, catalogVariantSeeds, catalogVariant, findVariantAny, getTasksByIds, variantTaskRefs,
  sampleTasksCombined, attachVariantStats, isCatalogVariant,
} from '../lib/catalog.js';

const r = Router();

const brief = (v, extra = {}) => ({
  _id: v._id, title: v.title, description: v.description, kind: v.kind, n: v.n, difficulty: v.difficulty,
  subject: v.subject, visibility: v.visibility, official: v.official, code: v.code, settings: v.settings, year: v.year,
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

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cmpVariants = (a, b) => ((b.year || 0) - (a.year || 0)) || (b.official - a.official) || (new Date(b.createdAt) - new Date(a.createdAt));

function filterCatalogVariants(req) {
  const subject = req.query.subject || 'russian';
  let list = catalogVariants.filter((v) => v.subject === subject && v.visibility === 'public');
  if (req.query.kind) list = list.filter((v) => v.kind === req.query.kind);
  if (req.query.n) list = list.filter((v) => v.n === Number(req.query.n));
  if (req.query.official === '1') list = list.filter((v) => v.official);
  if (req.query.official === '0') list = list.filter((v) => !v.official);
  if (req.query.year) list = list.filter((v) => v.year === Number(req.query.year));
  if (req.query.q) { const q = String(req.query.q).toLowerCase(); list = list.filter((v) => v.title.toLowerCase().includes(q)); }
  return list;
}

r.get('/', wrap(async (req, res) => {
  const q = { subject: req.query.subject || 'russian', visibility: 'public', seedKey: { $nin: catalogVariantSeeds } };
  if (req.query.kind) q.kind = req.query.kind;
  if (req.query.n) q.n = Number(req.query.n);
  if (req.query.official === '1') q.official = true;
  if (req.query.official === '0') q.official = false;
  if (req.query.year) q.year = Number(req.query.year);
  if (req.query.q) q.title = { $regex: esc(req.query.q), $options: 'i' };
  const limit = Math.min(48, Number(req.query.limit) || 12);
  const page = Math.max(0, Number(req.query.page) || 0);
  const cat = filterCatalogVariants(req);
  const [dbItems, dbTotal] = await Promise.all([
    Variant.find(q).sort({ official: -1, createdAt: -1 }).limit(500).populate('author', 'name role').lean(),
    Variant.countDocuments(q),
  ]);
  const merged = [...cat, ...dbItems].sort(cmpVariants);
  const total = cat.length + dbTotal;
  const slice = merged.slice(page * limit, page * limit + limit);
  await attachVariantStats(slice);
  res.json({ total, page, limit, items: await withMyStatus(req, slice) });
}));

r.get('/mine', wrap(async (req, res) => {
  if (!req.user) return res.json({ items: [] });
  const list = await Variant.find({ author: req.user._id }).sort({ updatedAt: -1 }).populate('author', 'name role').lean();
  res.json({ items: await withMyStatus(req, list) });
}));

r.get('/:key', wrap(async (req, res) => {
  const v = await findVariantAny(req.params.key);
  if (!v) fail(404, 'Вариант не найден');
  const authorId = v.author?._id || v.author;
  const mine = req.user && (isAdmin(req.user) || String(authorId) === String(req.user._id));
  if (v.visibility === 'private' && !mine) fail(403, 'Этот вариант приватный — его можно выполнить только по заданию учителя');
  const order = await variantTaskRefs(v);
  const [item] = await withMyStatus(req, [v]);
  res.json({ variant: { ...item, tasks: order, canEdit: !!mine && !v.seedKey } });
}));

async function apply(v, b) {
  v.title = clampStr(b.title, 200).trim() || 'Без названия';
  v.description = clampStr(b.description, 3000);
  v.kind = b.kind === 'training' ? 'training' : 'exam';
  v.subject = (b.subject && getSubject(b.subject)) ? b.subject : 'russian';
  v.n = b.n ? Number(b.n) : undefined;
  v.difficulty = b.difficulty ? Number(b.difficulty) : undefined;
  v.visibility = ['public', 'unlisted', 'private'].includes(b.visibility) ? b.visibility : 'unlisted';
  const ids = (Array.isArray(b.tasks) ? b.tasks : []).filter(isId).slice(0, 60);
  const map = await getTasksByIds(ids);
  v.tasks = ids.filter((id) => map.has(String(id)));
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
  if (isCatalogVariant(req.params.id)) fail(403, 'Этот вариант из репозитория — его можно изменить только через репозиторий');
  const v = await Variant.findById(req.params.id);
  if (!v) fail(404, 'Вариант не найден');
  ownerOrAdmin(req.user, v);
  await apply(v, req.body);
  if (isAdmin(req.user)) v.official = !!req.body.official;
  await v.save();
  res.json({ variant: brief(v) });
}));

r.delete('/:id', requireTeacher, wrap(async (req, res) => {
  if (isCatalogVariant(req.params.id)) fail(403, 'Этот вариант из репозитория — удалить его можно только через репозиторий');
  const v = await Variant.findById(req.params.id);
  if (!v) fail(404, 'Вариант не найден');
  ownerOrAdmin(req.user, v);
  await v.deleteOne();
  res.json({ ok: true });
}));

// Для полного формата сохраняем общие тексты из готовых комплектов.
async function generatedTasks(body) {
  const subj = getSubject(body.subject || 'russian');
  const full = !Array.isArray(body.numbers) || !body.numbers.length;
  if (full) {
    const pool = catalogVariants.filter((variant) => variant.subject === subj.slug && variant.kind === 'exam');
    if (!pool.length) fail(404, 'Полных вариантов пока нет');
    const template = pool[Math.floor(Math.random() * pool.length)];
    const map = await getTasksByIds(template.tasks);
    const tasks = template.tasks.map((id) => map.get(String(id))).filter(Boolean);
    return { full, tasks, subj };
  }
  const numbers = [...new Set(body.numbers.map(Number))].filter((n) => subj.tasks.some((meta) => meta.n === n));
  const per = Math.min(5, Math.max(1, Number(body.perNumber) || 1));
  const filter = { subject: subj.slug, visibility: 'public' };
  if (body.difficulty) filter.difficulty = Number(body.difficulty);
  const items = await Promise.all(numbers.map((n) => sampleTasksCombined({ ...filter, n }, per)));
  const tasks = items.flat();
  if (!tasks.length) fail(404, 'По выбранным параметрам нет заданий');
  return { full, tasks, subj };
}

r.post('/suggest', requireTeacher, wrap(async (req, res) => {
  const { tasks } = await generatedTasks(req.body || {});
  res.json({ tasks: tasks.map(({ _id, n, difficulty, instruction, body, author }) => ({ _id, n, difficulty, instruction, body, author })) });
}));

r.post('/generate', requireAuth, wrap(async (req, res) => {
  const { full, tasks, subj } = await generatedTasks(req.body || {});
  const numbers = [...new Set(tasks.map((task) => task.n))];
  const v = await Variant.create({
    subject: subj.slug, title: clampStr(req.body.title, 200) || (full ? 'Мой пробный вариант' : `Мой набор: задания ${numbers.join(', ')}`),
    kind: full && req.body.kind !== 'training' ? 'exam' : 'training',
    tasks: tasks.map((task) => task._id), author: req.user?._id, visibility: 'unlisted', code: makeCode(),
    settings: { timeLimit: full ? subj.duration : 0, allowHints: !full, allowRules: !full, showTable: false },
  });
  res.json({ variant: brief(v) });
}));

// Таблица результатов по варианту (для автора; для учеников — если разрешено)
r.get('/:id/results', wrap(async (req, res) => {
  const cat = isId(req.params.id) ? catalogVariant(req.params.id) : null;
  let v = cat;
  let taskObjs;
  if (!v) {
    v = await Variant.findById(req.params.id);
    if (!v) fail(404, 'Вариант не найден');
    const doc = await Variant.findById(req.params.id).populate('tasks', 'n').lean();
    taskObjs = doc.tasks;
  } else {
    taskObjs = await variantTaskRefs(v);
  }
  const mine = req.user && (isAdmin(req.user) || String(v.author?._id || v.author) === String(req.user._id));
  if (!mine && !v.settings?.showTable) fail(403, 'Автор скрыл таблицу результатов');
  const data = await buildResults({ filter: { variant: v._id, assignment: null }, variant: { ...v, tasks: taskObjs }, viewer: req.user, anonymize: !mine, mode: 'full' });
  res.json({ title: v.title, kind: v.kind, canManage: !!mine, ...data });
}));

export default r;
