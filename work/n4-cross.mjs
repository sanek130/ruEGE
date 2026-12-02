// Сверка моего словаря с таблицами теории: любое расхождение — сигнал проверить руками.
import { readFileSync } from 'node:fs';
import { buildStressDict } from '../tools/content/stresses.mjs';
import { WORDS } from './n4-dict2.mjs';
const th = readFileSync('server/seed/src/theory.txt', 'utf8');
const theory = buildStressDict(th);
const KEY = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');
const idxOf = (w) => { let vi = -1; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { vi++; if (/[А-ЯЁ]/.test(c)) return vi; } } return -1; };
let same = 0, diff = 0, onlyTheory = 0, onlyMine = 0;
const mine = new Map();
for (const w of WORDS.split(/\s+/).filter(Boolean)) mine.set(KEY(w), { form: w, idx: idxOf(w) });
for (const [k, e] of mine) {
  const t = theory.get(k);
  if (!t) { onlyMine++; continue; }
  if (t.idx === e.idx) same++;
  else { diff++; console.log(`РАСХОЖДЕНИЕ ${k}: моё «${e.form}», теория «${t.form}»`); }
}
for (const k of theory.keys()) if (!mine.has(k)) onlyTheory++;
console.log(`\nсовпало ${same}, расхождений ${diff}, только у меня ${onlyMine}, только в теории ${onlyTheory}`);
