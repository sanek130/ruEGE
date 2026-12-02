import { readFileSync } from 'node:fs';
import { tasks4 } from './n4-words.mjs';
const out = JSON.parse(readFileSync('work/n4-out.json', 'utf8'));
const byKey = Object.fromEntries(tasks4.map((t) => [t.seedKey, t]));
const bad = out.filter((x) => x.problem);
for (const o of bad) {
  const t = byKey[o.seedKey];
  const wrong = /НЕВЕРНО/i.test(t.instruction);
  console.log(`\n=== ${o.seedKey} | ${wrong ? 'искать ОДИН неверный' : 'искать ВЕРНЫЕ'} | ${o.problem}`);
  o.rs.forEach((r, i) => {
    const mark = o.v[i] === 'ok' ? '✓' : o.v[i] === 'bad' ? '✗' : '?';
    console.log(`   ${mark} ${r.n}) ${r.text}`);
  });
}
