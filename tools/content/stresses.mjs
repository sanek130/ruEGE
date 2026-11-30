// Орфоэпический словарь для задания 4 (и тренажёра).
// База — таблицы и списки из присланной теории; дополнение — небольшая выверенная
// выборка форм, которых в теории нет (записаны с ударной гласной заглавной).

import { readFileSync } from 'node:fs';

const KEY = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');

/** Индекс ударного гласного (среди гласных) в записи «звонИт»/«свЁкла»; -1 если нет. */
export function stressIndex(word) {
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

// Выверенное дополнение (формы, встретившиеся в банке, но отсутствующие в таблицах теории).
const SUPPLEMENT = [
  'ловкА', 'Иксы', 'Отрочество', 'донЕльзя', 'добелА', 'дозвонЯтся', 'жилОсь', 'зАтемно',
  'закУпорить', 'защемИт', 'звонИм', 'звонИшь', 'лилАсь', 'налитА', 'навЕрх', 'навралА',
  'надорвалАсь', 'накренЯтся', 'ненадОлго', 'низведЁн', 'ободренА', 'обзвонИт', 'облилАсь',
  'оклеИть', 'освЕдомишься', 'откУпорил', 'отозвалА', 'отозвалАсь', 'перезвонИт', 'перелилА',
  'позвонИт', 'позвонИшь', 'прИбыло', 'сверлИшь', 'тОртов', 'срЕдства', 'тОрты', 'бАнты',
  'шАрфы', 'крАны', 'каталОг', 'квартАл', 'облегчИт', 'углубИт', 'началА', 'докумЕнт',
  // добавлено при сверке задания 4: формы встречаются в банке, но не в таблицах теории
  'ободрЁн', 'полилА', 'граждАнство', 'дешевИзна',
  'лЕкторы', 'тОрты', 'срЕдства',
];

// В теории после формулировки задания часто стоит образец с ответом:
//   1) ногтЕй   2) кремЕнь   3) нОвостей   4) туфлЯ   5) приручЁнный
//   Ответ: 125
// В таких образцах часть вариантов помечена ЗАВЕДОМО НЕВЕРНО (3 и 4 попали
// в число неверных). Их нельзя брать в словарь: они испортят верные формы.
// Поэтому находим блоки «однословные строки 1)–5) + Ответ: цифры» и
// отбрасываем строки, чей номер не входит в ответ.
function badRowOffsets(text) {
  const lines = text.split('\n');
  const skip = new Set(); // смещения символов внутри исходного текста
  const ROW = /^\s*(\d{1,2})\)\s*(.+)$/;
  const SINGLE = /^[А-Яа-яЁё-]*[А-ЯЁ][А-Яа-яЁё-]*(\s*\([^)]*\))?[.,;]?$/;
  let offset = 0;
  let block = null;
  for (const line of lines) {
    const rm = line.match(ROW);
    if (rm) {
      const body = rm[2].trim();
      const single = SINGLE.test(body) && !/^[А-ЯЁ]+$/.test(body);
      if (single) {
        if (!block) block = { rows: [] };
        block.rows.push({ n: Number(rm[1]), start: offset, end: offset + line.length, single });
      } else if (block && block.rows.length) block = null;
    } else if (/^\s*Ответ:/.test(line)) {
      if (block && block.rows.length >= 3 && block.rows.every((r) => r.single) && /^\s*Ответ:\s*[\d\s,;]+$/.test(line)) {
        const digits = new Set(line.replace(/[^\d]/g, '').split(''));
        for (const r of block.rows) if (!digits.has(String(r.n))) skip.add(r);
      }
      block = null;
    } else if (line.trim() && block && block.rows.length && !/^\s*$/.test(line)) {
      // между строками образца и «Ответ:» бывает пустая строка — её пропускаем,
      // а любой другой текст означает, что блок закончился
      if (!/^\s*$/.test(line)) block = null;
    }
    offset += line.length + 1;
  }
  return [...skip];
}

/** Собирает словарь из теории + дополнения. Возвращает Map(alpha -> {form, idx, src}). */
export function buildStressDict(theoryText) {
  const dict = new Map();
  const misses = badRowOffsets(theoryText);
  const inBad = (from, to) => misses.some((r) => from >= r.start && to <= r.end);
  const re = /[А-Яа-яЁё][А-Яа-яЁё-]*[А-ЯЁ][А-Яа-яЁё-]*|[А-Яа-яЁё-]*Ё[А-Яа-яЁё-]*/g;
  let m;
  while ((m = re.exec(theoryText))) {
    const w = m[0];
    if (inBad(m.index, m.index + w.length)) continue;
    const k = KEY(w);
    if (!k || dict.has(k)) continue;
    // Слова, набранные ЦЕЛИКОМ заглавными (списки в таблицах теории), не несут
    // информации об ударении: заглавная там у каждой буквы. Их пропускаем,
    // иначе ударным ошибочно считается первый слог.
    if (!/[а-яё]/.test(w) && !w.includes('Ё')) continue;
    const idx = stressIndex(w);
    if (idx < 0) continue;
    dict.set(k, { form: w, idx, src: 'theory' });
  }
  for (const w of SUPPLEMENT) {
    const k = KEY(w);
    if (!k) continue;
    dict.set(k, { form: w, idx: stressIndex(w), src: 'supplement' });
  }
  return dict;
}

export { KEY as stressKey };

if (import.meta.url === `file://${process.argv[1]}`) {
  const th = readFileSync(new URL('../../server/seed/src/theory.txt', import.meta.url), 'utf8');
  const d = buildStressDict(th);
  console.log('stress dict size:', d.size);
}
