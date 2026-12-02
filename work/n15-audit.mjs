// Аудит Н/НН: собирает все слова с пропусками из задания 15.
import { readFileSync } from 'node:fs';
const d = readFileSync('server/seed/ruege-data.js', 'utf8');
const grab = (name) => {
  const i = d.indexOf('export const ' + name + ' = ');
  const s = d.indexOf('[', i); let dep = 0, j = s;
  for (; j < d.length; j++) { if (d[j] === '[') dep++; else if (d[j] === ']') { dep--; if (!dep) break; } }
  return JSON.parse(d.slice(s, j + 1));
};
export const tasks15 = grab('tasks').filter((t) => t.n === 15);

/** Разбирает текст: возвращает для каждой цифры слово с пропуском и контекст. */
export function gaps(body) {
  const out = [];
  // ищем последовательность «буквы (N) буквы» — слово целиком
  const re = /[а-яёА-ЯЁ-]*\((\d)\)[а-яёА-ЯЁ-]*/g;
  for (const m of body.matchAll(re)) {
    const full = m[0];
    const at = full.indexOf('(' + m[1] + ')');
    const before = full.slice(0, at), after = full.slice(at + 3);
    out.push({ idx: m[1], before, after, word: before + after, full });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = new Map();
  for (const t of tasks15) {
    for (const g of gaps(t.body)) {
      const k = (g.before + '?' + g.after).toLowerCase();
      if (!all.has(k)) all.set(k, { before: g.before, after: g.after, n: 0 });
      all.get(k).n++;
    }
  }
  console.log('заданий:', tasks15.length, '| уникальных слов с пропуском:', all.size);
  console.log([...all.values()].map((v) => v.before + '??' + v.after + `(${v.n})`).sort().join(', '));
}
