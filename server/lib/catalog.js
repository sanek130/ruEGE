// Каталог контента из репозитория (server/seed/*.js).
// Официальные задания, варианты, теория и тексты не хранятся в MongoDB —
// загружаются в память при старте. Их _id детерминированы из seedKey,
// поэтому ссылки в попытках, ошибках и работах учителя стабильны между деплоями.
// Пользовательский контент учителей по-прежнему лежит в БД — хелперы ниже
// объединяют оба источника.

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { passages as seedPassages, tasks as seedTasks, variants as seedVariants } from '../seed/ruege-data.js';
import { existsSync, readFileSync } from 'node:fs';
import { theory as seedTheoryRu } from '../seed/theory.js';
import { theoryBank } from '../seed/theory-bank.js';
import { lessons } from '../seed/lessons.js';
import { annotateWordGaps } from '../seed/gap-notes.js';
import { tasks as engineExampleTasks, passages as engineExamplePassages, variants as engineExampleVariants } from '../seed/engine-example.js';
import { russian } from '../../shared/subjects/russian.js';

const bank = JSON.parse(readFileSync(new URL('../seed/src/new-bank.json', import.meta.url), 'utf8'));
const parserBankPath = new URL('../seed/src/parser-bank.json', import.meta.url);
const parserBank = existsSync(parserBankPath) ? JSON.parse(readFileSync(parserBankPath, 'utf8')) : { passages: [], tasks: [], variants: [] };
const allPassages = [...bank.passages, ...parserBank.passages, ...engineExamplePassages, ...seedPassages];
const allTasks = [...bank.tasks, ...parserBank.tasks, ...engineExampleTasks, ...seedTasks.map((task) => ({ ...task, archived: true }))];
const allVariants = [...bank.variants, ...parserBank.variants, ...engineExampleVariants, ...seedVariants.map((variant) => ({ ...variant, archived: true }))];
const seedTheory = [
  ...seedTheoryRu.map((article) => {
    const match = article.slug.match(/^zadanie-(\d+)$/);
    const n = Number(match?.[1]);
    if (!lessons[n]) return article;
    const [notes, , ...examples] = lessons[n];
    const quick = examples.slice(0, 3).map(([context, , answer, , , why]) => `- **${context}** → ${answer}. ${why}`).join('\n');
    return { ...article, title: `Задание ${n}. ${russian.tasks[n - 1].title}`, summary: '',
      body: `## Как решать\n\n${notes}\n\n## Примеры\n\n${quick}\n\n---\n\n${article.body}` };
  }),
  ...theoryBank,
];
import { Task, Passage, Variant, Theory, Attempt, TaskStat, isId } from '../models/index.js';

const { Types } = mongoose;
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE = Date.UTC(2020, 0, 1);
const at = (i) => new Date(BASE + i * 60000);

// Детерминированный ObjectId из строкового ключа (24 hex-символа)
export const seedOid = (key) => new Types.ObjectId(crypto.createHash('md5').update(`ruege:${key}`).digest('hex').slice(0, 24));
const codeFromSeed = (key) => {
  const h = crypto.createHash('md5').update(`ruege-code:${key}`).digest();
  return Array.from({ length: 6 }, (_, i) => ALPH[h[i] % ALPH.length]).join('');
};

// ===== сборка каталога =====
const passageBySeed = new Map();
export const catalogPassages = allPassages.map((p, i) => {
  const o = {
    _id: seedOid(p.seedKey), subject: p.subject || 'russian', title: p.title || '', body: p.body,
    source: p.source || '', seedKey: p.seedKey, official: true, author: null,
    createdAt: at(i), updatedAt: at(i),
  };
  passageBySeed.set(p.seedKey, o);
  return o;
});
const passageById = new Map(catalogPassages.map((p) => [String(p._id), p]));

const taskBySeed = new Map();
const taskRecords = allTasks.map((t, i) => {
  const o = {
    _id: seedOid(t.seedKey), subject: t.subject || 'russian', n: t.n, type: t.type || '',
    difficulty: t.difficulty || 1, sourceId: t.sourceId, topic: t.topic, instruction: t.instruction || '', body: t.archived ? t.body || '' : (t.subject && t.subject !== 'russian' ? t.body || '' : annotateWordGaps(t, russian.tasks[t.n - 1]?.letters)),
    passage: t.passage ? (passageBySeed.get(t.passage) || null) : null,
    matching: t.matching && t.matching.left?.length ? t.matching : undefined,
    answer: t.answer ?? '', answerType: t.answerType || 'digits', answerStatus: t.answerStatus || 'ok',
    solutions: Array.isArray(t.solutions) ? t.solutions : [],
    tools: Array.isArray(t.tools) ? t.tools : [],
    rubric: t.rubric || null,
    examPolicy: t.examPolicy || null,
    year: t.year || (t.source?.match(/(\d{4})/) ? Number(t.source.match(/(\d{4})/)[1]) : undefined),
    hints: t.hints || [], explanation: t.explanation || '', rules: t.rules || [],
    author: null, visibility: 'public', official: true, source: t.source || 'ruEGE',
    seedKey: t.seedKey, archived: Boolean(t.archived), examEligible: Boolean(t.examEligible), stats: { attempts: 0, correct: 0 },
    createdAt: at(i), updatedAt: at(i),
  };
  taskBySeed.set(t.seedKey, o);
  return o;
});
export const catalogTasks = taskRecords.filter((task) => !task.archived);
export const catalogTaskSeeds = [...taskBySeed.keys()];
const taskById = new Map(taskRecords.map((t) => [String(t._id), t]));
const taskKeyForVariant = (key) => (taskBySeed.has(key) ? key : null);

const variantRecords = allVariants.map((v, i) => ({
  _id: seedOid(v.seedKey), subject: v.subject || 'russian', title: v.title, description: v.description || '',
  kind: v.kind || 'exam', n: v.n, difficulty: v.difficulty, year: v.year,
  tasks: (v.tasks || []).map(taskKeyForVariant).map((k) => taskBySeed.get(k)?._id).filter(Boolean),
  author: null, visibility: 'public', official: v.official !== false,
  code: codeFromSeed(v.seedKey),
  settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: true, ...(v.settings || {}) },
  seedKey: v.seedKey, archived: Boolean(v.archived), attemptsCount: 0, createdAt: at(i), updatedAt: at(i),
}));
export const catalogVariants = variantRecords.filter((variant) => !variant.archived);
export const catalogVariantSeeds = variantRecords.map((variant) => variant.seedKey);
const variantById = new Map(variantRecords.map((v) => [String(v._id), v]));
const variantByCode = new Map(variantRecords.map((v) => [v.code, v]));

export const catalogTheory = seedTheory.map((t, i) => ({
  _id: seedOid(`theory:${t.slug}`), subject: t.subject || 'russian', slug: t.slug, title: t.title,
  n: t.n || [], summary: t.summary || '', body: t.body || '', author: null,
  visibility: 'public', official: true, forkedFrom: t.forkedFrom,
  createdAt: at(i), updatedAt: at(i),
}));
const theoryBySlug = new Map(catalogTheory.map((t) => [t.slug, t]));

// ===== прямые обращения к каталогу =====
const clone = (t) => ({ ...t }); // копия, чтобы attachStats/attachPassages не трогали общий объект
export const catalogTask = (id) => { const t = taskById.get(String(id)); return t ? clone(t) : null; };
export const isCatalogTask = (id) => taskById.has(String(id));
export const catalogVariant = (id) => { const v = variantById.get(String(id)); return v ? clone(v) : null; };
export const isCatalogVariant = (id) => variantById.has(String(id));
export const catalogVariantByCode = (code) => { const v = variantByCode.get(String(code).toUpperCase()); return v ? clone(v) : null; };
export const catalogTheoryBySlug = (slug) => { const t = theoryBySlug.get(slug); return t ? clone(t) : null; };
export const catalogPassage = (id) => passageById.get(String(id)) || null;
export const variantBySeedKey = (key) => variantRecords.find((v) => v.seedKey === key) || null;

const authorPop = { path: 'author', select: 'name role' };

// ===== тексты (passage) =====
export async function resolvePassage(ref) {
  if (!ref) return null;
  if (typeof ref === 'object' && ref.body !== undefined) return ref; // уже populated/каталожный
  const id = ref._id || ref;
  return catalogPassage(id) || Passage.findById(id).lean();
}

// Проставляет task.passage объектом { _id, title, body, source } для всех заданий
export async function attachPassages(tasks) {
  const need = [];
  for (const t of tasks) {
    const p = t.passage;
    if (!p) { t.passage = null; continue; }
    if (typeof p === 'object' && p.body !== undefined) continue;
    const hit = catalogPassage(p._id || p);
    if (hit) t.passage = hit;
    else need.push(t);
  }
  if (need.length) {
    const ids = need.map((t) => t.passage._id || t.passage);
    const docs = await Passage.find({ _id: { $in: ids } }).lean();
    const m = new Map(docs.map((d) => [String(d._id), d]));
    for (const t of need) t.passage = m.get(String(t.passage._id || t.passage)) || null;
  }
  return tasks;
}

// ===== статистика solves для каталожных заданий (хранится в TaskStat) =====
export async function attachStats(tasks) {
  const ids = tasks.filter((t) => t.seedKey).map((t) => t._id);
  if (!ids.length) return tasks;
  const docs = await TaskStat.find({ task: { $in: ids } }).lean();
  const m = new Map(docs.map((d) => [String(d.task), d]));
  for (const t of tasks) {
    if (!t.seedKey) continue;
    const s = m.get(String(t._id));
    t.stats = { attempts: s?.attempts || 0, correct: s?.correct || 0 };
  }
  return tasks;
}

// ===== объединённые выборки: каталог + БД =====
export async function findTaskAny(id) {
  const c = catalogTask(id);
  if (c) return c;
  if (!isId(id)) return null;
  const t = await Task.findById(id).populate(authorPop).lean();
  if (t) await attachPassages([t]);
  return t;
}

// Map<String(_id), task> — каталог в первую очередь, остальное из БД
export async function getTasksByIds(ids) {
  const map = new Map();
  const rest = [];
  for (const id of ids || []) {
    const k = String(id);
    if (map.has(k)) continue;
    const c = catalogTask(id);
    if (c) map.set(k, c);
    else if (isId(id)) rest.push(id);
  }
  if (rest.length) {
    const docs = await Task.find({ _id: { $in: rest } }).populate(authorPop).lean();
    for (const t of docs) map.set(String(t._id), t);
  }
  await attachPassages([...map.values()]);
  return map;
}

export async function findVariantAny(key) {
  if (isId(key)) {
    const c = catalogVariant(key);
    if (c) return c;
    return Variant.findById(key).populate(authorPop).lean();
  }
  const c = catalogVariantByCode(key);
  if (c) return c;
  return Variant.findOne({ code: String(key).toUpperCase() }).populate(authorPop).lean();
}

// Пакетно для classes.js: Map<String(_id), variant>
export async function getVariantsByIds(ids) {
  const map = new Map();
  const rest = [];
  for (const id of ids || []) {
    const k = String(id);
    if (map.has(k)) continue;
    const c = catalogVariant(id);
    if (c) map.set(k, c);
    else if (isId(id)) rest.push(id);
  }
  if (rest.length) {
    const docs = await Variant.find({ _id: { $in: rest } }).populate(authorPop).lean();
    for (const v of docs) map.set(String(v._id), v);
  }
  return map;
}

// Короткий список заданий варианта в исходном порядке: [{ _id, n, difficulty, type }]
export async function variantTaskRefs(v) {
  const map = await getTasksByIds(v.tasks || []);
  return (v.tasks || []).map((id) => map.get(String(id))).filter(Boolean)
    .map((t) => ({ _id: t._id, n: t.n, difficulty: t.difficulty, type: t.type }));
}

export async function findTheoryAny(slug) {
  const c = catalogTheoryBySlug(slug);
  if (c) return c;
  return Theory.findOne({ slug }).populate(authorPop).lean();
}

// ===== счётчики решений по каталожным вариантам =====
export async function attachVariantStats(list) {
  const ids = list.filter((v) => v.seedKey).map((v) => v._id);
  if (!ids.length) return list;
  const rows = await Attempt.aggregate([
    { $match: { variant: { $in: ids } } },
    { $group: { _id: '$variant', c: { $sum: 1 } } },
  ]);
  const m = new Map(rows.map((r) => [String(r._id), r.c]));
  for (const v of list) if (v.seedKey) v.attemptsCount = m.get(String(v._id)) || 0;
  return list;
}

// ===== случайная выборка для тренировок и генерации вариантов =====
function matchCatalog(filter) {
  return catalogTasks.filter((t) =>
    (!filter.subject || t.subject === filter.subject) &&
    (!filter.n || t.n === filter.n) &&
    (!filter.type || t.type === filter.type) &&
    (!filter.difficulty || t.difficulty === Number(filter.difficulty)) &&
    (!filter.visibility || t.visibility === filter.visibility));
}

export function sampleCatalogTasks(filter, count) {
  const pool = matchCatalog(filter);
  const out = [];
  const used = new Set();
  while (out.length < count && used.size < pool.length) {
    const t = pool[Math.floor(Math.random() * pool.length)];
    if (used.has(t._id)) continue;
    used.add(t._id);
    out.push(clone(t));
  }
  return out;
}

// Случайные задания из каталога + пользовательского банка БД
export async function sampleTasksCombined(filter, count) {
  const cat = sampleCatalogTasks(filter, count);
  if (cat.length >= count) return cat.slice(0, count);
  const need = count - cat.length;
  const rows = await Task.aggregate([
    { $match: { ...filter, seedKey: { $nin: catalogTaskSeeds } } }, { $sample: { size: need } },
  ]);
  return [...cat, ...rows].slice(0, count);
}
