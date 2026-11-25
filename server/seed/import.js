// Импорт заданий, текстов и теории из JSON-файла.
//
// Использование:
//   node server/seed/import.js data.json              — добавить недостающее (по seedKey/slug)
//   node server/seed/import.js data.json --update     — обновить существующие записи из файла
//   MONGODB_URI="mongodb+srv://..." node server/seed/import.js data.json
//   MEMORY_DB не поддерживается: импорт в память бессмысленен (данные живут только в процессе dev-сервера).
//
// Формат файла (все секции необязательные):
// {
//   "passages": [ { "seedKey": "p-moy-tekst", "title": "Мой текст", "body": "(1)Первое предложение..." } ],
//   "tasks":    [ { "seedKey": "t4-9", "n": 4, "type": "mix", "difficulty": 1,
//                   "instruction": "...", "body": "1) ...\n2) ...",
//                   "answer": "135", "answerType": "digits",
//                   "explanation": "...", "hints": ["..."], "rules": ["udarenie-glag"],
//                   "passage": "p-moy-tekst",          // seedKey текста ИЛИ ObjectId строкой
//                   "matching": { "leftTitle": "", "rightTitle": "", "left": ["А) ..."], "right": ["1) ..."] },
//                   "visibility": "public" },
//                 { "_id": "665f...", ... }            // вместо seedKey можно указать _id уже готового задания
//               ],
//   "theory":   [ { "slug": "moya-statya", "title": "Моя статья", "n": [4, 5],
//                   "summary": "Краткое описание", "body": "## Markdown\nТекст статьи...",
//                   "visibility": "public" } ]
// }

import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Task, Passage, Theory, User } from '../models/index.js';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const UPDATE = args.includes('--update');
const IMPORTER_EMAIL = 'importer@local';

if (!file) {
  console.error('Укажите файл: node server/seed/import.js data.json [--update]');
  process.exit(1);
}
if (process.env.MEMORY_DB) {
  console.error('Импорт с MEMORY_DB не имеет смысла — используйте реальную базу (MONGODB_URI).');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('Не задана переменная окружения MONGODB_URI.');
  process.exit(1);
}

let data;
try {
  data = JSON.parse(await readFile(file, 'utf8'));
} catch (e) {
  console.error(`Не удалось прочитать ${file}: ${e.message}`);
  process.exit(1);
}
for (const k of Object.keys(data)) {
  if (!['passages', 'tasks', 'theory'].includes(k)) console.warn(`[import] неизвестный ключ "${k}" — пропущен`);
}

await mongoose.connect(process.env.MONGODB_URI);

// импортированные материалы принадлежат этой служебной учётке (автор виден в админке при желании)
let importer = await User.findOne({ email: IMPORTER_EMAIL });
if (!importer) {
  importer = await User.create({ email: IMPORTER_EMAIL, name: 'Импорт', role: 'admin', passwordHash: await bcrypt.hash('!no-login!', 10) });
}

const isOid = (s) => typeof s === 'string' && mongoose.isValidObjectId(s);
const stat = { passages: [0, 0], tasks: [0, 0], theory: [0, 0] }; // [добавлено, обновлено]

async function upsert(M, query, doc, label) {
  const found = await M.findOne(query);
  if (!found) { const created = await M.create(doc); stat[label][0]++; return created._id; }
  if (UPDATE) { Object.assign(found, doc); await found.save(); stat[label][1]++; }
  else console.warn(`[import] ${label} ${JSON.stringify(Object.values(query)[0])} уже есть — пропущен (--update для перезаписи)`);
  return found._id;
}

// 1. Тексты
const pIds = {};
for (const p of data.passages || []) {
  if (!p.body) { console.warn('[import] passage без body — пропущен:', p.seedKey || p.title); continue; }
  const q = p.seedKey ? { seedKey: p.seedKey } : { title: p.title };
  const doc = { subject: p.subject || 'russian', title: p.title || '', body: p.body, source: p.source || '', author: importer._id };
  if (p.seedKey) doc.seedKey = p.seedKey;
  const id = await upsert(Passage, q, doc, 'passages');
  if (p.seedKey) pIds[p.seedKey] = id;
}

// 2. Задания
for (const t of data.tasks || []) {
  if (!Number.isInteger(t.n) || t.n < 1 || t.n > 27) { console.warn('[import] задание без корректного n — пропущено:', t.seedKey); continue; }
  const q = t._id && isOid(t._id) ? { _id: t._id } : t.seedKey ? { seedKey: t.seedKey } : null;
  if (!q) { console.warn('[import] у задания нет ни seedKey, ни _id — пропущено, n =', t.n); continue; }
  const doc = {
    subject: t.subject || 'russian', n: t.n, type: t.type || '',
    difficulty: Math.min(3, Math.max(1, Number(t.difficulty) || 1)),
    instruction: t.instruction || '', body: t.body || '', answer: String(t.answer ?? ''),
    answerType: ['digits', 'sequence', 'word', 'essay'].includes(t.answerType) ? t.answerType : 'digits',
    hints: Array.isArray(t.hints) ? t.hints : [], explanation: t.explanation || '',
    rules: Array.isArray(t.rules) ? t.rules : [],
    visibility: ['public', 'unlisted', 'private'].includes(t.visibility) ? t.visibility : 'public',
    source: t.source || '', author: importer._id,
  };
  if (t.seedKey) doc.seedKey = t.seedKey;
  if (t.matching?.left?.length) doc.matching = t.matching;
  // passage: seedKey из этого же файла, ObjectId, или undefined
  if (t.passage && pIds[t.passage]) doc.passage = pIds[t.passage];
  else if (isOid(t.passage)) doc.passage = new mongoose.Types.ObjectId(t.passage);
  else if (t.passage) { console.warn('[import] задание ссылается на неизвестный passage:', t.passage); doc.passage = undefined; }
  else doc.passage = undefined;
  await upsert(Task, q, doc, 'tasks');
}

// 3. Теория
for (const th of data.theory || []) {
  if (!th.slug || !th.title) { console.warn('[import] статья без slug/title — пропущена'); continue; }
  const doc = {
    subject: th.subject || 'russian', slug: th.slug, title: th.title,
    n: Array.isArray(th.n) ? th.n.map(Number).filter(Boolean) : [],
    summary: th.summary || '', body: th.body || '',
    visibility: ['public', 'unlisted', 'private'].includes(th.visibility) ? th.visibility : 'public',
    author: importer._id, official: false,
  };
  await upsert(Theory, { slug: th.slug }, doc, 'theory');
}

console.log(`[import] готово: тексты +${stat.passages[0]}/~${stat.passages[1]}, задания +${stat.tasks[0]}/~${stat.tasks[1]}, теория +${stat.theory[0]}/~${stat.theory[1]}`);
await mongoose.disconnect();
