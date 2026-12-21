import { Attempt, Mistake, SavedTask, Task } from '../models/index.js';
import { catalogTasks, catalogTaskSeeds, isCatalogTask } from './catalog.js';
import { previewBody } from '../../shared/dsl.js';
import rules from '../../shared/subjects/russian-rules.js';

const ruleKeys = new Set(rules.map(({ key }) => key));

// В импорте часть тегов описывает весь номер. Точные фильтры для банка
// используют тип задания и признаки отдельных конструкций в его условии.
const clues = {
  'koren-prover': [9, /проверяем[а-яё]* гласн/i, /непроверяем/i],
  'koren-neprover': [9, /непроверяем/i],
  'koren-cheredov': [9, /чередующ|чередован/i],
  'prist-pre-pri': [10, /(?:^|[^а-яё])пр(?:[еи]|\.{2,})[а-яё]/i],
  'prist-z-s': [10, /(?:бе|ра|во|и|ни|чере)\.{2,}[а-яё]/i],
  'prist-y-i': [10, /(?:под|пред|без|раз|об|от|с)\.{2,}(?:г[рн]|с[кс]|м[еа]|гр|д[эе]|[юя])/i],
  'prist-tverd': [10, /(?:под|об|от|раз|с|из|пред|меж)\.{2,}[еёюя]/i],
  'suf-ik-ek': [11, /(?:ч|н|ж|ш|т|з)\.{2,}к(?:[,\s]|$)/i],
  'suf-iv-ev': [11, /\.{2,}в(?:ый|ая|ое|ые)/i],
  'suf-ova-yva': [11, /(?:ы|и|е|о)\.{2,}вать|\.{2,}вать/i],
  'ne-prich': [13, /\(не\)[а-яё]*(?:вш|ющ|ущ|ащ|ящ|уем|ем|им|(?:ен|ан|ян)н)[а-яё]*(?=[\s,.!?]|$)/i],
  'ne-glag': [13, /\(не\)[а-яё]+(?:ть|ться|л|ла|ли|лись|ется|ится|ишь|ешь)(?=[\s,.!?]|$)/i],
  'ne-pril': [13, /\(не\)[а-яё]+(?:ый|ая|ое|ые|ого|ому|ыми|но|ко)(?=[\s,.!?]|$)/i],
  'def-narech': [14, /\(по\)[а-яё]+(?:ому|ему|ски|цки|ьи)(?=[\s,.!?]|$)/i],
  'def-pol': [14, /\(пол\)/i],
  'slit-soyuzy': [14, /(?:ТО|ТАК|ЧТО)\((?:ЖЕ|БЫ)\)|\((?:ЗА|ПРИ|И)\)(?:ТО|ЧЁМ|ТАК)/i],
  'nn-krat': [15, /[а-яё]\(\d+\)(?:а|о|ы|ысь)(?=[\s,.!?]|$)/i],
  'nn-pril-suf': [15, /(?:о|е|а|я|и)\(\d+\)(?:ый|ая|ое|ые|ого|ому)/i],
  'nn-iskl': [15, /стекля\(\d+\)|оловя\(\d+\)|деревя\(\d+\)|ветре\(\d+\)/i],
};

export function studyRule(task, key) {
  if (!key || !ruleKeys.has(key)) return !key;
  if (!isCatalogTask(task._id) || !clues[key]) return Boolean(task.rules?.includes(key));
  const [n, include, exclude] = clues[key];
  if (task.n === n && task.body.includes('@' + key + ' ')) return true;
  const text = task.instruction + '\n' + task.body;
  return task.n === n && include.test(text) && !exclude?.test(text);
}

export const studyOwner = (req) => req.user ? { user: req.user._id } : { user: null, guestKey: req.guestKey };
const savedOwner = (req) => req.user ? 'u:' + req.user._id : 'g:' + req.guestKey;
const keyOf = (task) => String(task._id);

export async function savedTasks(req) {
  return new Set((await SavedTask.distinct('task', { owner: savedOwner(req) })).map(String));
}

export async function clearSavedTasks(req) {
  await SavedTask.deleteMany({ owner: savedOwner(req) });
}

export async function saveTask(req, task, saved) {
  const match = { owner: savedOwner(req), task };
  if (saved) await SavedTask.updateOne(match, { $setOnInsert: match }, { upsert: true });
  else await SavedTask.deleteOne(match);
}

export async function studyProgress(req, n) {
  const match = { 'items.answer': { $nin: ['', null] } };
  if (n) match['items.n'] = n;
  const [rows, saved, mistakes] = await Promise.all([
    Attempt.aggregate([
      { $match: { ...studyOwner(req), ...(n ? { 'items.n': n } : {}) } },
      { $unwind: '$items' },
      { $match: match },
      { $group: {
        _id: '$items.task',
        right: { $max: { $cond: [{ $and: ['$items.checked', { $not: ['$items.pending'] }, { $eq: ['$items.correct', true] }] }, 1, 0] } },
        wrong: { $max: { $cond: [{ $and: ['$items.checked', { $not: ['$items.pending'] }, { $eq: ['$items.correct', false] }] }, 1, 0] } },
      } },
    ]),
    savedTasks(req),
    req.user ? Mistake.find({ user: req.user._id, resolved: false, ...(n ? { n } : {}) }).sort({ updatedAt: 1 }).select('task').lean() : [],
  ]);
  return { answered: new Map(rows.map((row) => [keyOf(row), row])), saved, open: new Set(mistakes.map((m) => String(m.task))) };
}

export const STUDY_STATUSES = ['new', 'wrong', 'right', 'saved'];

export function matchesProgress(task, status, progress) {
  const id = keyOf(task);
  const seen = progress?.answered.get(id);
  switch (status) {
    case 'new': return !seen;
    case 'wrong': return Boolean(seen?.wrong);
    case 'right': return Boolean(seen?.right);
    case 'saved': return progress.saved.has(id);
    default: return true;
  }
}

export function progressLabels(task, progress) {
  const id = keyOf(task);
  return { tried: progress.answered.has(id), wrong: Boolean(progress.answered.get(id)?.wrong),
    right: Boolean(progress.answered.get(id)?.right), saved: progress.saved.has(id) };
}

export async function studyPool({ n, type, difficulty, rule, q, countReady = false, subject = 'russian' } = {}) {
  const filters = { subject, visibility: 'public', seedKey: { $nin: catalogTaskSeeds } };
  if (n) filters.n = Number(n);
  if (type) filters.type = String(type);
  if (difficulty) filters.difficulty = Number(difficulty);
  if (rule) filters.rules = String(rule);
  const word = typeof q === 'string' ? q.trim().toLowerCase().slice(0, 200) : '';
  if (word) {
    const pattern = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filters.$or = [{ instruction: pattern }, { body: pattern }];
  }
  const bank = catalogTasks.filter((task) => task.subject === subject && task.visibility === 'public'
    && (!n || task.n === Number(n)) && (!type || task.type === type) && (!difficulty || task.difficulty === Number(difficulty))
    && (!word || [task.sourceId, task.instruction, previewBody(task.body)].join(' ').toLowerCase().includes(word)) && studyRule(task, rule));
  const authored = await Task.find(filters).sort({ _id: 1 }).lean();
  const all = [...bank, ...authored];
  return countReady ? all.filter((task) => task.answerType !== 'essay' && (!task.answerStatus || task.answerStatus === 'ok') && String(task.answer ?? '').trim()) : all;
}

const shuffled = (list) => {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

export function trainingSet(pool, study, count, { quick = false } = {}) {
  if (!quick) return shuffled(pool).slice(0, count);
  const overdue = [...study.open].map((id) => pool.find((task) => keyOf(task) === id)).filter(Boolean);
  const misses = shuffled(pool.filter((task) => !study.open.has(keyOf(task)) && study.answered.get(keyOf(task))?.wrong));
  const topics = new Set([...overdue, ...misses].map((task) => task.n));
  const fresh = shuffled(pool.filter((task) => !study.answered.has(keyOf(task))));
  const neighbors = fresh.filter((task) => topics.has(task.n));
  return [...new Map([...overdue, ...misses, ...neighbors, ...fresh, ...shuffled(pool)].map((task) => [keyOf(task), task])).values()].slice(0, count);
}

export async function similarTasks(req, source, exclude = []) {
  const [pool, progress] = await Promise.all([
    studyPool({ n: source.n, subject: source.subject || 'russian', countReady: source.answerType !== 'essay' }),
    studyProgress(req, source.n),
  ]);
  const denied = new Set([keyOf(source), ...exclude.map(String)]);
  const rank = (t) => 4 * (t.type === source.type) + 2 * (!progress.answered.has(keyOf(t))) + (t.answerType === source.answerType) - 2 * (source.passage && String(t.passage?._id || t.passage) === String(source.passage._id || source.passage));
  return shuffled(pool.filter((task) => !denied.has(keyOf(task)))).sort((a, b) => rank(b) - rank(a)).slice(0, 1);
}
