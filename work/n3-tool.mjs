// Универсальный просмотр задания 3: текст + варианты.
import { tasks3, P, splitSentences } from './n3-lib.mjs';
const idx = Number(process.argv[2]);
const t = tasks3[idx - 1];
const mode = process.argv[3] || 'task';
const body = P[t.passage].body;
console.log(`#${idx}/${tasks3.length} ${t.seedKey}`);
if (mode === 'task') {
  console.log(`ИНСТРУКЦИЯ: ${t.instruction}`);
  console.log(t.body);
  console.log('--- ТЕКСТ ---');
  const all = splitSentences(body);
  if (all.length) { for (const s of all) console.log(`(${s.n}) ${s.t}`); }
  else console.log(body);
} else {
  console.log(body);
}
