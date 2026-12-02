import { tasks3, P } from './n3-lib.mjs';
const t = tasks3[9];
console.log(t.body);
console.log('---');
console.log(JSON.stringify(P[t.passage].body.slice(0, 300)));
