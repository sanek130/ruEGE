import { tasks15, gaps } from './n15-audit.mjs';
import { norm } from './n15-dict.mjs';

const results = [];
const holes = new Map();
for (const t of tasks15) {
  const gs = gaps(t.body);
  const want = /пишется НН|НН\./i.test(t.instruction) ? 'нн' : 'н';
  const marks = gs.map((g) => {
    const v = norm(g.before, g.after);
    if (!v) holes.set(g.before + '??' + g.after, (holes.get(g.before + '??' + g.after) || 0) + 1);
    return { ...g, v };
  });
  const unk = marks.filter((m) => !m.v);
  const hits = marks.filter((m) => m.v === want).map((m) => m.idx);
  const answer = unk.length ? null : hits.join('');
  results.push({ seedKey: t.seedKey, want, answer, marks, unk: unk.map((m) => m.before + '??' + m.after) });
}
const solved = results.filter((r) => r.answer).length;
console.log(`решено ${solved} / ${results.length}`);
console.log('не разобрано слов:', holes.size);
if (holes.size) console.log([...holes.entries()].map(([w, c]) => `${w}(${c})`).join(', '));
const bad = results.filter((r) => r.answer === '');
console.log('заданий без единой цифры:', bad.length, bad.map((r) => r.seedKey).join(', '));
