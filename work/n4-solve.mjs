import fs from 'node:fs';
import { tasks4 } from './n4-words.mjs';
import { WORDS } from './n4-dict2.mjs';

const KEY = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');
const idxOf = (w) => { let vi = -1; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { vi++; if (/[А-ЯЁ]/.test(c)) return vi; } } return -1; };
const map = new Map();
for (const w of WORDS.split(/\s+/).filter(Boolean)) map.set(KEY(w), { form: w, idx: idxOf(w) });

const clean = (text) => String(text).replace(/\([^)]*\)/g, ' ').trim().replace(/[.,;]+$/, '').replace(/^«|»$/g, '');

const out = [];
const problems = [];
const missing = new Map();
for (const t of tasks4) {
  const rs = t.body.split('\n').map((l) => l.match(/^\s*(\d)\)\s*(.+)$/)).filter(Boolean).map((m) => ({ n: m[1], text: m[2].trim() }));
  const v = rs.map((r) => {
    const w = clean(r.text);
    const e = map.get(KEY(w));
    if (!e) { missing.set(w, (missing.get(w) || 0) + 1); return '?'; }
    return idxOf(w) === e.idx ? 'ok' : 'bad';
  });
  const isWrong = /НЕВЕРНО/i.test(t.instruction);
  const bad = v.filter((x) => x === 'bad').length;
  const unk = v.filter((x) => x === '?').length;
  let answer = null, problem = null;
  if (unk) problem = `нет в словаре: ${rs.filter((_, i) => v[i] === '?').map((r) => clean(r.text)).join(', ')}`;
  else if (isWrong) {
    if (bad === 1) answer = rs[v.indexOf('bad')].n;
    else problem = `неверных вариантов ${bad}`;
  } else {
    if (bad === 0) problem = 'все варианты верные — нет ответа';
    else answer = rs.filter((_, i) => v[i] === 'ok').map((r) => r.n).join('');
  }
  out.push({ seedKey: t.seedKey, answer, problem, v, rs });
}
const ok = out.filter((o) => o.answer).length;
console.log(`решено ${ok} / ${out.length}; спорных ${out.length - ok}`);
console.log('\n--- СПОРНЫЕ ---');
for (const o of out.filter((x) => !x.answer)) console.log(o.seedKey, '|', o.problem, '|', o.rs.map((r) => r.text).join(' / '));
fs.writeFileSync('work/n4-out.json', JSON.stringify(out, null, 1));
