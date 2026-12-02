import { tasks3, P, show } from './n3-lib.mjs';
const from = Number(process.argv[2] || 1), to = Number(process.argv[3] || from);
tasks3.slice(from - 1, to).forEach((t, i) => show(t, from + i, tasks3.length));
