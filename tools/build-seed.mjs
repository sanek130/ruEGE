// Сборка контента ruEGE из server/seed/src/*.
// Пишет: server/seed/ruege-data.js (тексты+задания+варианты), server/seed/theory.js,
// server/seed/dictionaries.js и отчёт server/seed/src/solved.json.
//
// Запуск: node tools/build-seed.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { normalizeTasks } from './content/normalize.mjs';
import { buildTheory } from './content/build-theory.mjs';
import { solveTask, buildStressDict } from './content/solve.mjs';
import { snippet } from './content/text.mjs';
import rules from '../shared/subjects/russian-rules.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const SRC = resolve(root, 'server/seed/src');

const tasksJson = JSON.parse(readFileSync(resolve(SRC, 'tasks.json'), 'utf8'));
const theoryTxt = readFileSync(resolve(SRC, 'theory.txt'), 'utf8');

// ---------- 1. Задания ----------
const { tasks, notes } = normalizeTasks(tasksJson.tasks, tasksJson.passages);

// ---------- 2. Ответы ----------
const dicts = { stress: buildStressDict(theoryTxt) };
const overrides = existsSync(resolve(SRC, 'solved-answers.json'))
  ? JSON.parse(readFileSync(resolve(SRC, 'solved-answers.json'), 'utf8'))
  : {};
const solved = {};
for (const t of tasks) {
  let r = solveTask(t, dicts);
  const ov = overrides[t.seedKey];
  if (ov && ov.answer && (!r.answer || r.answerStatus !== 'ok')) {
    r = { answer: String(ov.answer), answerStatus: ov.status || 'ok', explanation: ov.explanation || r.explanation, confidence: ov.confidence || 'medium' };
  }
  solved[t.seedKey] = r;
  t.answer = r.answer || '';
  t.explanation = r.explanation || '';
  t.answerStatus = r.answerStatus;
}

// ---------- 3. Тексты ----------
const passages = tasksJson.passages.map((p) => ({
  seedKey: p.seedKey,
  title: snippet(p.body) || p.title || 'Текст',
  body: p.body,
  source: 'ruEGE',
}));
const passageKeys = new Set(passages.map((p) => p.seedKey));

// ---------- 4. Задания для экспорта ----------
const exportTasks = tasks.map((t) => ({
  seedKey: t.seedKey,
  sourceId: t.sourceId || null,
  n: t.n,
  type: t.type || '',
  difficulty: t.difficulty || 1,
  instruction: t.instruction || '',
  body: t.body || '',
  passage: t.passage && passageKeys.has(t.passage) ? t.passage : undefined,
  matching: t.matching && t.matching.left?.length ? t.matching : undefined,
  answer: t.answer || '',
  answerType: t.answerType || 'digits',
  answerStatus: t.answerStatus || 'ok',
  hints: t.hints || [],
  explanation: t.explanation || '',
  rules: t.rules || [],
  source: 'ruEGE',
}));
const taskBySeed = new Map(exportTasks.map((t) => [t.seedKey, t]));

// ---------- 5. Варианты ----------
const variants = [];
const byPassage = new Map();
for (const t of exportTasks) if (t.passage) {
  if (!byPassage.has(t.passage)) byPassage.set(t.passage, []);
  byPassage.get(t.passage).push(t);
}
for (const [pk, list] of byPassage) {
  const p = passages.find((x) => x.seedKey === pk);
  list.sort((a, b) => a.n - b.n || a.seedKey.localeCompare(b.seedKey));
  const ns = [...new Set(list.map((t) => t.n))].sort((a, b) => a - b);
  variants.push({
    seedKey: `v-ruege-p-${pk.replace(/^p-/, '')}`,
    title: `Текст · задания ${ns.join(', ')}`,
    description: `Все задания к одному тексту (${list.length}). ${p?.title || ''}`.trim(),
    kind: 'training', n: ns[0], difficulty: 1,
    tasks: list.map((t) => t.seedKey),
    settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: 'scores' },
  });
}
const CHUNK = 10;
const byN = new Map();
for (const t of exportTasks) if (!t.passage) {
  if (!byN.has(t.n)) byN.set(t.n, []);
  byN.get(t.n).push(t);
}
for (const [n, list] of [...byN.entries()].sort((a, b) => a[0] - b[0])) {
  list.sort((a, b) => a.seedKey.localeCompare(b.seedKey));
  for (let i = 0; i < list.length; i += CHUNK) {
    const part = list.slice(i, i + CHUNK);
    const idx = Math.floor(i / CHUNK) + 1;
    variants.push({
      seedKey: `v-ruege-n${n}-${idx}`,
      title: `Задание ${n} · часть ${idx}`,
      description: `Тренировка по заданию ${n}: ${part.length} заданий.`,
      kind: 'training', n, difficulty: 1,
      tasks: part.map((t) => t.seedKey),
      settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: 'scores' },
    });
  }
}

// ---------- 6. Теория ----------
const byNAnchors = {};
for (const r of rules) (byNAnchors[r.n] ||= []).push({ key: r.key, title: r.title, anchor: r.anchor });
const articles = buildTheory(resolve(SRC, 'theory.txt'), byNAnchors);
const kak = JSON.parse(readFileSync(resolve(root, 'tools/content/preserved/kak-reshat.json'), 'utf8'));
const soch = JSON.parse(readFileSync(resolve(root, 'tools/content/preserved/zadanie-27.json'), 'utf8'));
const theory = [
  { ...kak, subject: 'russian' },
  ...articles.map((a) => ({ ...a, subject: 'russian' })),
  { ...soch, subject: 'russian' },
];

// ---------- 7. Запись ----------
const head = '// Сгенерировано tools/build-seed.mjs из server/seed/src/* — не редактировать вручную.\n';
writeFileSync(resolve(root, 'server/seed/ruege-data.js'),
  `${head}export const passages = ${JSON.stringify(passages)};\nexport const tasks = ${JSON.stringify(exportTasks)};\nexport const variants = ${JSON.stringify(variants)};\n`);
writeFileSync(resolve(root, 'server/seed/theory.js'),
  `${head}export const theory = ${JSON.stringify(theory)};\n`);

// dictionaries (для тренажёров/нарешалки)
const stressArr = [...dicts.stress.entries()].map(([k, v]) => ({ k, form: v.form, idx: v.idx }));
writeFileSync(resolve(root, 'server/seed/dictionaries.js'),
  `${head}export const stress = ${JSON.stringify(stressArr)};\n`);

// solved-отчёт
writeFileSync(resolve(SRC, 'solved.json'), JSON.stringify(solved, null, 1));

// ---------- 8. Ответы в исходном формате (для обмена/резервной копии) ----------
const srcById = new Map();
for (const t of (tasksJson.tasks || [])) if (t.sourceId) srcById.set(t.seedKey, t.sourceId);
const answersOut = tasks.map((t) => {
  const r = solved[t.seedKey] || {};
  return {
    seedKey: t.seedKey,
    sourceId: srcById.get(t.seedKey) || null,
    n: t.n,
    answerType: t.answerType || 'digits',
    answer: r.answerStatus === 'ok' && r.answer ? r.answer : null,
  };
});
writeFileSync(resolve(root, 'ruege_answers.json'),
  JSON.stringify({ answers: answersOut }, null, 1) + '\n');

const ok = Object.values(solved).filter((r) => r.answerStatus === 'ok').length;
console.log(`passages ${passages.length}, tasks ${exportTasks.length}, variants ${variants.length}, theory ${theory.length}`);
console.log(`ответов ok: ${ok}, draft: ${exportTasks.length - ok}`);
console.log(`переклассифицировано:`, notes.moved, ` дубликаты:`, notes.duplicates.length, ` конвертировано word→digits:`, notes.converted);
