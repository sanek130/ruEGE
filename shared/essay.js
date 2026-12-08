export function essayMetrics(text) {
  return {
    words: (text.match(/[\p{L}\p{N}]+(?:[-‑][\p{L}\p{N}]+)*/gu) || []).length,
    characters: [...text].length,
  };
}
