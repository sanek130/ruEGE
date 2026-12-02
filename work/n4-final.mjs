import fs from 'node:fs';
import { tasks4 } from './n4-words.mjs';
import { WORDS } from './n4-dict2.mjs';

const KEY = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');
const idxOf = (w) => { let vi = -1; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { vi++; if (/[А-ЯЁ]/.test(c)) return vi; } } return -1; };
const dict = new Map();
for (const w of WORDS.split(/\s+/).filter(Boolean)) dict.set(KEY(w), { form: w, idx: idxOf(w) });
const clean = (x) => String(x).replace(/\([^)]*\)/g, ' ').trim().replace(/[.,;]+$/, '').replace(/^«|»$/g, '');

const res = [];
const holes = new Map();
for (const t of tasks4) {
  const rs = t.body.split('\n').map((l) => l.match(/^\s*(\d)\)\s*(.+)$/)).filter(Boolean).map((m) => ({ n: m[1], text: m[2].trim() }));
  const v = rs.map((r) => {
    const w = clean(r.text);
    const e = dict.get(KEY(w));
    if (!e) { holes.set(w, (holes.get(w) || 0) + 1); return '?'; }
    return idxOf(w) === e.idx ? 'ok' : 'bad';
  });
  const wrong = /НЕВЕРНО/i.test(t.instruction);
  const bad = v.filter((x) => x === 'bad').length;
  const unk = v.filter((x) => x === '?').length;
  let answer = null, problem = null;
  if (unk) problem = `слова нет в словаре: ${rs.filter((_, i) => v[i] === '?').map((r) => clean(r.text)).join(', ')}`;
  else if (wrong) { if (bad === 1) answer = rs[v.indexOf('bad')].n; else problem = `неверных вариантов ${bad} из 5 — источник противоречив`; }
  else { if (bad === 0) problem = 'все пять вариантов верные — нет ответа'; else answer = rs.filter((_, i) => v[i] === 'ok').map((r) => r.n).join(''); }
  res.push({ seedKey: t.seedKey, answer, problem, verdicts: v, rows: rs, wrong });
}
fs.writeFileSync('work/n4-final.json', JSON.stringify(res, null, 1));
console.log('словарь:', dict.size);
console.log('решено:', res.filter((r) => r.answer).length, '/', res.length);
console.log('спорных:', res.filter((r) => r.problem).length);
console.log('\nдыры словаря:', [...holes.entries()].map(([w, c]) => `${w}(${c})`).join(', ') || 'нет');
