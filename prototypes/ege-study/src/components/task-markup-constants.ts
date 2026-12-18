import type { GapDef } from "@shared/dsl.js";
import type { WordAnnotation } from "@/lib/storage";

export const POS = [
  ["sush", "сущ.", "Существительное"],
  ["pril", "прил.", "Прилагательное"],
  ["glag", "глаг.", "Глагол"],
  ["prich", "прич.", "Причастие"],
  ["deepr", "деепр.", "Деепричастие"],
  ["narech", "нареч.", "Наречие"],
  ["mest", "мест.", "Местоимение"],
  ["chisl", "числ.", "Числительное"],
  ["predl", "предл.", "Предлог"],
  ["soyuz", "союз", "Союз"],
  ["chast", "част.", "Частица"],
  ["mezhd", "межд.", "Междометие"],
] as const;

export const MEMBERS = [
  ["podl", "Подлежащее", "сплошная линия"],
  ["skaz", "Сказуемое", "двойная линия"],
  ["opred", "Определение", "волнистая линия"],
  ["dop", "Дополнение", "пунктир"],
  ["obst", "Обстоятельство", "точка-тире"],
] as const;

export const MORPH: Record<string, [string, Array<[string, string]>]> = {
  spr: ["Спряжение", [["I", "I спр."], ["II", "II спр."], ["raz", "разноспр."]]],
  lico: ["Лицо", [["1", "1 л."], ["2", "2 л."], ["3", "3 л."]]],
  chislo: ["Число", [["ed", "ед. ч."], ["mn", "мн. ч."]]],
  vremya: ["Время", [["nast", "наст."], ["prosh", "прош."], ["bud", "буд."]]],
  zalog: ["Залог", [["deistv", "действ."], ["strad", "страд."]]],
  forma: ["Форма", [["poln", "полн."], ["krat", "кратк."]]],
  vid: ["Вид", [["sov", "сов."], ["nesov", "несов."]]],
  suff: [
    "Суффикс",
    [["en", "-ен-"], ["n", "-н-"], ["onn", "-онн-"], ["enn", "-енн-"], ["an", "-ан-/-ян-"], ["in", "-ин-"]],
  ],
};

export const MORPH_FOR: Record<string, string[]> = {
  glag: ["spr", "lico", "chislo", "vremya", "vid"],
  prich: ["zalog", "vremya", "vid", "forma", "suff"],
  pril: ["forma", "suff"],
  deepr: ["vid"],
  sush: ["chislo"],
};

export const GROUPS = [
  ["hl-y", "Янтарный маркер", "mark"],
  ["hl-g", "Изумрудный маркер", "mark"],
  ["hl-b", "Синий маркер", "mark"],
  ["hl-p", "Фиолетовый маркер", "mark"],
  ["c-prich", "Причастный оборот", "c"],
  ["c-deepr", "Деепричастный оборот", "c"],
  ["c-vvod", "Вводное слово", "c"],
  ["c-obr", "Обращение", "c"],
  ["c-odn", "Однородные члены", "c"],
  ["c-osn", "Грамматическая основа", "c"],
  ["c-main", "Главная часть [ ]", "b"],
  ["c-sub", "Придаточная часть ( )", "b"],
  ["c-part", "Часть сложного [ ]", "b"],
] as const;

export const BR: Record<string, [string, string]> = {
  "c-main": ["[", "]"],
  "c-part": ["[", "]"],
  "c-sub": ["(", ")"],
  "c-vvod": ["⟨", "⟩"],
  "c-obr": ["⟨", "⟩"],
};

export const GROUP_NAME = Object.fromEntries(GROUPS.map((g) => [g[0], g[1]]));
export const LETTERS_RU = "АБВГДЕЖЗИК";
export const VOWEL_RE = /[аеёиоуыэюя]/i;

const KEY_TO_LETTER: Record<string, string> = {
  w: "ц", e: "у", r: "к", t: "е", y: "н", u: "г", i: "ш", o: "щ", p: "з", "[": "х", "]": "ъ", "'": "э",
  a: "ф", s: "ы", d: "в", f: "а", g: "п", h: "р", j: "о", k: "л", l: "д", ";": "ж",
  z: "я", x: "ч", c: "с", v: "м", b: "и", n: "т", m: "ь", ",": "б", ".": "ю",
};

export function keyToLetter(key: string): string | null {
  const k = String(key).toLowerCase();
  if (/[а-яё]/.test(k)) return k === "ё" ? "е" : k;
  return KEY_TO_LETTER[k] || null;
}

export const QUICK_MARKS_BY_N: Record<number, string[]> = {
  16: ["c-osn", "c-odn"],
  17: ["c-prich", "c-deepr"],
  18: ["c-vvod", "c-obr"],
  19: ["c-main", "c-sub"],
  20: ["c-osn", "c-sub"],
  21: ["c-osn", "c-odn"],
};

export const SHORT_MARK_LABELS: Record<string, string> = {
  "c-osn": "Основа",
  "c-odn": "Однородные",
  "c-prich": "Прич. оборот",
  "c-deepr": "Дееприч. оборот",
  "c-vvod": "Вводное",
  "c-obr": "Обращение",
  "c-main": "Главная [ ]",
  "c-sub": "Придаточная ( )",
};

export const TASK_TIPS: Record<number, string> = {
  4: "Включите «Ударение», чтобы отметить ударную гласную прямо в слове. Номера строк собирают ответ автоматически.",
  8: "Выберите пункт слева, затем нажмите номер предложения справа (или клавишу 1–9). Нажмите на линию, чтобы удалить связь.",
  15: "Нажимайте на пропуски (1), (2)… и выбирайте Н или НН — ответ соберётся сам.",
  16: "Нажимайте на промежутки между словами, чтобы расставить знаки препинания. Номера строк собирают ответ.",
  21: "Отмечайте номера предложений с одинаковым правилом. Над словами можно подписывать причину постановки знака.",
  22: "Соедините фрагменты слева с приёмами справа линиями или быстрыми кнопками.",
  26: "Выберите номер предложения — рядом появится предыдущее предложение для удобного сравнения.",
  27: "Выделяйте фрагменты текста или жмите на закладку у номера предложения, чтобы добавить цитаты в план сочинения.",
};

export const ESSAY_CHECKS = [
  ["position", "Сформулировал позицию автора"],
  ["examples", "Привёл и пояснил два примера-иллюстрации из текста"],
  ["link", "Указал и пояснил смысловую связь между примерами"],
  ["opinion", "Обосновал собственное отношение к позиции автора"],
  ["read", "Перечитал текст и проверил грамотность (не менее 150 слов)"],
] as const;

export function wordScope(id: string): string {
  if (id.startsWith("M")) return id.slice(0, id.indexOf("-"));
  if (id.startsWith("P")) return "P";
  return "";
}

export function rightNum(text: string, i: number): string {
  const m = String(text).match(/^\s*(\d+)\)/);
  return m ? m[1] : String(i + 1);
}

export function leftLetter(text: string, i: number): string {
  const m = String(text).match(/^\s*([А-ЯЁ])\)/);
  return m ? m[1] : LETTERS_RU[i] || String(i + 1);
}

export function pluralPara(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "абзац";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "абзаца";
  return "абзацев";
}

export function pluralWords(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "слово";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "слова";
  return "слов";
}

export function clampPopoverPos(rect: DOMRect, width = 320, height = 280) {
  const margin = 12;
  const left = Math.max(
    margin,
    Math.min(window.innerWidth - width - margin, rect.left + rect.width / 2 - width / 2),
  );
  const belowTop = rect.bottom + 8;
  const aboveTop = rect.top - height - 8;
  const top =
    belowTop + height <= window.innerHeight - margin ? belowTop : Math.max(margin, aboveTop);
  return { left, top };
}

export function gapDisplay(gp: GapDef, v: string | undefined): string {
  if (v == null) return gp.kind === "join" ? "◦" : gp.kind === "nn" ? "н?" : "..";
  if (gp.kind === "join") return v === "" ? "‿" : v === " " ? "␣" : "-";
  if (v === "_") return "∅";
  return v;
}

export function wordLabel(ann?: WordAnnotation): string {
  if (!ann) return "";
  const parts: string[] = [];
  if (ann.pos) parts.push(POS.find((p) => p[0] === ann.pos)?.[1] || "");
  if (ann.morph) {
    for (const k of Object.keys(MORPH)) {
      if (ann.morph[k]) {
        const found = MORPH[k][1].find((x) => x[0] === ann.morph?.[k])?.[1];
        if (found) parts.push(found);
      }
    }
  }
  if (ann.note) parts.push(ann.note.length > 18 ? `${ann.note.slice(0, 17)}…` : ann.note);
  return parts.filter(Boolean).join(" ");
}
