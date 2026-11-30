// Выгрузка «спорных» заданий: то, что не решается детерминированно.
// Пишет спорные-задания.csv (открывается в Excel) и печатает сводку по номерам.
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tasks } from '../server/seed/ruege-data.js';
import { taskMeta } from '../shared/subjects/index.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const drafts = tasks.filter((t) => t.answerStatus !== 'ok');
const cell = (s) => `"${String(s ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""').trim()}"`;
const head = ['n', 'seedKey', 'sourceId', 'answerType', 'instruction', 'body', 'uslovie'];
const lines = [head.map(cell).join(';')];
for (const t of drafts.sort((a, b) => a.n - b.n || a.seedKey.localeCompare(b.seedKey))) {
  const meta = taskMeta('russian', t.n) || {};
  lines.push([
    t.n, t.seedKey, (t.sourceId || ''), t.answerType || '',
    t.instruction || '', (t.body || '').slice(0, 400),
    (meta.title || '') + ' — ' + (meta.short || ''),
  ].map(cell).join(';'));
}
writeFileSync(resolve(root, 'спорные-задания.csv'), '\uFEFF' + lines.join('\n') + '\n');

const byN = {};
for (const t of drafts) byN[t.n] = (byN[t.n] || 0) + 1;
const total = tasks.length;
console.log('всего заданий:', total, '| с эталоном:', total - drafts.length, '| спорных:', drafts.length);
console.log(Object.keys(byN).sort((a, b) => a - b).map((n) => `№${n}: ${byN[n]}`).join(' · '));
