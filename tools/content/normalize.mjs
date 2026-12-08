// Нормализация банка заданий: чистка разметки, переклассификация, дедуп,
// приведение формата ответа к единому виду внутри номера.
//
// Импортируемый модуль, а не CLI: сборка запускает normalizeTasks() до решателя.

import { rows, alpha } from './text.mjs';
import rulesRegistry from '../../shared/subjects/russian-rules.js';

const RULE_N = Object.fromEntries(rulesRegistry.map((r) => [r.key, r.n]));

const FFFD_FIX = [
  [/Бо\uFFFD\s*ьшую/gu, 'Большую'],
  [/заповедник \uFFFD самый/gu, 'заповедник — самый'],
  [/Гордость заповедника \uFFFD популяция/gu, 'Гордость заповедника — популяция'],
  [/троп \uFFFD \(А\)/gu, 'троп — (А)'],
  [/базаре \uFFFD продали/gu, 'базаре — продали'],
  [/Предложения 2\uFFFD 5/gu, 'Предложения 2–5'],
  [/Предложения 3\uFFFD 13/gu, 'Предложения 3–13'],
  [/14\uFFFD 18/gu, '14–18'],
];

/** Убирает последствия битой кодировки и нормализует типографику. */
export function cleanMarkup(s) {
  let out = String(s ?? '');
  for (const [re, to] of FFFD_FIX) out = out.replace(re, to);
  // оставшиеся U+FFFD — в дефис-тире (безопасно внутри диапазонов/приложений)
  out = out.replace(/\uFFFD/gu, '—');
  // многоточие-заглушка из ФИПИ-выгрузки
  out = out.replace(/<\.\.\.>/g, '<…>').replace(/<…\s*>/g, '<…>');
  // (НЕ) СЛОВО → (НЕ)СЛОВО (иначе движок не видит пропуск)
  out = out.replace(/\((НЕ|НИ)\)\s+(?=[А-ЯЁA-Z])/gu, '($1)');
  return out;
}

/** Канонический ключ правила для каждого номера (совпадает с rule.n === n). */
export const RULE_FOR_N = {
  1: 'svyaz-soyuzy', 2: 'leks-mnogoznach', 3: 'stili', 4: 'udarenie', 5: 'paronimy',
  6: 'leksicheskaya-sochetaemost', 7: 'morfologicheskie-normy', 8: 'sintaksicheskie-normy',
  9: 'pravopisanie-korney', 10: 'pristavki-razdelitelnye-znaki', 11: 'suffiksy', 12: 'okonchaniya',
  13: 'ne-ni', 14: 'slitno-defis-razdelno', 15: 'n-nn', 16: 'odnorodnye', 17: 'obosoblenie',
  18: 'vvodnye-obrashcheniya', 19: 'slozhnoe-predlozhenie', 20: 'slozhnoe-raznye-svyazi',
  21: 'punktuacionnyy-analiz', 22: 'sredstva-vyrazitelnosti', 23: 'soderzhanie-teksta',
  24: 'glavnaya-informaciya', 25: 'frazeologizmy-leksika', 26: 'sredstva-svyazi',
};

/** Тип задания по номеру (для проверки и решателя). */
export const ANSWER_TYPE = {
  1: 'word', 2: 'digits', 3: 'digits', 4: 'digits', 5: 'word', 6: 'word', 7: 'word',
  8: 'sequence', 9: 'digits', 10: 'digits', 11: 'digits', 12: 'digits', 13: 'digits',
  14: 'digits', 15: 'digits', 16: 'digits', 17: 'digits', 18: 'digits', 19: 'digits',
  20: 'digits', 21: 'digits', 22: 'sequence', 23: 'digits', 24: 'digits', 25: 'word', 26: 'digits',
};

/** Переклассификация задач, попавших не в свой номер (по формулировке). */
export function reclassify(task) {
  const i = String(task.instruction || '');
  // «Из предложений … выпишите синонимы/антонимы/фразеологизм/слово» — это задание 25.
  if (/Из предложени[^.]*выпишите/i.test(i) && /(синоним|антоним|фразеологизм|книжное слово|просторечное слово|разговорное слово|слово со значением|слово высокого стиля)/i.test(i)) {
    return { ...task, n: 25, _moved: '25' };
  }
  // «верные характеристики фрагмента текста» — задание 3.
  if (/даны верные характеристики фрагмента/i.test(i)) return { ...task, n: 3, _moved: '3' };
  // «Какие из высказываний соответствуют содержанию текста» — задание 23.
  if (/соответствуют содержанию текста/i.test(i)) return { ...task, n: 23, _moved: '23' };
  return task;
}

/** Ключ для поиска точных дублей. */
export function dupKey(t) {
  const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  return [t.n, norm(t.instruction), norm(t.body), JSON.stringify(t.matching || null), t.passage || ''].join('\u0001');
}

function extractTermPairs(instruction) {
  // (А)__________ («цитата» в предложении N) ... — собираем левый столбец
  const left = [];
  const re = /\(([А-Д])\)\s*_{2,}[^()]*(?:\([^()]*(?:«[^»]*»[^)]*)\))?/g;
  let m;
  while ((m = re.exec(instruction))) {
    const marker = m[1];
    const quote = (m[0].match(/«[^»]*»[^)]*\)?/g) || []).join(' ');
    left.push(`${marker}) ${quote}`.trim());
  }
  return left;
}

/** Уточняет инструкцию к рецензии, если в ней явно отмечены четыре пропуска. */
export function reviewInstruction(instruction, body) {
  const slots = new Set([...body.matchAll(/\(([АБВГД])\)\s*_{2,}/g)].map((match) => match[1]));
  if (slots.size !== 4 || ![...'АБВГ'].every((slot) => slots.has(slot))) return instruction;
  return instruction.replace('в порядке А, Б, В, Г, Д.', 'в порядке А, Б, В, Г.');
}

/** Превращает «Расстановку терминов» (22) в структуру matching. */
export function termPlacementToMatching(task) {
  if (task.n !== 22 || task.matching) return task;
  if (!/\([А-Д]\)\s*_{2,}/.test(task.instruction)) return task;
  const left = extractTermPairs(task.instruction);
  const right = rows(task.body).map((r) => `${r.n}) ${r.text}`);
  if (left.length < 4 || right.length < 4) return task;
  return {
    ...task,
    matching: { leftTitle: 'Фрагменты', rightTitle: 'Средства выразительности', left, right },
  };
}

/** Конвертирует word-задание с пронумерованными строками в digits («укажите номера»).
 *  ns-зависимая формулировка; mode фиксирует исходную семантику для решателя. */
export function wordRowsToDigits(task) {
  const rs = rows(task.body);
  if (rs.length < 2) return { task, converted: false };
  let instruction, mode;
  if (task.n === 4) {
    // «найдите одно слово с ошибкой» → «укажите номер варианта»
    instruction = 'Укажите вариант ответа, в котором НЕВЕРНО выделена буква, обозначающая ударный гласный звук. Запишите номер этого варианта.';
    mode = 'single-wrong';
  } else {
    instruction = 'Укажите варианты ответов, в которых выполнено указанное условие. Запишите номера ответов.';
    mode = 'select';
  }
  return { task: { ...task, instruction, answerType: 'digits', _mode: mode }, converted: true };
}

/**
 * Полная нормализация списка задач.
 * @param {Array} tasks
 * @param {Array} passages
 */
export function normalizeTasks(tasks, passages) {
  const notes = { moved: {}, duplicates: [], converted: {}, blocked: [], fffd: 0 };

  // 1. чистка разметки
  let list = tasks.map((t) => {
    const before = (t.body || '') + (t.instruction || '');
    const body = cleanMarkup(t.body);
    const instruction = cleanMarkup(t.instruction);
    if (before !== body + instruction) notes.fffd++;
    return { ...t, body, instruction };
  });

  // 2. переклассификация
  list = list.map((t) => {
    const r = reclassify(t);
    if (r._moved) notes.moved[`${t.n}->${r._moved}`] = (notes.moved[`${t.n}->${r._moved}`] || 0) + 1;
    return r;
  });

  // 3. дедуп (оставляем первый по seedKey)
  const seen = new Map();
  const deduped = [];
  for (const t of [...list].sort((a, b) => String(a.seedKey).localeCompare(String(b.seedKey)))) {
    const k = dupKey(t);
    if (seen.has(k)) { notes.duplicates.push([seen.get(k), t.seedKey]); continue; }
    seen.set(k, t.seedKey);
    deduped.push(t);
  }
  list = deduped;

  // 4. «Расстановка терминов» → matching
  list = list.map(termPlacementToMatching);

  // 5. формат ответа: word+строки → digits для 4/9/10/11/13/14
  const convertNs = new Set([4, 9, 10, 11, 13, 14]);
  list = list.map((t) => {
    if (!convertNs.has(t.n)) return t;
    if (t.answerType !== 'word') return t;
    const { task, converted } = wordRowsToDigits(t);
    if (converted) notes.converted[t.n] = (notes.converted[t.n] || 0) + 1;
    return task;
  });

  // 6. финальный answerType по номеру
  list = list.map((t) => ({ ...t, answerType: ANSWER_TYPE[t.n] || t.answerType || 'digits' }));

  // 6b. правила: первым идёт правило своего номера, чужие номера отбрасываем
  list = list.map((t) => {
    const key = RULE_FOR_N[t.n];
    const keep = (t.rules || []).filter((r) => RULE_N[r] === t.n && r !== key);
    return { ...t, rules: key ? [key, ...keep] : (t.rules || []) };
  });

  // 7. блокируем задание 1 без маркера пропуска в тексте
  const passageByKey = new Map(passages.map((p) => [p.seedKey, p]));
  list = list.map((t) => {
    if (t.n !== 1 || !t.passage) return t;
    const p = passageByKey.get(t.passage);
    const hasMarker = p && (/(\.\.)|(<…>)|(…)/u.test(p.body));
    if (!hasMarker) { notes.blocked.push(t.seedKey); return { ...t, _blocked: 'нет маркера пропуска в тексте' }; }
    return t;
  });

  // 8. сортировка по номерам, затем по seedKey
  list.sort((a, b) => a.n - b.n || String(a.seedKey).localeCompare(String(b.seedKey)));

  return { tasks: list, notes };
}
