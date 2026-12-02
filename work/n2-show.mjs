import { tasks, passages } from '../server/seed/ruege-data.js';
const p = Object.fromEntries(passages.map((x) => [x.seedKey, x]));
export const tasks2 = tasks.filter((t) => t.n === 2);
// для «одно значение» — фраза из текста с выделенным словом
export function findSentence(text, word) {
  const re = new RegExp('[^.!?]*' + word.slice(0, Math.max(4, word.length - 2)) + '[^.!?]*[.!?]', 'i');
  const m = text.match(re);
  return m ? m[0].replace(/\s+/g, ' ').trim() : '';
}
const from = Number(process.argv[2] || 1), to = Number(process.argv[3] || 10);
tasks2.slice(from - 1, to).forEach((t, i) => {
  const text = p[t.passage]?.body || '';
  const multi = /выделено пять слов/.test(t.instruction);
  console.log(`\n════ ${from + i}/${tasks2.length} · ${t.seedKey} · ${multi ? 'ПЯТЬ СЛОВ' : 'ОДНО ЗНАЧЕНИЕ'}`);
  if (!multi) {
    const w = (t.instruction.match(/слова ([А-ЯЁ]+)/) || [])[1];
    const sent = (t.body ? '' : '') || (w ? findSentence(text, w) : '');
    console.log(`СЛОВО: ${w || '?'}`);
    console.log(`ФРАЗА: ${sent || '(нет)'}`);
  }
  console.log(`ЗНАЧЕНИЯ:\n${(t.body || '').trim()}`);
});
