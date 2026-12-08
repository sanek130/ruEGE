import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { russian } from '../shared/subjects/russian.js';
import { cleanMarkup, reviewInstruction, termPlacementToMatching } from './content/normalize.mjs';
import { tasks as previousTasks } from '../server/seed/ruege-data.js';

const input = process.argv[2];
if (!input) throw new Error('Укажите путь к ruege.json');
const rows = JSON.parse(readFileSync(input, 'utf8'));
const previous = new Map(previousTasks.map((task) => [task.sourceId, task]));
const hash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 16);
const tidy = (s) => cleanMarkup(s).replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim();
const flat = (s) => tidy(s).replace(/\s+/g, ' ');
const comparable = (s) => flat(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я0-9]/g, '');
const passages = new Map();
const tasks = [];
const seen = new Set();

function matchingFrom(text, n) {
  const clean = text.split(/\n(?:Запишите|Ответ:)/i)[0];
  const markers = [...clean.matchAll(/(?:^|\n)([АБВГДAБBГД]|[1-9])\)\s*/g)];
  const left = [], right = [];
  for (const [i, mark] of markers.entries()) {
    const { index } = mark;
    const value = flat(clean.slice(index + mark[0].length, markers[i + 1]?.index ?? clean.length));
    if (/\d/.test(mark[1])) right.push(`${mark[1]}) ${value}`);
    else left.push(`${'АБВГД'[left.length] || mark[1]}) ${value}`);
  }
  if (left.length !== 5 || right.length < 5) return;
  return { leftTitle: n === 8 ? 'Виды ошибок' : 'Фрагменты', rightTitle: n === 8 ? 'Предложения' : 'Средства выразительности', left, right };
}

for (const row of rows) {
  const original = tidy(row.task_text);
  const old = previous.get(row.fipi_id);
  const source = 'Приложенный банк заданий';
  const n = /сочинение/i.test(original.slice(0, 130)) && row.topic === 'Сочинение-рассуждение' ? 27
    : row.task_number === 24 && row.topic === 'Стили речи' ? 3
    : [17, 18, 19, 20].includes(row.task_number) && /предложени[а-яё]*[^.\n]*одн[ау] запят/i.test(original) && row.options?.length ? 16
    : Number(row.task_number);
  const meta = russian.tasks[n - 1];
  if (!meta || !original || seen.has(row.fipi_id)) continue;
  seen.add(row.fipi_id);
  let [instruction, ...lines] = original.split('\n').filter(Boolean);
  if (n === 27) {
    instruction = original;
    lines = [];
  }
  const supplied = (row.options || []).filter((entry) => entry.text && Number.isInteger(entry.num))
    .map((entry) => `${entry.num}) ${flat(entry.text)}`);
  let body = supplied.length ? supplied.join('\n') : lines.join('\n');
  if (!body && ![1, 2, 3, 23, 24, 25, 26, 27].includes(n)) {
    const expLines = tidy(row.explanation).split('\n');
    const exact = expLines.findIndex((line) => comparable(line) === comparable(instruction));
    if (exact >= 0) body = expLines.slice(exact + 1).join('\n');
    if (!body && [15, 17, 18, 19, 20, 21].includes(n)) {
      const firstText = expLines.findIndex((line) => /\(\d+\)/.test(line));
      if (firstText >= 2) {
        instruction = expLines.slice(1, firstText).join(' ');
        body = expLines.slice(firstText).join('\n');
      }
    }
    if (!body && [4, 5, 6, 7].includes(n)) {
      const firstText = expLines.findIndex((line, i) => i >= 2 && !/^(?:к выделенному|слова\.|запишите)/i.test(line));
      if (firstText >= 2) body = expLines.slice(firstText).join('\n');
    }
    if (!body && n === 22) {
      body = expLines.slice(1).join('\n').split(/\n(?:Ответ:|Запишите в таблицу)/i)[0];
      if (!instruction.startsWith('Установите')) instruction = 'Заполните пропуски в рецензии. Запишите номера средств выразительности в порядке А, Б, В, Г, Д.';
    }
  }
  if (n === 1 && !body) {
    const exp = tidy(row.explanation).split('\n');
    const clearOptions = exp.slice(-5);
    if (/из привед[её]нных ниже/i.test(instruction) && clearOptions.length === 5 && clearOptions.every((line) => line.length < 55)) body = clearOptions.join('\n');
  }
  if (n === 22) instruction = reviewInstruction(instruction, body);
  let matching = [8, 22].includes(n) ? matchingFrom(tidy(row.explanation), n) || matchingFrom(body, n) : undefined;
  if (n === 22 && !matching) matching = termPlacementToMatching({ n, instruction, body }).matching;
  if (matching) body = '';

  let answer = flat(row.answer);
  let answerType = n !== 27 && /[а-яa-z]/i.test(answer) ? 'word' : meta.answer;
  if (n === 4 && answerType === 'word' && answer) {
    const choices = body.split('\n').map((line) => line.replace(/^\d+\)\s*/, '')).filter(Boolean);
    const matches = choices.map((line, i) => comparable(line) === comparable(answer) ? i + 1 : 0).filter(Boolean);
    if (choices.length >= 2 && matches.length === 1) {
      body = choices.map((line, i) => `${i + 1}) ${line}`).join('\n');
      instruction = 'Укажите номер слова, в котором неверно выделен ударный гласный.';
      answer = String(matches[0]);
      answerType = 'digits';
    }
  }
  if (!answer && /(?:выпишите|запишите) (?:это |эти |выбранное )?(?:слово|слова)/i.test(instruction)) answerType = 'word';
  if ([13, 14].includes(n)) body = body.replace(/\(([А-ЯЁ]{1,6})\) +(?=[А-ЯЁ])/g, '($1)');
  if ([21, 26].includes(n)) body = body.replace(/\((\d{1,2})\) +(?=[А-ЯЁ«—–-])/g, '($1)');
  const text = tidy(row.common_text).replace(/^Прочитайте текст и выполните задания[^\n]*\n/i, '');
  const needsText = [1, 2, 3, 23, 24, 25, 26, 27].includes(n);
  const passage = text ? 'p-bank-' + hash(flat(text)) : undefined;
  if (passage && !passages.has(passage)) passages.set(passage, { seedKey: passage, title: flat(row.article_title) || 'Исходный текст', body: text, source });
  if ((needsText && !passage) || (!body && !matching && !needsText)) continue;

  // Старый разбор используем только при совпадении номера, формата и ключа.
  let explanation = '';
  const normKey = (key) => answerType === 'digits' && ![21, 26].includes(n)
    ? comparable(key).split('').sort().join('') : comparable(key);
  if (old?.n === n && old.answerType === answerType && old.answerStatus === 'ok' && answer &&
    old.answer.split('|').some((key) => normKey(key) === normKey(answer))) explanation = old.explanation;
  if (answerType === 'digits' && ![21, 26].includes(n)) answer = answer.replace(/[, ]/g, '');
  if (n === 21 && /^\d+$/.test(answer)) answer = [...answer].join(',');
  if (n === 26 && /^\d{3,}$/.test(answer)) {
    const range = instruction.match(/(\d{1,2})\s*[–—-]\s*(\d{1,2})/);
    const allowed = new Set([...text.matchAll(/\((\d{1,2})\)/g)].map((hit) => hit[1])
      .filter((label) => !range || (Number(label) >= Number(range[1]) && Number(label) <= Number(range[2]))));
    const splits = (digits) => !digits ? [[]] : [1, 2].filter((len) => len <= digits.length && allowed.has(digits.slice(0, len)))
      .flatMap((len) => splits(digits.slice(len)).map((tail) => [digits.slice(0, len), ...tail]));
    const candidates = splits(answer).filter((items) => items.every((value, i) => !i || Number(value) > Number(items[i - 1])));
    answer = candidates.length === 1 ? candidates[0].join(',') : '';
  }
  if ([8, 22].includes(n) && !matching && !/^[1-9]{5}$/.test(answer)) answer = '';
  const type = old?.n === n && meta.types.some(([k]) => k === old.type) ? old.type
    : n === 6 && /исключив|лишнее/i.test(instruction) ? 'pleonazm'
    : n === 21 ? (/двоеточ/i.test(instruction) ? 'dvoetoch' : /тире/i.test(instruction) ? 'tire' : 'zapyatye')
    : meta.types.find(([key]) => key === 'mix')?.[0] || meta.types[0][0];
  const modernEssay = /^.*проблеме[^\n]*[«„]/i.test(instruction);
  tasks.push({
    seedKey: 't-bank-' + row.fipi_id, sourceId: row.fipi_id, n, type, topic: flat(row.topic) || meta.title,
    difficulty: { 'Базовая': 1, 'Повышенная': 2, 'Высокая': 3 }[row.difficulty] || 2,
    instruction, body, passage, matching, answer: n === 27 ? '' : answer, answerType,
    answerStatus: answer || n === 27 ? 'ok' : 'pending',
    examEligible: n === 27 ? modernEssay : answerType === meta.answer && Boolean(answer) && (![8, 22].includes(n) || Boolean(matching)),
    explanation, rules: meta.rules, source,
  });
}

const variants = [];
const groups = new Map();
for (const t of tasks) {
  if (!t.passage || !t.examEligible) continue;
  const group = groups.get(t.passage) || new Map();
  if (!group.has(t.n)) group.set(t.n, t);
  groups.set(t.passage, group);
}
const groupFor = (ns) => [...groups.values()].filter((group) => ns.every((n) => group.has(n)));
const intro = groupFor([1, 2, 3]);
const ending = groupFor([23, 24, 25, 26, 27]);
const rolling = Array.from({ length: 19 }, (_, i) => tasks.filter((t) => t.n === i + 4 && t.examEligible));
if (intro.length && ending.length && rolling.every((list) => list.length)) {
  for (let i = 0; i < Math.min(12, Math.max(intro.length, ending.length)); i++) {
    const start = [1, 2, 3].map((n) => intro[i % intro.length].get(n));
    const end = [23, 24, 25, 26, 27].map((n) => ending[i % ending.length].get(n));
    const middle = rolling.map((pool, j) => pool[(i * 13 + j * 7) % pool.length]);
    variants.push({
      seedKey: 'v-bank-exam-' + (i + 1), title: 'Пробный вариант ' + (i + 1), kind: 'exam',
      description: 'Полный вариант по русскому языку. Задания 1–3 и 23–27 объединены общими текстами.',
      tasks: [...start, ...middle, ...end].map((t) => t.seedKey),
      settings: { timeLimit: 210, allowHints: false, allowRules: false, showTable: false },
    });
  }
}
for (const group of russian.tasks) {
  const pool = tasks.filter((t) => t.n === group.n && t.answerStatus === 'ok');
  for (let offset = 0; offset < Math.min(pool.length, 20); offset += 10) {
    variants.push({
      seedKey: 'v-bank-' + group.n + '-' + offset, title: `№ ${group.n}. ${group.title} · часть ${offset / 10 + 1}`,
      kind: 'training', n: group.n, tasks: pool.slice(offset, offset + 10).map((t) => t.seedKey),
      settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: false },
    });
  }
}
const output = { passages: [...passages.values()], tasks, variants };
writeFileSync(new URL('../server/seed/src/new-bank.json', import.meta.url), JSON.stringify(output, null, 2) + '\n');
console.log({ tasks: tasks.length, withKey: tasks.filter((t) => t.answer).length, essays: tasks.filter((t) => t.n === 27).length, variants: variants.length, exams: variants.filter((v) => v.kind === 'exam').length, matchingIntro: intro.length, matchingEnding: ending.length });
