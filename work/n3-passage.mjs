import { tasks3, P, splitSentences } from './n3-lib.mjs';
const t = tasks3[Number(process.argv[2]) - 1];
const body = P[t.passage].body;
const all = splitSentences(body);
const a = Number(process.argv[3] || 1), b = Number(process.argv[4] || 999);
console.log(`#${process.argv[2]} ${t.seedKey} · предложений ${all.length}`);
const inline = body.replace(/\s+/g, ' ').match(/\(\d+\)/g)?.length || 0;
if (all.length !== inline) {
  console.log('!!! РАСХОЖДЕНИЕ: inline-маркеров', inline, 'разобрано', all.length);
  console.log('--- СЫРОЙ ТЕКСТ ---');
  console.log(body);
  process.exit(0);
}
for (const s of all) if (s.n >= a && s.n <= b) console.log(`(${s.n}) ${s.t}`);
