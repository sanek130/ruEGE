// Конвертер parser-bank → server/seed/src/parser-bank.json (формат new-bank).
// Каталог (server/lib/catalog.js) читает JSON напрямую — сборка не нужна.
//
// Источники:
//   parser-bank/reshai/{russian,informatics}.jsonl      → subject russian/informatics
//   parser-bank/ege-fipi-enriched/math-profil-*.jsonl   → subject math-profil (kim_n)
//   parser-bank/ege-fipi-informatics.jsonl пропускается: нет kim_n (номера КИМ неизвестны).
//
// Дедупликация: sourceId (reshai fipi_id / ege-fipi id) сверяется с new-bank.json
// и внутри выборки; записи без id — по хэшу нормализованного текста.
//
// Запуск: node tools/bank-to-catalog.mjs

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { subjects, plannedSubjects } from '../shared/subjects/index.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BANK = resolve(root, 'parser-bank');
const OUT = resolve(root, 'server/seed/src/parser-bank.json');
const NEW_BANK = resolve(root, 'server/seed/src/new-bank.json');

const hash = (s, len = 12) => createHash('sha256').update(s).digest('hex').slice(0, len);
const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim();

const registry = {};
for (const s of [...Object.values(subjects), ...Object.values(plannedSubjects)]) registry[s.slug] = s;
const regTask = (subject, n) => registry[subject]?.tasks?.find((t) => t.n === Number(n)) || null;

const DIFF = { 'Базовая': 1, 'Повышенная': 2, 'Высокая': 3, 'Очень высокая': 3 };

function guessAnswerType(subject, n, answer, recType) {
  const reg = regTask(subject, n)?.answer;
  if (reg) return reg;
  if (recType === 'Развернутый ответ' || n === 27) return 'essay';
  const a = String(answer ?? '').trim();
  if (/^[\d\s.,+\-−–/]+$/.test(a) && a !== '') return /^-?\d+$/.test(a.replace(/[\s.,]/g, '')) ? 'integer' : 'digits';
  if (/^[А-Яа-яЁёA-Za-z\s.,;:!?()«»"'\-]+$/.test(a) && a.length <= 12) return 'word';
  return 'text';
}

function regType(subject, n) {
  const t = regTask(subject, n);
  if (!t) return `n${n}`;
  if (t.slug) return t.slug;
  return t.types?.[0]?.[0] || `n${n}`;
}

const seenSourceIds = new Set();
const seenBodyHash = new Set();
if (existsSync(NEW_BANK)) {
  const nb = JSON.parse(readFileSync(NEW_BANK, 'utf8'));
  for (const t of nb.tasks || []) {
    if (t.sourceId) seenSourceIds.add(String(t.sourceId));
    if (t.body) seenBodyHash.add(`${t.subject || 'russian'}:${hash(norm(t.body))}`);
  }
  console.log(`new-bank: ${seenSourceIds.size} sourceId, ${seenBodyHash.size} тел для дедупликации`);
}

const passageText = new Map(); // hash -> {subject, commonText, titleHint}
const tasks = [];
const skipped = { dupSource: 0, dupBody: 0, badN: 0, noIdDup: 0 };

function passageKeyFor(subject, commonText, titleHint) {
  const key = hash(commonText, 16);
  if (!passageText.has(key)) passageText.set(key, { subject, commonText, titleHint });
  return `p-parser-${key}`;
}

function emit({ subject, n, sourceId, topic, title, body, instruction, answer, answerType, answerStatus,
                explanation, rules, difficulty, source, passage, year }) {
  if (!Number.isInteger(n) || n < 1) { skipped.badN++; return; }
  const sid = sourceId ? String(sourceId) : null;
  const bodyKey = `${subject}:${hash(norm(body))}`;
  if ((sid && seenSourceIds.has(sid)) || seenBodyHash.has(bodyKey)) { skipped.dupBody++; return; }
  if (sid) seenSourceIds.add(sid);
  seenBodyHash.add(bodyKey);
  const seedKey = `t-parser-${sid || hash(`${subject}:${n}:${body}`, 12)}`;
  const t = {
    seedKey,
    sourceId: sid || undefined,
    subject,
    n,
    type: regType(subject, n),
    topic: topic || title || regTask(subject, n)?.title || `Задание ${n}`,
    difficulty: DIFF[difficulty] || difficulty || 2,
    instruction: instruction || '',
    body: body || '',
  };
  if (passage) t.passage = passage;
  t.answer = answer ?? '';
  t.answerType = answerType || guessAnswerType(subject, n, t.answer);
  t.answerStatus = answerStatus
    || (t.answerType === 'essay' ? 'ok' : (String(t.answer).trim() ? 'ok' : 'pending'));
  if (explanation) t.explanation = explanation;
  const rr = regTask(subject, n)?.rules;
  if (rr?.length) t.rules = rr;
  t.source = source;
  t.examEligible = false;
  tasks.push(t);
}

function* readJsonl(path) {
  const text = readFileSync(path, 'utf8');
  for (const line of text.split('\n')) {
    const s = line.trim();
    if (!s) continue;
    try { yield JSON.parse(s); } catch { /* битая строка — пропуск */ }
  }
}

const JUNK = ['Следующее задание', '← Предыдущее', 'Написать сообщение в Telegram',
  'От сложной темы — к понятному решению', 'Все задания раздела', 'Реклама'];
function cleanSolution(s) {
  if (!s) return '';
  let cut = s.length;
  for (const mk of JUNK) { const i = s.indexOf(mk); if (i !== -1) cut = Math.min(cut, i); }
  return s.slice(0, cut).replace(/\n*Ответ:\s*.*$/s, '').trim();
}

// ── reshai ──────────────────────────────────────────────────────────────────
for (const subject of ['russian', 'informatics']) {
  const file = resolve(BANK, 'reshai', `${subject}.jsonl`);
  if (!existsSync(file)) continue;
  let added = 0;
  for (const r of readJsonl(file)) {
    const n = Number(r.n);
    if (!Number.isInteger(n)) { skipped.badN++; continue; }
    let body = String(r.task_text || '');
    const opts = Array.isArray(r.options) ? r.options : [];
    if (opts.length) {
      const lines = opts.map((o) => `${o.num}) ${o.text}`).join('\n');
      if (!body.includes(lines.slice(0, 40))) body = `${body}\n${lines}`.trim();
    }
    const passage = r.common_text
      ? passageKeyFor(subject, String(r.common_text), r.article_title || r.topic)
      : undefined;
    emit({
      subject, n,
      sourceId: r.fipi_id || r.reshai_slug,
      topic: r.topic, title: r.article_title,
      body, answer: r.answer == null ? '' : String(r.answer),
      answerType: guessAnswerType(subject, n, r.answer),
      explanation: r.explanation ? String(r.explanation) : '',
      difficulty: r.difficulty, passage,
      source: `reshai ${r.reshai_slug || subject}`,
    });
    added++;
  }
  console.log(`reshai ${subject}: обработано ${added}`);
}

// ── ege-fipi-informatics ────────────────────────────────────────────────────
// В jsonl нет kim_n — номер КИМ выводится из topic по карте ниже
// (реестр — КЕГЭ-структура shared/subjects/informatics-tasks.js).
// Вложения: parser-bank/attachments/informatics/<id>/ → public/bank/informatics/<id>/,
// картинки вставляются в body markdown'ом (рендерится через marked+DOMPurify).
const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp']);
const ATTACH_PUBLIC = resolve(root, 'public/bank/informatics');

const INF_TOPIC_TO_N = {
  'Графы, таблицы и маршруты': 1, 'Подсчёт путей в графе': 1,
  'Таблицы истинности': 2, 'Логические выражения и уравнения': 15,
  'Однозначное кодирование и условие Фано': 4,
  'Системы счисления и арифметика': 14, 'Преобразование записи числа': 14,
  'Электронные таблицы и формулы': 9, 'Поиск и отбор данных в таблицах': 9,
  'Поиск в текстовом документе': 10, 'Поисковые запросы и множества': 10,
  'Объём информации, пароли и кодировки': 11, 'Изображения, звук и передача файлов': 7,
  'Редактор и машина Тьюринга': 12, 'IP-адреса, маски и адреса файлов': 13,
  'Рекурсия и рекуррентные зависимости': 16,
  'Черепаха, Чертёжник и Робот': 6, 'Оптимальный маршрут по клетчатому полю': 18,
  'Игры и выигрышные стратегии': 19,
  'Параллельные вычисления': 22,
  'Подсчёт программ исполнителя': 23, 'Составление команд исполнителя': 23,
  'Подсчёт слов и последовательностей': 8,
  'Обработка текстового файла': 17, 'Анализ алгоритмов с массивами': 17,
  'Выполнение и анализ программы': 24, 'Самостоятельное написание алгоритма': 26,
  'Сортировка, отбор и моделирование': 25, 'Делители, маски и отбор чисел': 25,
  'Пары и тройки в числовых данных': 25,
  'Эффективная обработка данных и кластеры': 27,
  'Поиск ошибок в программе': 26, 'Файлы и каталоги': 17,
};

{
  const file = resolve(BANK, 'ege-fipi-informatics.jsonl');
  const attachRoot = resolve(BANK, 'attachments/informatics');
  let added = 0, withImg = 0, unmapped = 0;
  if (existsSync(file)) {
    // дедуп по id: p1/p2-файлов нет, но id может повторяться — берём запись с ответом+решением
    const best = new Map();
    for (const r of readJsonl(file)) {
      const prev = best.get(r.id);
      const score = (x) => (x.answer ? 1 : 0) + (x.solution_text ? 2 : 0);
      if (!prev || score(r) > score(prev)) best.set(r.id, r);
    }
    for (const r of best.values()) {
      const n = INF_TOPIC_TO_N[r.topic];
      if (!n) { unmapped++; continue; }
      const lines = String(r.condition_text || '').split('\n');
      const CMD = /^(впишите|дайте|запишите|укажите|найдите|решите|вычислите|определите|напишите|ответьте)/i;
      let instruction = '', condBody = String(r.condition_text || '');
      if (lines.length > 1 && CMD.test(lines[0].trim())) {
        instruction = lines[0].trim();
        condBody = lines.slice(1).join('\n').trim();
      }
      let body = condBody;
      // вложения attachments/<id>/ → public/bank/informatics/<id>/:
      // картинки — markdown-инлайн; мелкие файлы (<200 КБ) — ссылками; тяжёлые архивы пропускаем
      const srcDir = resolve(attachRoot, String(r.id));
      if (existsSync(srcDir)) {
        const imgs = [], links = [];
        for (const fn of readdirSync(srcDir).sort()) {
          const ext = fn.slice(fn.lastIndexOf('.')).toLowerCase();
          let bytes;
          try { bytes = readFileSync(resolve(srcDir, fn)); } catch { continue; }
          const isImg = IMG_EXT.has(ext);
          if (!isImg && bytes.length > 200 * 1024) continue; // тяжёлые архивы/дампы не тащим
          const dstDir = resolve(ATTACH_PUBLIC, String(r.id));
          mkdirSync(dstDir, { recursive: true });
          const dst = resolve(dstDir, fn);
          if (!existsSync(dst)) writeFileSync(dst, bytes);
          const url = `/bank/informatics/${r.id}/${encodeURIComponent(fn)}`;
          if (isImg) imgs.push(`![${fn}](${url})`);
          else links.push(`[${fn}](${url})`);
        }
        const extra = [...imgs, ...links].join('\n\n');
        if (extra) { body = `${body}\n\n${extra}`; withImg += imgs.length ? 1 : 0; }
      }
      emit({
        subject: 'informatics', n,
        sourceId: r.id, topic: r.topic,
        body, instruction,
        answer: r.answer == null ? '' : String(r.answer),
        answerType: guessAnswerType('informatics', n, r.answer),
        explanation: cleanSolution(r.solution_text),
        difficulty: n <= 9 ? 'Базовая' : 'Повышенная',
        source: `ege-fipi ${r.id}`,
      });
      added++;
    }
  }
  console.log(`ege-fipi informatics: добавлено ${added} (с картинками: ${withImg}, без карты topic→n: ${unmapped})`);
}

// ── ege-fipi-enriched math-profil ───────────────────────────────────────────
{
  const seenIds = new Map(); // id -> лучший record (p2 предпочтительнее при равенстве)
  for (const fn of ['math-profil-math-p1.jsonl', 'math-profil-math-p2.jsonl']) {
    const file = resolve(BANK, 'ege-fipi-enriched', fn);
    if (!existsSync(file)) continue;
    for (const r of readJsonl(file)) {
      const n = Number(r.kim_n);
      if (!Number.isInteger(n)) { skipped.badN++; continue; }
      const prev = seenIds.get(r.id);
      const score = (x) => (x.answer ? 1 : 0) + (x.solution_text ? 2 : 0) + (fn.includes('p2') ? 1 : 0);
      if (!prev || score(r) >= score(prev)) seenIds.set(r.id, { ...r, _p2: fn.includes('p2') });
    }
  }
  let added = 0;
  for (const r of seenIds.values()) {
    const n = Number(r.kim_n);
    // instruction: первая строка, если это известная команда
    const lines = String(r.condition_text || '').split('\n');
    const CMD = /^(впишите|дайте|запишите|укажите|найдите|решите|вычислите|определите|напишите|ответьте)/i;
    let instruction = '', body = String(r.condition_text || '');
    if (lines.length > 1 && CMD.test(lines[0].trim())) {
      instruction = lines[0].trim();
      body = lines.slice(1).join('\n').trim();
    }
    emit({
      subject: 'math-profil', n,
      sourceId: r.id, topic: r.topic,
      body, instruction,
      answer: r.answer == null ? '' : String(r.answer),
      answerType: guessAnswerType('math-profil', n, r.answer, r.answer_type),
      explanation: cleanSolution(r.solution_text),
      difficulty: n <= 12 ? 'Базовая' : 'Повышенная',
      source: `ege-fipi ${r.id}`,
    });
    added++;
  }
  console.log(`ege-fipi math-profil: обработано ${added} (уникальных id)`);
}

// passages только для реально добавленных заданий
const usedPassages = new Set(tasks.map((t) => t.passage).filter(Boolean));
const passageList = [...usedPassages].map((seedKey) => {
  const key = seedKey.replace('p-parser-', '');
  const p = passageText.get(key);
  return { seedKey, title: p?.titleHint || 'Текст для заданий', body: p?.commonText || '', source: 'parser-bank', subject: p?.subject };
});

const doc = {
  _comment: 'Сгенерировано tools/bank-to-catalog.mjs из parser-bank — задания драфтовые, не проверены вручную (examEligible=false).',
  passages: passageList,
  tasks,
  variants: [],
};
writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n');
console.log(`Записано: ${OUT}`);
console.log(`  passages: ${doc.passages.length}, tasks: ${tasks.length}`);
console.log(`  пропущено: ${JSON.stringify(skipped)}`);
const bySubj = {};
for (const t of tasks) bySubj[t.subject] = (bySubj[t.subject] || 0) + 1;
console.log('  по предметам:', JSON.stringify(bySubj));
