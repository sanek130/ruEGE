import { tasks, passages } from '../server/seed/ruege-data.js';
export const P = Object.fromEntries(passages.map((x) => [x.seedKey, x]));
export const tasks3 = tasks.filter((t) => t.n === 3);

/** Разбивает текст на нумерованные предложения. */
export function splitSentences(text) {
  return [...text.matchAll(/\((\d+)\)\s*([\s\S]*?)\s*(?=\(\d+\)|$)/g)].map((m) => ({ n: +m[1], t: m[2].trim() }));
}

/** Возвращает текст предложений по спецификации «7», «7–10», «8, 9», «3 и 4». */
export function sentences(text, spec) {
  const nums = spec.match(/\d+/g)?.map(Number) || [];
  if (!nums.length) return '';
  const all = splitSentences(text);
  if (!all.length) return `(текст без нумерации; нужно ${spec})`;
  const from = Math.min(...nums), to = Math.max(...nums);
  return all.filter((s) => s.n >= from && s.n <= to).map((s) => `(${s.n}) ${s.t}`).join(' ');
}

/** Печатает задание: варианты + релевантные предложения. */
export function show(t, idx, total) {
  const text = P[t.passage]?.body || '';
  console.log(`\n════════ ${idx}/${total} · ${t.seedKey}`);
  console.log(`ИНСТРУКЦИЯ: ${t.instruction}`);
  for (const line of (t.body || '').split('\n').filter(Boolean)) {
    const opt = line.match(/^(\d+)\)/);
    const nums = [...line.slice(opt ? opt[0].length : 0).matchAll(/(\d+)/g)].map((x) => +x[1]);
    const spec = nums.length ? `${nums[0]}-${nums[nums.length - 1]}` : '';
    const cit = spec ? sentences(text, spec) : '';
    console.log(`\n${line}\n   → ${cit.replace(/\s+/g, ' ').slice(0, 900) || '(нет ссылки на предложения)'}`);
  }
}
