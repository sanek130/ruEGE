import { tasks1, gapContext } from './n1-extract.mjs';

const from = Number(process.argv[2] || 1);
const to = Number(process.argv[3] || 12);
tasks1.slice(from - 1, to).forEach((t, i) => {
  const { text, at } = gapContext(t);
  // окно ±350 символов, по границам предложений
  let a = Math.max(0, at - 400), b = Math.min(text.length, at + 320);
  while (a > 0 && !/[.!?]\s/.test(text.slice(a - 2, a + 1))) a--;
  while (b < text.length && !/[.!?]/.test(text[b])) b++;
  const ctx = text.slice(a, b).replace(/\s+/g, ' ').trim();
  console.log(`\n════ ${from + i}/${tasks1.length} · ${t.seedKey}`);
  console.log(`ИНСТРУКЦИЯ: ${t.instruction}`);
  if (t.body && t.body.trim()) console.log(`ВАРИАНТЫ:\n${t.body.trim()}`);
  console.log(`КОНТЕКСТ: …${ctx}…`);
});
