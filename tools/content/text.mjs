// Общие текстовые утилиты для пайплайна контента.
// Используются генераторами seed и верификатором.

/** Нижний регистр + ё→е + только буквы. Для сравнения слов. */
export const alpha = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');

/** Токены слова (кириллица/латиница/цифры) для сравнения заголовков. */
export const tokens = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').match(/[а-яa-z0-9]+/g) || [];

/** Аккуратный сниппет для заголовка текста. */
export function snippet(body, n = 90) {
  const s = String(body || '').replace(/\(\d{1,2}\)/g, '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(' ');
  return cut.slice(0, sp > 30 ? sp : n) + '…';
}

/** Индекс ударного гласного (0-based среди гласных) по записи «звонИт»/«свЁкла». */
export function stressVowelIndex(word) {
  const chars = [...String(word)];
  let vi = -1;
  for (const c of chars) {
    if (/[аеёиоуыэюя]/i.test(c)) {
      vi++;
      if (/[А-ЯЁ]/.test(c) || c === 'Ё') return vi;
    }
  }
  return -1;
}

/** Запись слова без указания ударения, в нижнем регистре, ё→е. */
export const plainWord = (w) => String(w ?? '').toLowerCase().replace(/ё/g, 'е');

/** Строки-варианты ответа «1) …», «2) …»; возвращает [{n, text}] */
export function rows(body) {
  return String(body || '')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*(\d{1,2})\)\s*(.*)$/))
    .filter(Boolean)
    .map((m) => ({ n: Number(m[1]), text: m[2].trim() }));
}

/** Удаляет из строки «1) » / «А) » префикс. */
export const stripRowPrefix = (s) => String(s ?? '').replace(/^\s*[0-9А-ЯЁA-Z]{1,2}\)\s*/, '').trim();
