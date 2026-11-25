// Контент ruEGE (задания, тексты, варианты, общая теория) живёт не в базе, а в репозитории GitHub:
//   content/theory.js     — официальная теория
//   content/materials.js  — passages / tasks / variants (+ news / projects как запасной источник)
//
// Сервер читает эти файлы один раз и держит их в памяти (кэш). Источник:
//   1) CONTENT_RAW_URL — ссылка на raw.githubusercontent.com (или любой другой raw-URL с папкой content/);
//      обновляется раз в CONTENT_TTL (по умолчанию 5 минут) либо при старте.
//   2) Если CONTENT_RAW_URL не задан или сеть недоступна — локальная копия из папки content/ репозитория
//      (она же попадает в деплой Render вместе с кодом).
// Данные только читаются: пользователь ничего не меняет, поэтому БД для них не нужна — сайт быстрее,
// а теорию и задания можно править обычным коммитом/PR в GitHub.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { taskMeta } from '../../shared/subjects/index.js';
import { publicTask, userBrief } from './present.js';

const SLUG_RX = /^[a-z0-9-]+$/i;
const isSlugId = (v) => typeof v === 'string' && SLUG_RX.test(v) && !/^[0-9a-f]{24}$/i.test(v);

export const isContentId = (v) => typeof v === 'string' && /^[a-z0-9-]+$/i.test(v) && !/^[0-9a-f]{24}$/i.test(v);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DIR = process.env.CONTENT_DIR || path.join(__dirname, '..', '..', 'content');
const RAW_BASE = (process.env.CONTENT_RAW_URL || '').replace(/\/+$/, '');
const TTL = Math.max(30, Number(process.env.CONTENT_TTL) || 300) * 1000;
const FILES = ['theory.js', 'materials.js'];

let cache = null; // { at, theory, passages, tasks, variants, news, projects, byKey, passageByKey, byN }
let loading = null;

const EXPORTED = ['theory', 'passages', 'tasks', 'variants', 'news', 'projects'];

function parseModule(code, fileName) {
  // content/*.js — ES-модули без импортов. Превращаем экспорты в присваивания и выполняем в песочнице.
  const transformed = code.replace(/\bexport\s+(?:const|let|var|function)\s/g, (m) => m.replace('export ', ''));
  const ctx = vm.createContext({ module: {}, exports: {}, console });
  vm.runInContext(transformed, ctx, { filename: fileName, timeout: 5000 });
  const out = {};
  for (const name of EXPORTED) {
    try { out[name] = vm.runInContext(`typeof ${name} === 'undefined' ? undefined : ${name}`, ctx); }
    catch { out[name] = undefined; } // в файле нет такой секции (например, theory.js содержит только теорию)
  }
  return out;
}

async function fetchRaw(name) {
  const res = await fetch(`${RAW_BASE}/${name}`, { signal: AbortSignal.timeout(8000), headers: { 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${name}`);
  return res.text();
}

async function loadSources() {
  const parts = {};
  for (const name of FILES) {
    let code = null;
    if (RAW_BASE) {
      try { code = await fetchRaw(name); } catch (e) { console.warn(`[content] github ${name}: ${e.message} — беру локальную копию`); }
    }
    if (code == null) code = await readFile(path.join(LOCAL_DIR, name), 'utf8');
    parts[name] = code;
  }
  const th = parseModule(parts['theory.js'], 'theory.js');
  const ma = parseModule(parts['materials.js'], 'materials.js');
  return { theory: th.theory || [], ...ma };
}

function index(raw) {
  const passages = (raw.passages || []).map((p) => ({ ...p, _id: p.seedKey, subject: p.subject || 'russian' }));
  const passageByKey = Object.fromEntries(passages.map((p) => [p.seedKey, p]));
  const tasks = (raw.tasks || []).map((t) => ({
    ...t,
    _id: t.seedKey,
    subject: t.subject || 'russian',
    difficulty: t.difficulty || 1,
    answer: String(t.answer ?? ''),
    hints: t.hints || [],
    rules: t.rules || [],
    passage: t.passage ? (passageByKey[t.passage] || null) : null,
  }));
  const variants = (raw.variants || []).map((v) => ({
    ...v, _id: v.seedKey, subject: v.subject || 'russian', official: true, author: null,
    visibility: v.visibility || 'public', kind: v.kind || 'exam', attemptsCount: 0,
    settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: true, ...(v.settings || {}) },
  }));
  return {
    theory: raw.theory || [],
    passages: raw.passages || [],
    tasks,
    variants,
    news: raw.news || [],
    projects: raw.projects || [],
    byKey: Object.fromEntries(tasks.map((t) => [t.seedKey, t])),
    passageByKey,
    byN: tasks.reduce((acc, t) => { (acc[t.n] ||= []).push(t); return acc; }, {}),
  };
}

export async function getContent(force = false) {
  if (!force && cache && Date.now() - cache.at < TTL) return cache;
  if (!force && loading) return loading;
  loading = (async () => {
    try {
      const data = index(await loadSources());
      cache = { at: Date.now(), ...data };
    } catch (e) {
      if (cache) console.warn('[content] обновление не удалось, оставляю прошлую версию:', e.message);
      else { console.error('[content] не удалось загрузить контент:', e.message); throw e; }
    } finally { loading = null; }
    return cache;
  })();
  return loading;
}

// Задание по ссылке: seedKey ('t4-1') из контента или ObjectId своей задачи учителя (её берёт вызывающий)
export async function findContentTask(key) {
  if (!key) return null;
  const c = await getContent();
  return c.byKey[String(key)] || null;
}

export async function resolveTasks(refs) {
  const c = await getContent();
  const out = [];
  for (const r of refs || []) {
    const t = typeof r === 'string' || typeof r === 'number' ? c.byKey[String(r)] : null;
    if (t) out.push(t);
  }
  return out;
}

export async function contentVariantRefs(key) {
  const c = await getContent();
  return c.variants.find((v) => v.seedKey === String(key) || v.code === String(key).toUpperCase()) || null;
}

// ===== смешанные ссылки на задания (контент GitHub + свои задания учителей в БД) =====

async function dbTasks(oids, populate) {
  if (!oids.length) return [];
  const { Task } = await import('../models/index.js'); // динамически, чтобы не тянуть mongoose в утилитах
  return Task.find({ _id: { $in: oids } }).populate(populate || undefined);
}

// refs: массив (seedKey | ObjectId | {_id}) -> массив объектов заданий в исходном порядке.
// Позиции ссылок, которые нигде не разрешились, сохраняются как null (нужно для упорядоченных списков).
export async function resolveMixedTasks(refs, { populate } = {}) {
  const c = await getContent();
  const oids = (refs || []).filter((r) => r && !isContentId(typeof r === 'object' ? String(r._id || r) : String(r))).map((r) => (r && r._id ? r._id : r));
  const db = await dbTasks(oids, populate);
  const byId = Object.fromEntries(db.map((t) => [String(t._id), t]));
  const out = [];
  for (const r of refs || []) {
    const key = typeof r === 'object' && r !== null ? String(r._id || '') : String(r || '');
    if (!key) continue;
    out.push(isContentId(key) ? c.byKey[key] || null : byId[key] || null);
  }
  return out;
}

// Смешанные ссылки на тексты: seedKey (контент GitHub) или ObjectId (свой текст учителя в БД)
export async function resolvePassages(refs) {
  const c = await getContent();
  const oids = (refs || []).filter((r) => r && !isContentId(String(r)));
  let byId = {};
  if (oids.length) {
    const { Passage } = await import('../models/index.js');
    const docs = await Passage.find({ _id: { $in: oids } }).lean();
    byId = Object.fromEntries(docs.map((p) => [String(p._id), p]));
  }
  return (refs || []).map((r) => {
    const key = String(r ?? '');
    if (!key) return null;
    return isContentId(key) ? c.passageByKey[key] || null : byId[key] || null;
  });
}

// refs: Map/объект seedKey->count (для тренировок) + фильтры по номеру/типу/сложности
export async function pickMixedTasks(filter, count) {
  const c = await getContent();
  const ok = (t) => (!filter.n || t.n === Number(filter.n))
    && (!filter.type || t.type === String(filter.type))
    && (!filter.difficulty || t.difficulty === Number(filter.difficulty));
  // официальные задания — из контента на GitHub
  const pool = c.tasks.filter((t) => (t.subject || 'russian') === (filter.subject || 'russian') && ok(t)).map((t) => ({ _id: t._id, n: t.n }));
  // публичные задания учителей из БД тоже участвуют в тренировках
  const { Task } = await import('../models/index.js');
  const q = { visibility: 'public', subject: filter.subject || 'russian' };
  if (filter.n) q.n = Number(filter.n);
  if (filter.type) q.type = String(filter.type);
  if (filter.difficulty) q.difficulty = Number(filter.difficulty);
  const mine = await Task.find(q).select('n').limit(500).then((xs) => xs.map((x) => ({ _id: x._id, n: x.n })));
  const all = [...pool, ...mine];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, count);
}

// ===== единый доступ «контент (GitHub) + задания учителей (БД)» =====
// Все маршруты обращаются только через эти функции: сначала память/кэш контента, в БД — только id учителей.

const oidSet = (ids) => new Set((ids || []).filter((x) => x && !isContentId(String(x))).map((x) => String(typeof x === 'object' ? (x._id || x) : x)));

async function dbTasksByIds(ids, { populate } = {}) {
  const oids = [...oidSet(ids)];
  if (!oids.length) return {};
  const { Task } = await import('../models/index.js');
  const docs = await Task.find({ _id: { $in: oids } }).populate(populate || undefined);
  return Object.fromEntries(docs.map((t) => [String(t._id), t]));
}

// refs: массив (seedKey | ObjectId | {_id}) -> массив заданий в исходном порядке (пропуская несуществующие)
export async function getTasksByIds(refs, { populate } = {}) {
  const c = await getContent();
  const db = await dbTasksByIds(refs, { populate });
  const out = [];
  for (const r of refs || []) {
    const key = typeof r === 'object' && r !== null ? String(r._id || '') : String(r ?? '');
    if (!key) continue;
    out.push(isContentId(key) ? c.byKey[key] : db[key] || null);
  }
  return out.filter(Boolean);
}

// Один документ задания по seedKey (контент) или ObjectId (задача учителя)
export async function getTaskById(id, { populate } = {}) {
  if (id == null) return null;
  const key = typeof id === 'object' ? String(id._id || '') : String(id);
  if (!key) return null;
  if (isContentId(key)) return findContentTask(key);
  const db = await dbTasksByIds([key], { populate });
  return db[key] || null;
}

// Ссылка на текст задания (passage может быть строкой-seedKey из контента или ObjectId/документом из БД)
async function passageRefOf(t) {
  if (!t.passage) return null;
  if (typeof t.passage === 'object') return t.passage;
  const key = String(t.passage);
  if (isSlugId(key)) { const c = await getContent(); return c.passageByKey[key] || null; }
  const { Passage } = await import('../models/index.js');
  return Passage.findById(key).lean().catch(() => null);
}

// Публичное представление задания (тот же формат, что отдаёт /api/tasks) с учётом прав доступа
export async function presentTask(t, { user, reveal = false, full = false } = {}) {
  if (!t) return null;
  const isMine = !!user && (isAdminUser(user) || (!!t.author && String(t.author?._id || t.author) === String(user._id)));
  const passage = await passageRefOf(t);
  return publicTask({ ...t, passage }, { reveal: reveal || isMine, full: full || isMine });
}

function isAdminUser(u) { return u && (u.role === 'admin' || u.admin); }

// Список заданий по фильтру (n/type/difficulty/q/visibility) — контент + БД
export async function listTasks(filter = {}, { user, limit = 40, page = 0 } = {}) {
  const c = await getContent();
  const rx = filter.q ? new RegExp(String(filter.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
  const okStr = (v, want) => !want || String(v || '') === String(want);
  const contentOk = (t) => ((t.subject || 'russian') === (filter.subject || 'russian'))
    && (!filter.n || t.n === Number(filter.n)) && okStr(t.type, filter.type)
    && (!filter.difficulty || t.difficulty === Number(filter.difficulty))
    && (!rx || rx.test(`${t.instruction || ''} ${t.body || ''}`));
  let mine = [];
  if (filter.mine && user) {
    const { Task } = await import('../models/index.js');
    const q = { author: user._id };
    if (filter.n) q.n = Number(filter.n);
    if (filter.type) q.type = String(filter.type);
    mine = await Task.find(q).sort({ n: 1, createdAt: -1 }).limit(200).populate('author', 'name role').populate('passage', 'title');
  } else {
    const { Task } = await import('../models/index.js');
    const q = { subject: filter.subject || 'russian', visibility: 'public' };
    if (filter.n) q.n = Number(filter.n);
    if (filter.type) q.type = String(filter.type);
    if (filter.difficulty) q.difficulty = Number(filter.difficulty);
    if (rx) q.$or = [{ body: rx }, { instruction: rx }];
    mine = await Task.find(q).sort({ n: 1, difficulty: 1, createdAt: -1 }).limit(500).populate('author', 'name role').populate('passage', 'title');
  }
  const pool = [...c.tasks.filter(contentOk), ...mine];
  const total = pool.length;
  const items = pool.slice(page * limit, page * limit + limit);
  return { total, items };
}

// Счётчики для страницы тренировок (контент + публичные задания учителей)
export async function countsForTraining(subject = 'russian') {
  const rows = await taskCounts(subject);
  return rows;
}

// Случайные задания для тренировки по фильтру
export async function randomTasks(filter, count) {
  return pickMixedTasks(filter, count);
}

// Тексты для редактора учителя: контент (read-only) + свои тексты из БД
export async function listPassages(user) {
  const c = await getContent();
  const fromContent = c.passages.map((p) => ({ _id: p._id, title: p.title, source: p.source, content: true }));
  let mine = [];
  if (user) {
    const { Passage } = await import('../models/index.js');
    mine = await Passage.find({ author: user._id }).sort({ createdAt: -1 }).limit(200).select('title source createdAt').lean();
  }
  return [...fromContent, ...mine];
}

// ===== теория: общая — из контента на GitHub, свои статьи учителей — из БД =====

const thBrief = (t) => ({
  _id: t._id || t.slug, slug: t.slug, title: t.title, n: t.n || [], summary: t.summary || '',
  official: !!t.official, visibility: t.visibility || 'public', author: t.author || null,
  forkedFrom: t.forkedFrom, updatedAt: t.updatedAt,
});

export async function listTheory(query = {}, user = null) {
  const c = await getContent();
  const subject = query.subject || 'russian';
  const official = c.theory
    .filter((t) => !query.n || (t.n || []).includes(Number(query.n)))
    .map((t) => thBrief({ ...t, official: true, visibility: 'public' }));
  const { Theory } = await import('../models/index.js');
  const or = [{ visibility: 'public' }];
  if (user) or.push({ author: user._id });
  const q = { subject, $or: or };
  if (query.n) q.n = Number(query.n);
  const dbItems = await Theory.find(q).sort({ n: 1, title: 1 }).populate('author', 'name role').select('-body');
  const mine = dbItems.map((t) => thBrief({
    ...t.toObject(), author: userBrief(t.author),
  }));
  return [...official, ...mine];
}


export async function findTheoryBySlug(slug, user = null) {
  const c = await getContent();
  const ct = c.theory.find((t) => t.slug === String(slug));
  if (ct) {
    const { Theory } = await import('../models/index.js');
    const versions = await Theory.find({ forkedFrom: ct.slug, visibility: 'public' }).populate('author', 'name').select('slug title author visibility');
    const mine = user ? await Theory.find({ forkedFrom: ct.slug, author: user._id }).populate('author', 'name').select('slug title author visibility') : [];
    return {
      theory: { ...thBrief(ct), body: ct.body, canEdit: false },
      versions: [...versions, ...mine].map((v) => thBrief({ ...v.toObject(), author: userBrief(v.author) })),
    };
  }
  const { Theory } = await import('../models/index.js');
  const t = await Theory.findOne({ slug: String(slug) }).populate('author', 'name role');
  if (!t) return null;
  const isAdmin = user && user.role === 'admin';
  const isMine = !!user && String(t.author?._id || t.author) === String(user._id);
  if (t.visibility === 'private' && !isMine && !isAdmin) throw Object.assign(new Error('Это приватная статья'), { status: 403 });
  const versions = await Theory.find({ forkedFrom: t.slug, $or: [{ visibility: 'public' }, ...(user ? [{ author: user._id }] : [])] }).populate('author', 'name').select('slug title author visibility');
  return { theory: { ...thBrief({ ...t.toObject(), author: userBrief(t.author) }), body: t.body, canEdit: !!(isMine || isAdmin) }, versions: versions.map((v) => thBrief({ ...v.toObject(), author: userBrief(v.author) })) };
}

export async function taskCounts(subject = 'russian') {
  const c = await getContent();
  const rows = {};
  const add = (n, type, difficulty) => {
    if (!n) return;
    const meta = taskMeta(subject, n);
    if (!meta) return;
    const k = `${n}|${type || ''}|${difficulty || 1}`;
    rows[k] = (rows[k] || 0) + 1;
  };
  for (const t of c.tasks) if ((t.subject || 'russian') === subject) add(t.n, t.type, t.difficulty);
  const { Task } = await import('../models/index.js');
  const agg = await Task.aggregate([{ $match: { subject, visibility: 'public' } }, { $group: { _id: { n: '$n', type: '$type', d: '$difficulty' }, c: { $sum: 1 } } }]);
  for (const x of agg) add(x._id.n, x._id.type, x._id.d);
  return Object.entries(rows).map(([k, count]) => { const [n, type, d] = k.split('|'); return { n: Number(n), type, difficulty: Number(d), count }; });
}
