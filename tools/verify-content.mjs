// Проверка целостности контента. Запуск: node tools/verify-content.mjs (npm run verify)
// Падает (exit 1) при любом нарушении; предупреждения — в stderr, не валят сборку.

import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { passages, tasks, variants } from '../server/seed/ruege-data.js';
import { theory } from '../server/seed/theory.js';
import { parseBody } from '../shared/dsl.js';
import rules from '../shared/subjects/russian-rules.js';
import { taskMeta } from '../shared/subjects/index.js';
import { lessons } from '../server/seed/lessons.js';
import { scoreAnswer } from '../shared/scoring.js';
import { dupKey } from './content/normalize.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

const ruleByKey = Object.fromEntries(rules.map((r) => [r.key, r]));
const AUTO = {
  2: 'rows', 9: 'rows', 10: 'rows', 11: 'rows', 13: 'rows', 14: 'rows', 16: 'rows', 23: 'rows', 24: 'rows',
  4: 'rows', 17: 'commas', 18: 'commas', 19: 'commas', 20: 'commas', 21: 'sentences', 26: 'sentences',
  15: 'nn', 8: 'links', 22: 'links',
};
const ROW_NS = new Set([2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 16, 23, 24, 25]);

// 1. Битые символы
for (const t of tasks) {
  if (/\uFFFD/u.test(t.body || '') || /\uFFFD/u.test(t.instruction || '')) err(`U+FFFD в задании ${t.seedKey}`);
}

// 2. Дубли
const seen = new Map();
for (const t of tasks) {
  const k = dupKey(t);
  if (seen.has(k)) err(`дубль задания: ${seen.get(k)} = ${t.seedKey}`);
  seen.set(k, t.seedKey);
}

// 3. seedKey уникальны, n в диапазоне
const sk = new Set();
for (const t of tasks) {
  if (sk.has(t.seedKey)) err(`повтор seedKey ${t.seedKey}`);
  sk.add(t.seedKey);
  if (!Number.isInteger(t.n) || t.n < 1 || t.n > 27) err(`некорректный n у ${t.seedKey}`);
}

// 4. Тело/текст, интерактивные элементы, консистентность ответа
const passagesByKey = new Map(passages.map((p) => [p.seedKey, p]));
for (const t of tasks) {
  const hasBody = !!(t.body || '').trim();
  const hasPassage = !!t.passage;
  const hasMatching = !!(t.matching && t.matching.left?.length);
  if (!hasBody && !hasPassage && !hasMatching) err(`нет ни тела, ни текста: ${t.seedKey} (n=${t.n})`);
  if (t.passage && !passagesByKey.has(t.passage)) err(`битая ссылка на текст: ${t.seedKey} -> ${t.passage}`);

  const meta = taskMeta('russian', t.n) || {};
  // answerType должен совпадать с метаданными
  if (meta.answer && t.answerType !== meta.answer) err(`answerType ${t.answerType} != meta ${meta.answer} у ${t.seedKey} (n=${t.n})`);

  // matching для 8/22
  if ((t.n === 8 || t.n === 22) && !(t.matching && t.matching.left?.length && t.matching.right?.length)) {
    err(`нет matching у ${t.seedKey} (n=${t.n})`);
  }

  const auto = AUTO[t.n];
  if (auto === 'rows' && ROW_NS.has(t.n)) {
    if (hasBody) {
      const r = parseBody(t.body, { n: t.n, auto });
      const nrows = r.lines.filter((l) => l.row != null).length;
      const gaps = Object.keys(r.gaps).length;
      if (nrows < 2 && gaps < 2) err(`нет строк/пропусков для выбора: ${t.seedKey} (n=${t.n})`);
    }
  }
  if (auto === 'commas' && hasBody) {
    const r = parseBody(t.body, { n: t.n, auto });
    if (Object.keys(r.slots).length < 1) err(`нет позиций (N) для запятых: ${t.seedKey} (n=${t.n})`);
  }
  if (auto === 'nn' && hasBody) {
    const r = parseBody(t.body, { n: t.n, auto });
    if (!Object.values(r.gaps).some((g) => g.kind === 'nn' && g.label)) err(`нет пропусков Н/НН: ${t.seedKey}`);
  }
  if (auto === 'sentences' && hasBody) {
    const r = parseBody(t.body, { n: t.n, auto });
    if (!r.lines.some((l) => l.items.some((i) => i.t === 'num'))) err(`нет номеров предложений: ${t.seedKey}`);
  }

  // Ответ: ok => непустой и парсится; draft/blocked => пустой
  if (t.answerStatus === 'ok' && t.n !== 1 && t.n !== 27) {
    if (!String(t.answer ?? '').trim()) err(`answerStatus=ok, но ответ пуст: ${t.seedKey}`);
  }
  if (t.answerStatus && t.answerStatus !== 'ok' && String(t.answer ?? '').trim()) {
    err(`answerStatus=${t.answerStatus}, но ответ непуст: ${t.seedKey}`);
  }
  // цифровой ответ: все цифры допустимы (для rows — номера строк/позиций)
  if (t.answerStatus === 'ok' && t.answerType === 'digits' && t.answer) {
    if (!/^\d+$/.test(t.answer)) err(`ответ не из цифр: ${t.seedKey} = ${t.answer}`);
  }
}

// 5. Правила существуют и принадлежат своему номеру
for (const t of tasks) {
  for (const rk of t.rules || []) {
    const r = ruleByKey[rk];
    if (!r) { err(`неизвестное правило ${rk} у ${t.seedKey}`); continue; }
    if (r.n !== t.n) err(`правило ${rk} (n=${r.n}) привязано к заданию n=${t.n} (${t.seedKey})`);
  }
}

// 6. Варианты
const taskSet = new Set(tasks.map((t) => t.seedKey));
for (const v of variants) {
  if (!v.tasks.length) err(`пустой вариант ${v.seedKey}`);
  for (const k of v.tasks) if (!taskSet.has(k)) err(`вариант ${v.seedKey} ссылается на отсутствующее задание ${k}`);
}

// 7. Теория: статьи 1–27 + kak-reshat, якоря правил
const theoryBySlug = new Map(theory.map((t) => [t.slug, t]));
for (let n = 1; n <= 27; n++) {
  const a = theoryBySlug.get(`zadanie-${n}`);
  if (!a) { err(`нет статьи zadanie-${n}`); continue; }
  if (!a.body || a.body.length < 100) err(`статья zadanie-${n} пустая`);
  if (!(a.n || []).includes(n)) err(`у статьи zadanie-${n} неверное n=${JSON.stringify(a.n)}`);
}
if (!theoryBySlug.has('kak-reshat')) err('нет статьи kak-reshat');
for (const r of rules) {
  const a = theoryBySlug.get(`zadanie-${r.n}`);
  if (!a) continue;
  if (!a.body.includes(`<a id="${r.anchor}"></a>`) && !a.body.includes(`<a id="${r.anchor}">`)) {
    // якорь не критичен, но фиксируем как предупреждение
    warn(`нет якоря ${r.anchor} в zadanie-${r.n} (правило ${r.key})`);
  }
}

// 7b. Теория: в статьях не должно быть рекламы и промо.
// Проверяем то, что реально встречалось в присланном файле, — иначе реклама
// вернётся при следующем импорте и её никто не заметит.
const AD_IN_THEORY = [
  [/защитник\.рф|тыловые-подразделения\.рф/i, 'реклама военного найма (домен рекламодателя)'],
  [/Соцреклама|Получить консультацию|Узнать больше/i, 'блок рекламы'],
  [/\d[\d\s]{2,}\s*(руб\.?|₽)|\d[,.]?\d*\s*(млн|млрд)\s+р/i, 'сумма из рекламного объявления'],
  [/банкротств/i, 'юридическая приписка рекламодателя'],
  [/rustutors\.ru|books\.rustutors|РУСТЬЮТОРС/i, 'ссылки на платный сайт'],
  [/наше пособие|в наших пособиях|📄|📕/i, 'промо собственных пособий'],
  [/yandex\.ru|Яндекс Браузер/i, 'сторонняя реклама'],
  [/Хотите отработать|до автоматизма|Идеально для самостоятельной/i, 'продающий блок'],
  [/ознакомительный фрагмент|купить пособие|books\./i, 'призыв купить пособие'],
  [/нашем сообществе|подписывайтесь|vk\.com|ВКонтакте|t\.me\//i, 'приглашение в соцсети'],
];
for (const a of theory) {
  for (const [rx, name] of AD_IN_THEORY) {
    const m = a.body.match(rx);
    if (m) err(`в статье ${a.slug} осталась ${name}: «${m[0]}»`);
  }
  // осиротевшие маркеры после вырезания рекламы
  if (/^\s*!{2,}\s*$/m.test(a.body)) err(`в статье ${a.slug} осиротевший маркер «!!!»`);
}

// Рабочий банк используется каталогом, архивные записи нужны старым попыткам.
const current = JSON.parse(readFileSync(resolve(root, 'server/seed/src/new-bank.json'), 'utf8'));
const currentTasks = new Map(current.tasks.map((t) => [t.seedKey, t]));
const currentTexts = new Set(current.passages.map((passage) => passage.seedKey));
if (currentTasks.size !== current.tasks.length) err('В новом банке есть повторяющиеся ключи заданий');
if (new Set(current.variants.map((v) => v.seedKey)).size !== current.variants.length) err('В новом банке есть повторяющиеся ключи вариантов');

for (const t of current.tasks) {
  if (!t.instruction || !(t.body || t.passage || t.matching)) err(`В новом задании нет условия или материала: ${t.seedKey}`);
  if (t.passage && !currentTexts.has(t.passage)) err(`В новом задании потерян текст: ${t.seedKey}`);
  if ([17, 18, 19, 20].includes(t.n) && !Object.keys(parseBody(t.body, { n: t.n, auto: 'commas' }).slots).length) {
    err(`В новом задании на запятые нет пронумерованных позиций: ${t.seedKey}`);
  }
  if (t.answerStatus === 'ok' && t.answerType !== 'essay') {
    const meta = taskMeta('russian', t.n);
    if (!scoreAnswer({ ...meta, ...t }, t.answer).correct) err(`Некорректный ключ нового задания: ${t.seedKey}`);
  }
}
for (const v of current.variants) {
  const selected = v.tasks.map((key) => currentTasks.get(key));
  if (selected.some((t) => !t) || new Set(v.tasks).size !== v.tasks.length) err(`Состав нового варианта требует проверки: ${v.seedKey}`);
  if (v.kind !== 'exam') continue;
  if (selected.length !== 27 || selected.some((t, i) => t?.n !== i + 1 || !t.examEligible)) err(`Пробник должен содержать 27 заданий по порядку: ${v.seedKey}`);
  for (const [from, to] of [[0, 3], [22, 27]]) {
    if (new Set(selected.slice(from, to).map((t) => t?.passage)).size !== 1 || !selected[from]?.passage) err(`Пробник не сохраняет общий текст: ${v.seedKey}`);
  }
}
// parser-bank.json — задания из parser-bank (tools/bank-to-catalog.mjs),
// предметы не только russian: проверяем только структуру и ссылки.
const parserPath = resolve(root, 'server/seed/src/parser-bank.json');
if (existsSync(parserPath)) {
  const parser = JSON.parse(readFileSync(parserPath, 'utf8'));
  const pTasks = new Map((parser.tasks || []).map((t) => [t.seedKey, t]));
  const pTexts = new Set((parser.passages || []).map((p) => p.seedKey));
  if (pTasks.size !== (parser.tasks || []).length) err('В parser-bank есть повторяющиеся ключи заданий');
  for (const t of parser.tasks || []) {
    if (!t.seedKey || !t.subject || !Number.isInteger(t.n) || typeof t.body !== 'string')
      err(`parser-bank: нет обязательных полей: ${t.seedKey || JSON.stringify(t).slice(0, 80)}`);
    if (t.passage && !pTexts.has(t.passage)) err(`parser-bank: потерян текст у ${t.seedKey}`);
  }
  console.log(`parser-bank: ${(parser.tasks || []).length} заданий, ${(parser.passages || []).length} текстов`);
}

for (let n = 1; n <= 27; n++) {
  if (!current.tasks.some((t) => t.n === n)) err(`В новом банке нет задания ${n}`);
  const lesson = lessons[n];
  if (!lesson || !lesson[0] || new Set(lesson[1]).size !== 4 || lesson.length < 4) err(`Не хватает теории или упражнений к номеру ${n}`);
  else for (const [context, question, answer, first, second, why] of lesson.slice(2)) {
    if (!context || !question || !answer || !first || !why || new Set([answer, first, second]).size !== 3) err(`Проверьте варианты короткого упражнения к номеру ${n}`);
  }
}
console.log(`Новый каталог: ${current.tasks.length} заданий, ${current.variants.length} вариантов, ${Object.keys(lessons).length} конспектов`);

// 8. Отчёт по статусам
const byStatus = {};
for (const t of tasks) byStatus[t.answerStatus || '?'] = (byStatus[t.answerStatus || '?'] || 0) + 1;

console.log(`Задания: ${tasks.length}, тексты: ${passages.length}, варианты: ${variants.length}, статьи: ${theory.length}`);
console.log('Статусы ответов:', JSON.stringify(byStatus));
if (warns.length) { console.log(`\nПредупреждения (${warns.length}):`); for (const w of warns.slice(0, 40)) console.log('  ⚠', w); if (warns.length > 40) console.log(`  … ещё ${warns.length - 40}`); }
if (errors.length) {
  console.error(`\nОШИБКИ (${errors.length}):`);
  for (const e of errors.slice(0, 80)) console.error('  ✖', e);
  if (errors.length > 80) console.error(`  … ещё ${errors.length - 80}`);
  process.exit(1);
}
console.log('\n✔ Проверка контента пройдена.');
