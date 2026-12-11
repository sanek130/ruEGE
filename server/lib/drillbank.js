// Банк для «нескончаемых» тренажёров. Вопросы строятся из выверенных данных
// каталога (ударения, задания с подтверждённым эталоном) и из реестра правил.
// Реестр правил — резервная механика: она делает играбельной любую категорию,
// даже если ни одно задание этого номера ещё не имеет подтверждённого ответа.

import { catalogTasks } from './catalog.js';
import rules from '../../shared/subjects/russian-rules.js';
import { stress as stressSeed } from '../seed/dictionaries.js';
import { buildMinimumDict, stressIndex } from '../../tools/content/stresses.mjs';
import { rows, stripRowPrefix } from '../../tools/content/text.mjs';
import { nGaps, nNorm } from '../../tools/content/neni.mjs';
import { explainTask } from './task-explain.js';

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
  return distractorRuleObjs(right, n, count).map((r) => r.title);
}

/** То же, что distractorsFor, но возвращает объекты правил — нужны для заметок к вариантам. */
export function distractorRuleObjs(right, n, count = 3) {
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
    if (!out.some((x) => x.title === r.title)) out.push(r);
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

// ================= Пулы вопросов для /drill и /practice =================
// Формат вопроса: { context, q, correct, options[], explain, notes?[], details?[] }.
// options[0] всегда correct — вызывающий код перемешивает и сам считает индекс.
// notes — пояснение к каждому варианту в том же порядке, что и options.
// details — построчный разбор (предложения/пропуски/позиции соответствия).

const poolCache = new Map();
const cached = (key, fn) => {
  if (!poolCache.has(key)) poolCache.set(key, fn());
  return poolCache.get(key);
};

const VOWEL_RE = /[аеёиоуыэюя]/;

/**
 * Словарь ударений: орфоэпический минимум (ручная выверка) + таблицы теории.
 * При расхождении индексов ударения слово выбрасывается — неоднозначности
 * в тренажёре быть не должно.
 */
function verifiedStressEntries() {
  const entries = new Map();
  const conflicts = new Set();
  for (const [k, v] of buildMinimumDict()) entries.set(k, { form: v.form, idx: v.idx });
  for (const e of stressSeed) {
    const k = norm(e.k).replace(/[^а-я]/g, '');
    if (!k || conflicts.has(k)) continue;
    const cur = entries.get(k);
    if (cur) {
      if (cur.idx !== e.idx) { entries.delete(k); conflicts.add(k); }
      continue;
    }
    entries.set(k, { form: e.form, idx: e.idx });
  }
  return entries;
}

/** Тренажёр ударений: слово без ударения → варианты с заглавной ударной гласной. */
export function stressDrillPool() {
  return cached('stress-drill', () => {
    const out = [];
    for (const [word, e] of verifiedStressEntries()) {
      if (!/^[а-яё]+$/.test(word)) continue;
      const vowels = [...word].map((c, i) => (VOWEL_RE.test(c) ? i : -1)).filter((i) => i >= 0);
      if (e.idx < 0 || e.idx >= vowels.length) continue;
      const form = String(e.form || '');
      // Форма — то же слово (без учёта регистра и ё/е) ровно с одной ударной гласной.
      if (form.toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '') !== word) continue;
      if (stressIndex(form) !== e.idx) continue;
      const alts = [];
      vowels.forEach((pos, vi) => {
        if (vi === e.idx) return;
        const cand = word.slice(0, pos) + word[pos].toUpperCase() + word.slice(pos + 1);
        if (!alts.some((a) => a.text === cand)) alts.push({ text: cand, syllable: vi + 1 });
      });
      if (!alts.length) continue;
      const wrong = alts.slice(0, 3);
      out.push({
        context: word,
        q: 'Выберите правильное ударение.',
        correct: form,
        options: [form, ...wrong.map((a) => a.text)],
        explain: `Нормативное ударение — ${form}.`,
        notes: [
          `Верно: нормативное ударение «${form}»`,
          ...wrong.map((a) => `Ошибка: ударение на ${a.syllable}-й слог, нормативно «${form}»`),
        ],
      });
    }
    return out;
  });
}

/**
 * Вопросы по реестру правил: описание → название правила и наоборот.
 * Дистракторы берутся из других номеров (distractorRuleObjs), поэтому
 * формально верный ответ всегда один.
 */
export function ruleDrillPool(n) {
  return cached(`rule-drill:${n}`, () => {
    const out = [];
    for (const r of rulesByN(n)) {
      const variants = promptVariants(r);
      if (!variants.length) continue;
      const distract = distractorRuleObjs(r, n, 3);
      if (distract.length >= 2) {
        for (const v of variants.slice(0, 3)) {
          out.push({
            context: '',
            q: `«${v}» — выберите правило, которое это описывает.`,
            correct: r.title,
            options: [r.title, ...distract.map((d) => d.title)],
            explain: r.text,
            notes: [
              `Это правило «${r.title}»`,
              ...distract.map((d) => `«${d.title}» — правило задания ${d.n}, к описанию не относится`),
            ],
          });
        }
      }
      const descs = [];
      const seenDesc = new Set([norm(variants[0])]);
      for (const d of distractorRuleObjs(r, n, 6)) {
        const desc = promptText(d);
        if (!desc || desc.length < 30 || seenDesc.has(norm(desc))) continue;
        seenDesc.add(norm(desc));
        descs.push({ title: d.title, n: d.n, desc });
        if (descs.length >= 3) break;
      }
      if (descs.length >= 2) {
        out.push({
          context: '',
          q: `Правило «${r.title}». Выберите его точное описание.`,
          correct: variants[0],
          options: [variants[0], ...descs.map((d) => d.desc)],
          explain: r.text,
          notes: [
            `Верное описание правила «${r.title}»`,
            ...descs.map((d) => `Это описание правила «${d.title}» (задание ${d.n})`),
          ],
        });
      }
    }
    return out;
  });
}

// ---- Нарешка: реальные задания каталога с подтверждённым ответом ----
const PRACTICE_TYPES = new Set(['digits', 'sequence', 'word']);

function practiceContext(t) {
  const parts = [];
  if (t.passage?.body) parts.push(String(t.passage.body).trim());
  if (t.matching?.left?.length) {
    const left = t.matching.left.map((x, i) => `${i + 1}) ${stripRowPrefix(x)}`);
    const right = t.matching.right.map((x, i) => `${String.fromCharCode(1040 + i)}) ${stripRowPrefix(x)}`);
    parts.push([t.matching.leftTitle, ...left, '', t.matching.rightTitle, ...right].filter(Boolean).join('\n'));
  }
  if (t.body) parts.push(String(t.body).trim());
  return parts.filter(Boolean).join('\n\n');
}

/** Правдоподобные числовые дистракторы: мутации верного ответа (цифры). */
function digitMutations(digits) {
  const out = [];
  const push = (x) => {
    if (!x || x === digits || !/^\d+$/.test(x) || out.includes(x)) return;
    if (x[0] === '0' && digits[0] !== '0') return;
    out.push(x);
  };
  if (digits.length >= 2) push([...digits].reverse().join(''));
  for (let i = 0; i < digits.length && out.length < 14; i++) {
    const d = Number(digits[i]);
    push(digits.slice(0, i) + String((d + 1) % 10) + digits.slice(i + 1));
    push(digits.slice(0, i) + String((d + 9) % 10) + digits.slice(i + 1));
  }
  for (let i = 0; i + 1 < digits.length && out.length < 18; i++) {
    if (digits[i] === digits[i + 1]) continue;
    push(digits.slice(0, i) + digits[i + 1] + digits[i] + digits.slice(i + 2));
  }
  return out;
}

const contiguousRows = (rs) => {
  const ns = rs.map((r) => r.n).sort((a, b) => a - b);
  return ns.length >= 2 && ns.every((n, i) => n === i + 1);
};

// Числовые ответы бывают «1235», «4,7», «3; 6; 7». Для сравнения и мутаций
// работаем с цифрами; разделитель сохраняем при форматировании вариантов.
const digitInfo = (answer) => {
  const s = String(answer);
  const digits = s.replace(/\D/g, '');
  const seps = s.replace(/\d/g, '');
  const sep = seps.length && [...seps].every((c) => c === seps[0]) ? seps[0] : '';
  return { digits, sep, format: (d) => (sep ? [...d].join(sep) : d), valid: digits.length > 0 && /^[\d\s,;]+$/.test(s) };
};
// «digits» — неупорядоченный набор («4,7» = «7,4»), «sequence» — позиции важны.
const digitKey = (answer, type) => {
  const { digits } = digitInfo(answer);
  return type === 'sequence' ? digits : [...digits].sort().join('');
};

/** Построчный разбор: какие предложения/пропуски входят в ответ, а какие нет. */
function practiceDetails(t, answer, type) {
  const { digits: rawDigits } = digitInfo(answer);
  const digits = [...new Set(rawDigits.split(''))].sort((a, b) => a - b);
  if (!digits.length) return null;
  const set = new Set(digits);
  if (t.matching?.left?.length && digitInfo(answer).valid) {
    const { digits: md } = digitInfo(answer);
    const right = t.matching.right || [];
    if (md.length === t.matching.left.length && [...md].every((d) => Number(d) >= 1 && Number(d) <= right.length)) {
      return t.matching.left.map((x, i) => ({
        label: `${i + 1} → ${md[i]}`,
        text: `${stripRowPrefix(x)} ⇒ ${stripRowPrefix(right[Number(md[i]) - 1])}`,
        ok: true,
      }));
    }
  }
  const rs = rows(t.body);
  if (rs.length >= 2 && contiguousRows(rs) && digits.every((d) => Number(d) >= 1 && Number(d) <= rs.length)) {
    return rs.map((r) => ({ label: `${r.n})`, text: r.text, ok: set.has(String(r.n)) }));
  }
  // Знаки препинания: позиции (N) внутри текста — показываем контекст вокруг каждой.
  if ([17, 18, 19, 20, 21].includes(t.n)) {
    const body = String(t.body || '');
    const marks = [...body.matchAll(/\((\d{1,2})\)/g)];
    const idxs = new Set(marks.map((m) => m[1]));
    if (marks.length >= 2 && digits.every((d) => idxs.has(d))) {
      return marks.map((m) => {
        const before = body.slice(Math.max(0, m.index - 60), m.index).trim().split(/\s+/).slice(-5).join(' ');
        const after = body.slice(m.index + m[0].length, m.index + m[0].length + 60).trim().split(/\s+/).slice(0, 5).join(' ');
        return { label: `(${m[1]})`, text: `${before} (${m[1]}) ${after}`.replace(/\s+/g, ' ').trim(), ok: set.has(m[1]) };
      });
    }
  }
  // Пропуски (N) внутри слов разбираем только для задания 15 — там эта
  // разметка означает букву Н/НН. В других номерах (1)…(9) — номера предложений.
  if (t.n === 15) {
    const gaps = nGaps(t.body).filter((g) => nNorm(g.before, g.after));
    if (gaps.length >= 2) {
      const idxs = new Set(gaps.map((g) => g.idx));
      if (digits.every((d) => idxs.has(d))) {
        return gaps.map((g) => ({
          label: `(${g.idx})`,
          text: `${g.before}…${g.after}`.replace(/\s+/g, ' ').trim(),
          ok: set.has(g.idx),
        }));
      }
    }
  }
  return null;
}

function practiceQuestion(t, wordAnswers, digitAnswers) {
  const answer = String(t.answer || '').trim();
  const type = t.answerType || 'digits';
  const context = practiceContext(t);
  if (!context) return null;
  let options;
  if (type === 'word') {
    // Дистракторы — ответы других заданий того же номера, но не те, что
    // встречаются в этом задании: иначе вариант может оказаться тоже верным.
    const bodyRe = (w) => new RegExp(`(?<![а-яёa-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![а-яёa-z])`, 'i');
    const seen = new Set([norm(answer)]);
    const wrong = [];
    for (const a of wordAnswers) {
      const k = norm(a);
      if (seen.has(k) || bodyRe(k).test(t.body || '')) continue;
      seen.add(k);
      wrong.push(a);
      if (wrong.length >= 3) break;
    }
    if (!wrong.length) return null;
    options = [answer, ...wrong];
  } else {
    const info = digitInfo(answer);
    if (!info.valid) return null;
    const key = digitKey(answer, type);
    const seen = new Set([key]);
    const cands = [];
    // Сначала ответы других заданий того же номера (реалистичнее),
    // предпочтение — вариантам близкой длины.
    const pool = (digitAnswers[type] || [])
      .filter((a) => Math.abs(a.digits.length - info.digits.length) <= 1)
      .concat((digitAnswers[type] || []).filter((a) => Math.abs(a.digits.length - info.digits.length) > 1));
    for (const a of pool) {
      if (cands.length >= 3) break;
      const k = digitKey(a.raw, type);
      if (seen.has(k)) continue;
      seen.add(k);
      cands.push(a.raw);
    }
    for (const d of digitMutations(info.digits)) {
      if (cands.length >= 6) break;
      const k = digitKey(d, type);
      if (seen.has(k)) continue;
      seen.add(k);
      cands.push(info.format(d));
    }
    if (!cands.length) return null;
    options = [answer, ...cands.slice(0, 3)];
  }
  return {
    context,
    q: String(t.instruction || '').trim() || 'Выберите правильный ответ.',
    correct: answer,
    options,
    explain: explainTask(t) || `Ответ: ${answer}.`,
    notes: options.map((_, i) => (i === 0 ? 'Верный ответ.' : 'Этот вариант не является ответом задания.')),
    details: practiceDetails(t, answer, type),
  };
}

/** Нарешка по реальным заданиям каталога с подтверждённым ответом. */
export function practicePool(n) {
  return cached(`practice:${n}`, () => {
    const tasks = solvedByN(n).filter((t) =>
      PRACTICE_TYPES.has(t.answerType || 'digits') &&
      String(t.answer || '').trim() &&
      (t.body || t.matching?.left?.length || t.passage?.body));
    if (!tasks.length) return [];
    const wordAnswers = [];
    const wordSeen = new Set();
    for (const t of tasks) {
      if ((t.answerType || 'digits') !== 'word') continue;
      const a = String(t.answer).trim();
      if (!wordSeen.has(norm(a))) { wordSeen.add(norm(a)); wordAnswers.push(a); }
    }
    const digitAnswers = { digits: [], sequence: [] };
    const digitSeen = { digits: new Set(), sequence: new Set() };
    for (const t of tasks) {
      const ty = t.answerType || 'digits';
      const raw = String(t.answer || '').trim();
      if ((ty === 'digits' || ty === 'sequence') && digitInfo(raw).valid) {
        const k = digitKey(raw, ty);
        if (!digitSeen[ty].has(k)) {
          digitSeen[ty].add(k);
          digitAnswers[ty].push({ raw, digits: digitInfo(raw).digits });
        }
      }
    }
    const out = [];
    for (const t of tasks) {
      const q = practiceQuestion(t, wordAnswers, digitAnswers);
      if (q) out.push(q);
    }
    return out;
  });
}