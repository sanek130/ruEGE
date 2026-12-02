import { tasks, passages } from '../server/seed/ruege-data.js';
const p = Object.fromEntries(passages.map((x) => [x.seedKey, x]));
export const tasks2 = tasks.filter((t) => t.n === 2);

/** Все предложения текста, содержащие данное слово (в любой форме). */
export function quotes(text, word) {
  if (!word) return [];
  const stem = word.slice(0, Math.max(4, word.length - 3));
  const re = new RegExp('[^.!?]*' + stem + '[^.!?]*[.!?]', 'gi');
  return [...text.matchAll(re)].map((m) => m[0].replace(/\s+/g, ' ').trim());
}

const from = Number(process.argv[2] || 1), to = Number(process.argv[3] || 8);
tasks2.slice(from - 1, to).forEach((t, i) => {
  const text = p[t.passage]?.body || '';
  const multi = /выделено пять слов/.test(t.instruction);
  console.log(`\n════ ${from + i}/${tasks2.length} · ${t.seedKey}`);
  if (!multi) {
    // слово ищем в заголовке статьи: «ЗАКОН, -а, м.» / «ГЛУБОКИЙ, -ая, -ое;»
    const head = t.instruction.match(/([А-ЯЁ]{4,}),\s*-(?:[а-яё]+)/);
    const w = head ? head[1] : (t.instruction.match(/слова\s+([А-ЯЁ]{4,})/) || [])[1];
    // место в тексте: «в третьем (3) абзаце» или «в первом (1) предложении»
    const где = t.instruction.match(/в\s+(\w+)\s+\((\d)\)\s+(абзац|предложени)\w*/);
    const para = где ? { num: Number(где[2]), unit: где[3] } : null;
    console.log(`СЛОВО: ${w}`);
    console.log(`ЦИТАТЫ:\n${quotes(text, w).map((q) => '  • ' + q).join('\n') || '  (не найдено)'}`);
    if (para && w) {
      const parts = para.unit === 'абзац'
        ? text.split(/\n\s*\n/).filter(Boolean)
        : text.split(/(?<=\.)\s+(?=[(А-ЯЁ])/);
      const slice = parts.slice(Math.max(0, para.num - 1), para.num).join(' ');
      console.log(`МЕСТО (${para.unit} ${para.num}): ${slice.replace(/\s+/g, ' ').slice(0, 400)}`);
    }
  } else {
    const words = [...(t.body || '').matchAll(/^\s*\d\)\s*([А-ЯЁ]+)\./gm)].map((m) => m[1]);
    console.log('СЛОВА: ' + words.join(', '));
    for (const w of words) console.log(`  [${w}] ${quotes(text, w).join(' || ') || '(нет в тексте)'}`);
  }
  console.log(`СТАТЬЯ:\n${(t.body || '').trim()}`);
});
