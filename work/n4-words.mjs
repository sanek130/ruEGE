// Извлекает все слова из заданий 4 (с указанной заглавной ударной).
import { readFileSync } from 'node:fs';
const d = readFileSync('server/seed/ruege-data.js', 'utf8');
const grab = (name) => {
  const i = d.indexOf('export const ' + name + ' = ');
  const s = d.indexOf('[', i); let dep = 0, j = s;
  for (; j < d.length; j++) { if (d[j] === '[') dep++; else if (d[j] === ']') { dep--; if (!dep) break; } }
  return JSON.parse(d.slice(s, j + 1));
};
export const tasks4 = grab('tasks').filter((t) => t.n === 4);
export const stock = [];
for (const t of tasks4) {
  for (const line of t.body.split('\n')) {
    const mm = line.match(/^\s*\d\)\s*(.+)$/);
    if (!mm) continue;
    for (const w of mm[1].split(/[,;]\s*/)) {
      const ww = w.trim().replace(/[()]/g, '');
      if (/[А-Яа-яЁё]/.test(ww)) stock.push(ww);
    }
  }
}
