// Аудит словаря ударений: сверка с независимыми источниками.
import { readFileSync } from 'node:fs';
import { stock } from './n4-words.mjs';

const th = readFileSync('server/seed/src/theory.txt', 'utf8');
const re = /[А-Яа-яЁё][А-Яа-яЁё-]*[А-ЯЁ][А-Яа-яЁё-]*|[А-Яа-яЁё-]*Ё[А-Яа-яЁё-]*/g;
const KEY = (s) => s.toLowerCase().replace(/ё/g,'е').replace(/[^а-я]/g,'');
const idx = (w) => { let vi=-1; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { vi++; if (/[А-ЯЁ]/.test(c)) return vi; } } return -1; };
const dict = new Map();
let m;
while ((m = re.exec(th))) {
  const w = m[0];
  if (!/[а-яё]/.test(w) && !w.includes('Ё')) continue;
  const k = KEY(w); if (!k || dict.has(k)) continue;
  const i = idx(w); if (i < 0) continue;
  dict.set(k, w);
}
console.log('словарь теории:', dict.size);
const words = [...new Set(stock)];
console.log('слов в заданиях 4:', words.length);
const miss = words.filter(w => !dict.has(KEY(w)));
console.log('НЕТ в словаре:', miss.length);
console.log(miss.join(', '));
