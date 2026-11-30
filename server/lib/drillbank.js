// Банк для «нескончаемых» тренажёров. Вопросы строятся из выверенных данных
// каталога (ударения, задания с подтверждённым эталоном) и из реестра правил.
// Реестр правил — резервная механика: она делает играбельной любую категорию,
// даже если ни одно задание этого номера ещё не имеет подтверждённого ответа.

import { catalogTasks } from './catalog.js';
import rules from '../../shared/subjects/russian-rules.js';

const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').trim();

// ---- 1. Ударения ----
// Для тренажёра нужна пара «слово без ударения» → «форма с заглавной ударной».
// Берём её из разборов задания 4: там каждый вариант уже назван верным или
// исправлен на правильную форму.
function buildStressPool() {
  const fixPairs = new Map();
  for (const t of catalogTasks) {
    if (t.n !== 4 || !t.explanation) continue;
    for (const m of t.explanation.matchAll(/«([^»]+)» — неверно, правильно «([^»]+)»/g)) fixPairs.set(norm(m[1]), m[2]);
    for (const m of t.explanation.matchAll(/«([^»]+)» — верно \(([^)]+)\)/g)) {
      if (!fixPairs.has(norm(m[1]))) fixPairs.set(norm(m[1]), m[2]);
    }
  }
  const plainOf = (s) => String(s).replace(/[^А-Яа-яЁё]/g, '');
  const pool = [];
  for (const [k, form] of fixPairs) {
    const plain = plainOf(form);
    const keyLetters = k.replace(/[^а-яё]/g, '');
    // Форма должна состоять из тех же букв, что и слово, и иметь ровно одну
    // заглавную (ударную). Иначе ударение в тренажёре встанет не туда.
    if (plain.length !== keyLetters.length) continue;
    const caps = [...plain].filter((c) => /[А-ЯЁ]/.test(c)).length;
    if (caps !== 1) continue;
    if (plain.toLowerCase().replace(/ё/g, 'е') !== keyLetters.replace(/ё/g, 'е')) continue;
    pool.push({ word: keyLetters, form: plain });
  }
  return pool;
}

// ---- 2. Паронимы ----
function buildParonymPool() {
  const pool = [];
  for (const t of catalogTasks) {
    if (t.n !== 5 || !(t.body || '').trim()) continue;
    for (const m of t.body.matchAll(/^\s*\d\)\s*(.+)$/gm)) pool.push({ sentence: m[1].trim() });
  }
  return pool;
}

export const DRILL_CATEGORIES = [
  { id: 'stress', n: 4, title: 'Ударения', desc: 'Орфоэпический минимум: выберите верное ударение.' },
  { id: 'paronym', n: 5, title: 'Паронимы', desc: 'Различаем паронимы и выбираем нужное слово.' },
  { id: 'lexnorm', n: 6, title: 'Лексические нормы', desc: 'Лишнее слово, плеоназм, сочетаемость.' },
  { id: 'morph', n: 7, title: 'Морфологические нормы', desc: 'Формы слова: числительные, падежи, степени.' },
  { id: 'syntax', n: 8, title: 'Синтаксические нормы', desc: 'Соответствие ошибок и предложений.' },
  { id: 'roots', n: 9, title: 'Корни', desc: 'Проверяемые, непроверяемые, чередующиеся гласные.' },
  { id: 'prefixes', n: 10, title: 'Приставки', desc: 'ПРЕ-/ПРИ-, З/С, Ы/И, Ъ/Ь.' },
  { id: 'suffixes', n: 11, title: 'Суффиксы', desc: 'Суффиксы разных частей речи.' },
  { id: 'endings', n: 12, title: 'Окончания и причастия', desc: 'Спряжения и суффиксы причастий.' },
  { id: 'neni', n: 13, title: 'НЕ и НИ', desc: 'Слитное и раздельное написание.' },
  { id: 'separate', n: 14, title: 'Слитно/раздельно/дефис', desc: 'Наречия, союзы, предлоги, ПОЛ-/ПОЛУ-.' },
  { id: 'nn', n: 15, title: 'Н и НН', desc: 'Прилагательные, причастия, краткие формы.' },
  { id: 'punct16', n: 16, title: 'Однородные и ССП', desc: 'Когда запятая нужна, а когда нет.' },
  { id: 'punct17', n: 17, title: 'Обособленные члены', desc: 'Причастные и деепричастные обороты.' },
  { id: 'punct18', n: 18, title: 'Вводные и обращения', desc: 'Как отличить вводные слова.' },
  { id: 'punct19', n: 19, title: 'СПП', desc: 'Знаки препинания в сложноподчинённом предложении.' },
  { id: 'punct20', n: 20, title: 'Разные виды связи', desc: 'Стык союзов и сложные конструкции.' },
  { id: 'punct21', n: 21, title: 'Тире и двоеточие', desc: 'Пунктуационный анализ текста.' },
  { id: 'tropes', n: 22, title: 'Средства выразительности', desc: 'Тропы и фигуры речи.' },
  { id: 'text', n: 23, title: 'Содержание текста', desc: 'Верные и неверные утверждения.' },
  { id: 'style', n: 3, title: 'Стили речи', desc: 'Функциональные разновидности языка.' },
  { id: 'lexis', n: 25, title: 'Лексика текста', desc: 'Синонимы, антонимы, фразеологизмы.' },
];

export const DRILL_CATEGORY_BY_ID = Object.fromEntries(DRILL_CATEGORIES.map((c) => [c.id, c]));

export function tasksByN(n) {
  return catalogTasks.filter((t) => t.n === n && (t.body || t.matching || t.passage));
}

// Задания с подтверждённым эталоном — единственные, что годятся для проверки.
export function solvedByN(n) {
  return catalogTasks.filter((t) => t.n === n && t.answerStatus === 'ok' && t.answer);
}

// ---- 3. Вопросы по реестру правил (резерв для любой категории) ----
export function rulesByN(n) {
  if (n == null) return rules.filter((r) => r.text && r.text.length > 40);
  return rules.filter((r) => r.n === n && r.text && r.text.length > 40);
}

/** Основа названия правила: «Вводные слова» → «вводные слов», «-ИК- и -ЕК-» → «ик». */
export function titleStem(title) {
  const words = String(title || '').toLowerCase().match(/[а-яё]{3,}/g);
  if (!words || !words.length) return '';
  const first = words[0];
  return first.replace(/[аеиоуыэюяйь]$/u, '');
}

/**
 * Подбирает правдоподобные, но однозначно неверные дистракторы.
 * Сначала берём правила из соседних номеров того же блока КИМ, затем (если
 * их мало) — из всего реестра: лучше два варианта из другой темы, чем вопрос
 * без ответа. Отбрасываем названия с той же основой, что у верного, иначе
 * вариант формально тоже подходит и задание становится спорным.
 */
export function distractorsFor(right, n, count = 3) {
  const stem = titleStem(right.title);
  const ok = (r) => {
    if (r.title === right.title || r.n === n) return false;
    const s = titleStem(r.title);
    if (!s || !stem) return true;            // пустая основа ничего не ограничивает
    if (s === stem) return false;
    if (s.startsWith(stem) || stem.startsWith(s)) return false;
    return true;
  };
  const [lo, hi] = THEMES.find(([a, b]) => n >= a && n <= b) || [1, 26];
  const near = rules.filter((r) => r.n >= lo && r.n <= hi).filter(ok);
  const far = rules.filter((r) => r.n < lo || r.n > hi).filter(ok);
  const out = [];
  for (const r of [...near.sort(() => Math.random() - 0.5), ...far.sort(() => Math.random() - 0.5)]) {
    if (!out.includes(r.title)) out.push(r.title);
    if (out.length >= count) break;
  }
  return out;
}

const THEMES = [[1, 3], [4, 8], [9, 15], [16, 21], [22, 26]]; // блоки КИМ

/** Первое предложение правила — по нему узнаём правило в вопросе. */
function firstSentence(text, max = 170) {
  const s = String(text).replace(/\s+/g, ' ').trim();
  const cut = s.match(/^.{0,170}?[.!?](?=\s|$)/);
  const out = (cut ? cut[0] : s).trim();
  return out.length > max ? out.slice(0, max - 1).trimEnd() + '…' : out;
}

/**
 * Формулировка правила без названия — для вопроса «как это называется?».
 * Многие правила начинаются прямо с названия («Вводные слова … выделяются
 * запятыми»), и если оставить как есть, ответ будет виден в вопросе.
 * Поэтому название вырезаем, а не выбрасываем правило целиком.
 */
export function promptText(rule, max = 170) {
  return maskTitle(rule, firstSentence(String(rule.text || ''), max));
}

/**
 * Варианты формулировки одного правила: разные предложения его текста.
 * Нужно там, где правил у номера мало (у задания 3 их два) — иначе вопрос
 * повторяется и «бесконечность» тренажёра вырождается.
 */
export function promptVariants(rule, max = 170) {
  const out = [promptText(rule, max)];
  const sents = String(rule.text || '').split(/(?<=[.!?])\s+/)
    .map((x) => x.trim()).filter((x) => x.length > 60);
  for (const sent of sents) {
    const v = maskTitle(rule, firstSentence(sent, max));
    if (v && v.length > 40 && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 4);
}

/**
 * Вырезает название правила из произвольной фразы.
 * Важно: в JS `\b` опирается на \w = [A-Za-z0-9_], поэтому для кириллицы
 * границу слова задаём явным lookbehind, иначе замена не сработает вовсе.
 */
function maskTitle(rule, text) {
  const title = String(rule.title || '').trim();
  const first = title.toLowerCase().split(/[\s(—–-]/)[0];
  const stem = (titleStem(title) || first);
  let t = String(text);

  if (stem.length >= 3) {
    const esc = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`(?<![а-яёa-z])${esc}[а-яё]*`, 'gi'), '…');
  }
  t = t
    .replace(/\s*—\s*…/g, ' — это')
    .replace(/…\s*—/g, '… —')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[…\s]*[—–:-]\s*/, '')
    .replace(/^…\s*/, '')
    .trim();
  if (t && t[0] === t[0].toLowerCase()) t = t[0].toUpperCase() + t.slice(1);
  return t;
}

let _stressPool = null;
export function stressPool() { return (_stressPool ||= buildStressPool()); }
let _paronymPool = null;
export function paronymPool() { return (_paronymPool ||= buildParonymPool()); }

export { DRILL_CATEGORIES as CATEGORIES, THEMES, firstSentence };