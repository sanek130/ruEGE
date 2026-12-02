import { tasks, passages } from '../server/seed/ruege-data.js';
const p = Object.fromEntries(passages.map((x) => [x.seedKey, x]));
export const tasks1 = tasks.filter((t) => t.n === 1);

/** Контекст пропуска: <…> или «...» — возвращает предложение/абзац вокруг. */
export function gapContext(t) {
  const text = p[t.passage]?.body || '';
  const i = text.indexOf('<…>');
  const j = text.indexOf('<...>');
  const at = i >= 0 ? i : j;
  const mark = i >= 0 ? '<…>' : '<...>';
  if (at < 0) return { text, at: -1, mark: null };
  return { text, at, mark };
}

/** Предложения текста с номерами, если текст размечен (1)(2)(3). */
export function sentences(text) {
  const parts = text.split(/(?<=[.!?])\s+(?=[(А-ЯЁA-Z])/);
  return parts;
}
