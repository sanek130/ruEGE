// Собирает server/seed/ruege-data.js из ruEGE_tasks.json (+ ruEGE_answers.json, если появятся ответы).
// Использование: node tools/build_ruege_data.mjs [tasks.json] [answers.json] [out.js]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const tasksPath = process.argv[2] || resolve(here, '../../Desktop/ruEGE_tasks.json');
const answersPath = process.argv[3] || resolve(here, '../../Desktop/ruEGE_answers.json');
const outPath = process.argv[4] || resolve(here, '../server/seed/ruege-data.js');

const data = JSON.parse(readFileSync(tasksPath, 'utf8'));
let answers = {};
try {
  const a = JSON.parse(readFileSync(answersPath, 'utf8'));
  for (const x of a.answers || []) if (x.answer != null && x.answer !== '') answers[x.seedKey] = x.answer;
} catch { /* файл ответов пока пустой — это нормально */ }

const snippet = (body, n = 70) => {
  const s = String(body || '').replace(/\(\d{1,2}\)/g, '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 30)) + '…';
};

// ===== passages =====
const passages = data.passages.map((p) => ({
  seedKey: p.seedKey,
  title: snippet(p.body) || p.title || 'Текст',
  body: p.body,
  source: 'ruEGE',
}));
const passageKeys = new Set(passages.map((p) => p.seedKey));

// ===== tasks =====
const tasks = data.tasks.map((t) => ({
  seedKey: t.seedKey,
  n: t.n,
  type: t.type || '',
  difficulty: t.difficulty || 1,
  instruction: t.instruction || '',
  body: t.body || '',
  passage: t.passage && passageKeys.has(t.passage) ? t.passage : undefined,
  matching: t.matching && t.matching.left?.length ? t.matching : undefined,
  answer: answers[t.seedKey] ?? '',
  answerType: t.answerType || 'digits',
  hints: t.hints || [],
  explanation: t.explanation || '',
  rules: t.rules || [],
  source: 'ruEGE',
}));
const taskBySeed = new Map(tasks.map((t) => [t.seedKey, t]));

// ===== variants =====
// 1) Тренировка по каждому тексту: все задания, привязанные к passage.
const byPassage = new Map();
for (const t of tasks) if (t.passage) {
  if (!byPassage.has(t.passage)) byPassage.set(t.passage, []);
  byPassage.get(t.passage).push(t);
}
const variants = [];
for (const [pk, list] of byPassage) {
  const p = passages.find((x) => x.seedKey === pk);
  list.sort((a, b) => a.n - b.n || a.seedKey.localeCompare(b.seedKey));
  const ns = [...new Set(list.map((t) => t.n))].sort((a, b) => a - b);
  variants.push({
    seedKey: `v-ruege-p-${pk.replace(/^p-/, '')}`,
    title: `Текст · задания ${ns.join(', ')}`,
    description: `Все задание к одному тексту (${list.length}). ${p?.title || ''}`.trim(),
    kind: 'training',
    n: ns[0],
    difficulty: 1,
    tasks: list.map((t) => t.seedKey),
    settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: 'scores' },
  });
}

// 2) Тренировки по номерам заданий для заданий без текста — пачками по 10.
const CHUNK = 10;
const byN = new Map();
for (const t of tasks) if (!t.passage) {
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
      kind: 'training',
      n,
      difficulty: 1,
      tasks: part.map((t) => t.seedKey),
      settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: 'scores' },
    });
  }
}

const out = `// Сгенерировано tools/build_ruege_data.mjs из ruEGE_tasks.json — не редактировать вручную.
export const passages = ${JSON.stringify(passages)};
export const tasks = ${JSON.stringify(tasks)};
export const variants = ${JSON.stringify(variants)};
`;
writeFileSync(outPath, out);
console.log(`passages ${passages.length}, tasks ${tasks.length}, variants ${variants.length} -> ${outPath}`);
console.log(`ответов подставлено: ${Object.keys(answers).length}`);
