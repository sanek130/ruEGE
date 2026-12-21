// Импорт заданий из staging/<variant>/tasks/*.json в MongoDB.
//
// Использование:
//   node tools/import-staging.mjs [staging-каталог] [--update] [--dry-run]
//   Пример: node tools/import-staging.mjs staging/math-profil-01
//   Переменная окружения MONGODB_URI обязательна (MEMORY_DB не поддерживается).
//
// Контракт (mega/parser-contract.md): импортированные задания получают
//   visibility: 'private', pipelineStatus: 'draft' (в meta) — публикация
//   выполняется только вручную после ревью.
//
// Маппинг полей staging → TaskSchema:
//   body/instruction/answer/answerType/type/difficulty/tools/hints/rules
//   → одноимённые поля; solutions[].method null → 'analytic';
//   assets/meta → Mixed-поля; seedKey сохраняется; importKey = seedKey
//   (уникальный ключ повторного импорта).

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { Task } from '../server/models/index.js';

const args = process.argv.slice(2);
const UPDATE = args.includes('--update');
const DRY = args.includes('--dry-run');
const dir = args.find((a) => !a.startsWith('--')) || 'staging/math-profil-01';

const ANSWER_TYPES = new Set(['digits', 'sequence', 'word', 'essay', 'integer', 'decimal', 'formula', 'code', 'stdout', 'text']);
const METHODS = new Set(['analytic', 'graph', 'code', 'enumerate', 'visual', 'table']);

if (!process.env.MONGODB_URI) {
  console.error('Не задана переменная окружения MONGODB_URI.');
  process.exit(1);
}

const tasksDir = readdirSync(dir).includes('tasks') ? path.join(dir, 'tasks') : dir;
const files = readdirSync(tasksDir).filter((f) => f.endsWith('.json')).sort();
if (!files.length) {
  console.error(`В ${dir} нет JSON-файлов заданий.`);
  process.exit(1);
}

const docs = [];
const problems = [];
for (const file of files) {
  let t;
  try {
    t = JSON.parse(readFileSync(path.join(tasksDir, file), 'utf8'));
  } catch (e) {
    problems.push(`${file}: невалидный JSON (${e.message})`);
    continue;
  }
  if (!t.seedKey || typeof t.n !== 'number' || typeof t.body !== 'string') {
    problems.push(`${file}: нет обязательных полей seedKey/n/body`);
    continue;
  }
  const answerType = ANSWER_TYPES.has(t.answerType) ? t.answerType : 'text';
  if (answerType !== t.answerType) problems.push(`${file}: answerType «${t.answerType}» вне схемы → text`);
  docs.push({
    subject: t.subject || 'math-profil',
    n: t.n,
    type: t.type || '',
    difficulty: Number.isInteger(t.difficulty) && t.difficulty >= 1 && t.difficulty <= 3 ? t.difficulty : 1,
    instruction: t.instruction || '',
    body: t.body,
    answer: t.answer ?? '',
    answerType,
    solutions: (Array.isArray(t.solutions) ? t.solutions : []).map((s) => ({
      method: METHODS.has(s.method) ? s.method : 'analytic',
      title: s.title || '',
      body: s.body || '',
      answer: s.answer || '',
    })),
    tools: Array.isArray(t.tools) ? t.tools : [],
    hints: Array.isArray(t.hints) ? t.hints : [],
    rules: Array.isArray(t.rules) ? t.rules : [],
    assets: t.assets && typeof t.assets === 'object' ? t.assets : {},
    meta: { ...(t.meta && typeof t.meta === 'object' ? t.meta : {}), pipelineStatus: 'draft' },
    visibility: 'private',
    source: t.source || '',
    seedKey: t.seedKey,
    importKey: t.seedKey,
  });
}

for (const p of problems) console.warn(`[import-staging] ${p}`);
console.log(`Готово к импорту: ${docs.length} заданий из ${dir}${DRY ? ' (dry-run)' : ''}`);
if (DRY) {
  for (const d of docs) console.log(`  ${d.seedKey}: n=${d.n} ${d.answerType} body=${d.body.length} симв., решений=${d.solutions.length}`);
  process.exit(0);
}

await mongoose.connect(process.env.MONGODB_URI);
let added = 0, updated = 0, skipped = 0;
for (const doc of docs) {
  const found = await Task.findOne({ $or: [{ seedKey: doc.seedKey }, { importKey: doc.importKey }] });
  if (!found) {
    await Task.create(doc);
    added++;
  } else if (UPDATE) {
    Object.assign(found, doc);
    await found.save();
    updated++;
  } else {
    skipped++;
    console.warn(`  ${doc.seedKey} уже есть — пропущен (--update для перезаписи)`);
  }
}
console.log(`Импорт завершён: добавлено ${added}, обновлено ${updated}, пропущено ${skipped}.`);
console.log('Задания в статусе private/draft — публикация только после ручного ревью.');
await mongoose.disconnect();