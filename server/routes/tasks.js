import { Router } from 'express';
import { Task, Passage, isId } from '../models/index.js';
import { requireAuth, requireTeacher, ownerOrAdmin, isAdmin } from '../lib/auth.js';
import { publicTask } from '../lib/present.js';
import { explainTask } from '../lib/task-explain.js';
import { wrap, fail, clampStr } from '../lib/util.js';
import { previewBody } from '../../shared/dsl.js';
import { taskMeta } from '../../shared/subjects/index.js';
import {
  catalogTasks, catalogTaskSeeds, catalogPassages, catalogPassage, findTaskAny,
  attachPassages, attachStats, isCatalogTask,
} from '../lib/catalog.js';

import {
  studyPool, studyProgress, progressLabels, savedTasks, saveTask, clearSavedTasks, studyRule,
} from '../lib/study.js';

import { studyFormat, studyHasAnswer, selectStudy } from '../lib/study-facets.js';

const r = Router();
const bankTopics = [...new Set(catalogTasks.map((task) => task.topic).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
const authorPop = { path: 'author', select: 'name role' };

function visibleFilter(user) {
  if (isAdmin(user)) return {};
  if (user) return { $or: [{ visibility: 'public' }, { author: user._id }] };
  return { visibility: 'public' };
}

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byText = (t, q) => ([t.sourceId, previewBody(t.body), t.instruction].join('\n')).toLowerCase().includes(q.toLowerCase());
const cmpTasks = (a, b) => (a.n - b.n) || ((a.difficulty || 1) - (b.difficulty || 1)) || (new Date(b.createdAt) - new Date(a.createdAt));

function filterCatalog(req) {
  const subject = req.query.subject || 'russian';
  let list = catalogTasks.filter((t) => t.subject === subject);
  if (req.query.n) list = list.filter((t) => t.n === Number(req.query.n));
  if (req.query.type) list = list.filter((t) => t.type === String(req.query.type));
  if (req.query.difficulty) list = list.filter((t) => t.difficulty === Number(req.query.difficulty));
  if (req.query.q) { const q = String(req.query.q); list = list.filter((t) => byText(t, q)); }
  if (req.query.rule) list = list.filter((task) => studyRule(task, String(req.query.rule)));
  if (req.query.mine && req.user) list = []; // у каталога нет автора
  return list;
}

// Банк заданий: каталог из репозитория + задания учителей из БД
r.get('/', wrap(async (req, res) => {
  const q = { subject: req.query.subject || 'russian', seedKey: { $nin: catalogTaskSeeds }, ...visibleFilter(req.user) };
  if (req.query.n) q.n = Number(req.query.n);
  if (req.query.type) q.type = String(req.query.type);
  if (req.query.difficulty) q.difficulty = Number(req.query.difficulty);
  if (req.query.rule) q.rules = String(req.query.rule);
  if (req.query.mine && req.user) { delete q.$or; q.author = req.user._id; }
  if (req.query.q) q.$and = [{ $or: [{ body: { $regex: esc(req.query.q), $options: 'i' } }, { instruction: { $regex: esc(req.query.q), $options: 'i' } }] }];
  const limit = Math.min(100, Number(req.query.limit) || 40);
  const page = Math.max(0, Number(req.query.page) || 0);
  const cat = filterCatalog(req);
  const [dbItems, dbTotal] = await Promise.all([
    Task.find(q).sort({ n: 1, difficulty: 1, createdAt: -1 }).limit(1000).populate(authorPop).lean(),
    Task.countDocuments(q),
  ]);
  const merged = [...cat, ...dbItems].sort(cmpTasks);
  const total = cat.length + dbTotal;
  const slice = merged.slice(page * limit, page * limit + limit);
  await attachPassages(slice);
  await attachStats(slice);
  const mine = (t) => !t.seedKey && req.user && (isAdmin(req.user) || String(t.author?._id || t.author) === String(req.user._id));
  res.json({ total, items: slice.map((t) => ({ ...publicTask(t, { full: mine(t) }), canEdit: !!mine(t) })) });
}));

// Счётчики заданий по номерам (для страницы тренировок)
r.get('/counts', wrap(async (req, res) => {
  const subject = req.query.subject || 'russian';
  const acc = {};
  const add = (n, type, d, c) => { const k = `${n}|${type}|${d}`; acc[k] = (acc[k] || 0) + c; };
  for (const t of catalogTasks) if (t.subject === subject && t.visibility === 'public') add(t.n, t.type, t.difficulty || 1, 1);
  const rows = await Task.aggregate([
    { $match: { subject, visibility: 'public', seedKey: { $nin: catalogTaskSeeds } } },
    { $group: { _id: { n: '$n', type: '$type', d: '$difficulty' }, c: { $sum: 1 } } },
  ]);
  for (const x of rows) add(x._id.n, x._id.type, x._id.d, x.c);
  res.json({ rows: Object.entries(acc).map(([k, c]) => { const [n, type, d] = k.split('|'); return { n: Number(n), type, difficulty: Number(d), count: c }; }) });
}));

r.get('/study', requireAuth, wrap(async (req, res) => {
  const [pool, progress] = await Promise.all([studyPool({ q: req.query.q, subject: req.query.subject || 'russian' }), studyProgress(req)]);
  const { filtered, facets, counts } = selectStudy(pool, progress, req.query);
  const limit = Math.max(1, Math.min(50, Math.trunc(Number(req.query.limit) || 12)));
  const page = Math.max(0, Math.trunc(Number(req.query.page) || 0));
  const sorters = {
    hard: (a, b) => b.difficulty - a.difficulty || a.n - b.n,
    easy: (a, b) => a.difficulty - b.difficulty || a.n - b.n,
    recent: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    fresh: (a, b) => Number(progress.answered.has(String(a._id))) - Number(progress.answered.has(String(b._id))) || cmpTasks(a, b),
  };
  const sorter = Object.hasOwn(sorters, req.query.sort) ? sorters[req.query.sort] : cmpTasks;
  const items = filtered.sort(sorter).slice(page * limit, (page + 1) * limit).map((task) => {
    const item = publicTask({ ...task, passage: null });
    return { ...item, progress: progressLabels(task, progress), hasPassage: Boolean(task.passage),
      hasAnswer: studyHasAnswer(task), canReveal: task.official && studyHasAnswer(task), format: studyFormat(task) };
  });
  res.json({ items, facets, counts, topics: pool.some((t) => !t.topic) ? [...bankTopics, 'Авторские задания'] : bankTopics, total: filtered.length, limit });
}));

r.delete('/saved', requireAuth, wrap(async (req, res) => {
  await clearSavedTasks(req);
  res.json({ ok: true });
}));

r.get('/saved', requireAuth, wrap(async (req, res) => res.json({ ids: [...await savedTasks(req)] })));

r.put('/:id/saved', requireAuth, wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Задание не найдено');
  if (typeof req.body?.saved !== 'boolean') fail(400, 'Укажите действие');
  if (req.body.saved) {
    const task = await findTaskAny(req.params.id);
    if (!task || task.visibility !== 'public' || task.archived) fail(404, 'Задание не найдено');
  }
  await saveTask(req, req.params.id, req.body.saved);
  res.json({ saved: req.body.saved });
}));

r.get('/:id/bank-answer', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Задание не найдено');
  const task = await findTaskAny(req.params.id);
  if (!task || !task.official || task.visibility !== 'public' || task.archived || !studyHasAnswer(task)) fail(404, 'Ответ недоступен');
  res.json({ answer: task.answer, explanation: explainTask(task), task: publicTask(task, { reveal: true }) });
}));

r.get('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Задание не найдено');
  const t = await findTaskAny(req.params.id);
  if (!t) fail(404, 'Задание не найдено');
  const mine = !t.seedKey && req.user && (isAdmin(req.user) || String(t.author?._id || t.author) === String(req.user._id));
  if (t.visibility === 'private' && !mine) fail(403, 'Это приватное задание');
  await attachStats([t]);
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
  t.answerType = ['digits', 'sequence', 'word', 'essay', 'integer', 'decimal'].includes(b.answerType) ? b.answerType : meta.answer;
  t.hints = (Array.isArray(b.hints) ? b.hints : []).map((h) => clampStr(h, 2000)).filter((h) => h.trim()).slice(0, 10);
  t.explanation = clampStr(b.explanation, 20000);
  t.rules = (Array.isArray(b.rules) ? b.rules : []).map(String).slice(0, 20);
  t.visibility = ['public', 'unlisted', 'private'].includes(b.visibility) ? b.visibility : 'public';
  t.source = clampStr(b.source, 200);
  if (b.matching && Array.isArray(b.matching.left) && b.matching.left.length) {
    t.matching = {
      leftTitle: clampStr(b.matching.leftTitle, 200), rightTitle: clampStr(b.matching.rightTitle, 200),
      left: b.matching.left.map((x) => clampStr(x, 1000)).slice(0, 10),
      right: (Array.isArray(b.matching.right) ? b.matching.right : []).map((x) => clampStr(x, 1000)).slice(0, 12),
    };
  } else t.matching = undefined;
  // Текст: выбрать существующий (БД или каталог) или создать новый
  if (b.passage && typeof b.passage === 'object' && b.passage.body) {
    if (b.passage._id && isId(b.passage._id)) {
      const p = catalogPassage(b.passage._id) || await Passage.findById(b.passage._id);
      if (p && (isAdmin(user) || String(p.author?._id || p.author) === String(user._id) || p.official)) {
        if (!p.official) { p.title = clampStr(b.passage.title, 200); p.body = clampStr(b.passage.body, 30000); p.source = clampStr(b.passage.source, 300); await p.save(); }
        t.passage = p._id;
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
  if (isCatalogTask(req.params.id)) fail(403, 'Это задание из репозитория — его можно изменить только через репозиторий. Скопируйте его и создайте свою версию.');
  const t = await Task.findById(req.params.id);
  if (!t) fail(404, 'Задание не найдено');
  ownerOrAdmin(req.user, t);
  await applyTask(t, req.body, req.user);
  await t.save();
  res.json({ task: publicTask(t, { full: true }) });
}));

r.post('/:id/copy', requireTeacher, wrap(async (req, res) => {
  const t = await findTaskAny(req.params.id);
  if (!t || (t.visibility === 'private' && String(t.author?._id || t.author) !== String(req.user._id) && !isAdmin(req.user))) fail(404, 'Задание не найдено');
  const o = { ...t };
  delete o._id; delete o.seedKey; delete o.importKey; delete o.createdAt; delete o.updatedAt; delete o.official; delete o.stats;
  o.author = req.user._id; o.visibility = 'private'; o.stats = { attempts: 0, correct: 0 };
  if (o.passage && typeof o.passage === 'object') o.passage = o.passage._id;
  const c = await Task.create(o);
  res.json({ task: publicTask(c, { full: true }) });
}));

r.delete('/:id', requireTeacher, wrap(async (req, res) => {
  if (isCatalogTask(req.params.id)) fail(403, 'Это задание из репозитория — удалить его можно только через репозиторий');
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
  res.json({
    items: [
      ...catalogPassages.map((p) => ({ _id: p._id, title: p.title, source: p.source, createdAt: p.createdAt, official: true })),
      ...items.map((p) => ({ ...p.toObject ? p.toObject() : p, official: false })),
    ],
  });
}));

export default r;
