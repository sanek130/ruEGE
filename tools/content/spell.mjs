// Морфологический словарь ru_RU (hunspell) → проверка существования словоформы
// с учётом словоизменения (обратное применение SFX-правил к лемме).
//
// Нужен там, где ответ определяется тем, какая из форм («н»/«нн», «е»/«и» …)
// вообще является словом русского языка. Там, где обе формы существуют,
// орфографию решает правило — такие задания уходят в «спорные».

import { readFileSync } from 'node:fs';

const DIC_PATH = '/usr/share/hunspell/ru_RU.dic';
const AFF_PATH = '/usr/share/hunspell/ru_RU.aff';

const norm = (w) => String(w ?? '').toLowerCase().replace(/ё/g, 'е');

let DIC = null;
let RULES = null;

function loadDic() {
  if (DIC) return;
  const raw = readFileSync(DIC_PATH, 'utf8').split('\n').slice(1);
  DIC = new Set();
  for (let l of raw) {
    l = l.split('/')[0].trim().toLowerCase().replace(/ё/g, 'е');
    if (l) DIC.add(l);
  }
  RULES = [];
  for (const l of readFileSync(AFF_PATH, 'utf8').split('\n')) {
    const m = l.match(/^SFX\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)/);
    if (!m) continue;
    let [, , strip, add] = m;
    if (/^\d+$/.test(strip) && /^\d+$/.test(add)) continue; // строка-заголовок
    strip = strip === '0' ? '' : strip;
    add = add === '0' ? '' : add;
    if (add) RULES.push({ strip, add });
  }
}

/** Существует ли словоформа как слово русского языка (с учётом словоизменения). */
export function isWord(w) {
  loadDic();
  const x = norm(w);
  if (!x) return false;
  if (DIC.has(x)) return true;
  for (const r of RULES) {
    if (x.endsWith(r.add)) {
      const base = x.slice(0, x.length - r.add.length) + r.strip;
      if (DIC.has(base)) return true;
    }
  }
  return false;
}

/** Лемма (первая найденная словарная база) — для отладки и подсказок. */
export function lemma(w) {
  loadDic();
  const x = norm(w);
  if (DIC.has(x)) return x;
  for (const r of RULES) {
    if (x.endsWith(r.add)) {
      const base = x.slice(0, x.length - r.add.length) + r.strip;
      if (DIC.has(base)) return base;
    }
  }
  return null;
}

export { DIC_PATH };
