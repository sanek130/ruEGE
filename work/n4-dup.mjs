// Ищет слова, которые в разных заданиях даны с РАЗНЫМ ударением — это противоречие.
import { stock } from './n4-words.mjs';
const KEY = (s) => s.toLowerCase().replace(/ё/g,'е').replace(/[^а-я]/g,'');
const idx = (w) => { let vi=-1; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { vi++; if (/[А-ЯЁ]/.test(c)) return vi; } } return -1; };
const map = new Map();
for (const w of stock) {
  const k = KEY(w); if (!k) continue;
  const i = idx(w);
  if (!map.has(k)) map.set(k, new Map());
  map.get(k).set(i, [...(map.get(k).get(i) || []), w]);
}
let bad = 0;
for (const [k, v] of map) {
  if (v.size > 1) {
    bad++;
    console.log('ПРОТИВОРЕЧИЕ', k, [...v.entries()].map(([i, ws]) => `ударение#${i}: ${[...new Set(ws)].join('/')}`).join('  ||  '));
  }
}
console.log('\nслов с противоречием:', bad);
