// Реконструкция ответов. Решатели по номерам возвращают:
//   { answer, answerStatus: 'ok' | 'draft', explanation, confidence }
// 'ok'   — ответ получен детерминированно и проверяется тем же парсером;
// 'draft' — ответ не выводится надёжно из теории, задание уходит в «спорные».

import { rows } from './text.mjs';
import { buildStressDict, buildMinimumDict, stressIndex, stressKey } from './stresses.mjs';
import { isWord } from './spell.mjs';
import { nGaps } from './neni.mjs';
import rules from '../../shared/subjects/russian-rules.js';

const ruleTitle = Object.fromEntries(rules.map((r) => [r.key, r.title]));
const ruleText = Object.fromEntries(rules.map((r) => [r.key, r.text]));

const ROW_LABEL = (n) => `${n})`;

/** Скелет разбора всех вариантов: почему подходит / не подходит. */
function optionReview(t, verdicts) {
  const rs = rows(t.body);
  if (!rs.length) return '';
  const lines = rs.map((r, i) => {
    const v = verdicts ? verdicts[i] : null;
    const tag = v === 'ok' ? 'подходит' : v === 'bad' ? 'не подходит' : 'проверьте по правилу';
    return `${ROW_LABEL(r.n)} **${tag}** — ${r.text}`;
  });
  return lines.join('\n');
}

function ruleHint(n) {
  const key = {
    1: 'svyaz-soyuzy', 2: 'leks-mnogoznach', 3: 'stili', 4: 'udarenie', 5: 'paronimy',
    6: 'leksicheskaya-sochetaemost', 7: 'morfologicheskie-normy', 8: 'sintaksicheskie-normy',
    9: 'pravopisanie-korney', 10: 'pristavki-razdelitelnye-znaki', 11: 'suffiksy', 12: 'okonchaniya',
    13: 'ne-ni', 14: 'slitno-defis-razdelno', 15: 'n-nn', 16: 'odnorodnye', 17: 'obosoblenie',
    18: 'vvodnye-obrashcheniya', 19: 'slozhnoe-predlozhenie', 20: 'slozhnoe-raznye-svyazi',
    21: 'punktuacionnyy-analiz', 22: 'sredstva-vyrazitelnosti', 23: 'soderzhanie-teksta',
    24: 'glavnaya-informaciya', 25: 'frazeologizmy-leksika', 26: 'sredstva-svyazi',
  }[n];
  return key && ruleText[key] ? ruleText[key] : '';
}

// ---------- Задание 4: ударение ----------
// В строке варианта может стоять пояснение в скобках — до слова: «(лиса) ловкА»,
// или после: «дОверху (наречие)». Для словаря берём только само слово.
function stressWord(text) {
  return String(text)
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .replace(/[.,;]+$/, '');
}

function solve4(t, dict) {
  const rs = rows(t.body);
  if (!rs.length) return null;
  const minimum = buildMinimumDict();

  // Вердикт по варианту. Источников два: моя ручная выверка (минимум) и
  // таблицы теории. Если они расходятся — это не решается автоматом.
  const check = rs.map((r) => {
    const w = stressWord(r.text);
    const k = stressKey(w);
    const mine = minimum.get(k);
    const th = dict.get(k);
    if (!mine && !th) return { w, verdict: '?', reason: 'слово не входит в орфоэпический минимум' };
    if (mine && th && mine.idx !== th.idx) {
      return { w, verdict: '!', reason: `источники расходятся: минимум «${mine.form}», теория «${th.form}»` };
    }
    const norm = mine || th;
    return { w, verdict: stressIndex(w) === norm.idx ? 'ok' : 'bad', form: norm.form };
  });
  const verdicts = check.map((c) => c.verdict);

  const singleWrong = /НЕВЕРНО|ошибка в постановке ударения/i.test(t.instruction) || t._mode === 'single-wrong';
  const bad = verdicts.filter((v) => v === 'bad').length;
  const unsure = verdicts.filter((v) => v === '?' || v === '!').length;

  let answer = null;
  let problem = null;
  if (unsure) {
    problem = check.filter((c) => c.verdict === '?' || c.verdict === '!')
      .map((c) => `«${c.w}» — ${c.reason}`).join('; ');
  } else if (singleWrong) {
    if (bad === 1) answer = String(rs[verdicts.indexOf('bad')].n);
    else problem = `неверно выделено ${bad} варианта(ов) из 5, а задание требует ровно один — источник противоречив`;
  } else if (bad === 0) {
    problem = 'все пять вариантов даны верно, верного ответа у задания нет — источник противоречив';
  } else {
    answer = rs.filter((_, i) => verdicts[i] === 'ok').map((r) => r.n).join('');
  }

  const show = check.map((c, i) => {
    const n = ROW_LABEL(rs[i].n);
    if (c.verdict === 'ok') {
      return c.form.toLowerCase() === c.w.toLowerCase()
        ? `${n} «${rs[i].text}» — верно: ударение на выделенной гласной.`
        : `${n} «${rs[i].text}» — верно, норма «${c.form}».`;
    }
    if (c.verdict === 'bad') {
      return `${n} «${rs[i].text}» — неверно, ударение падает не на ту гласную: правильно «${c.form}».`;
    }
    return `${n} «${rs[i].text}» — ${c.reason}.`;
  });

  const head = singleWrong
    ? '**Орфоэпический разбор: в каком варианте ударение поставлено неверно.**'
    : '**Орфоэпический разбор: какие варианты даны верно.**';
  const tail = answer
    ? `\n\n**Ответ: ${answer}.**`
    : `\n\n_Задание отмечено как спорное: ${problem}._`;
  const explanation = `${head}\n\n${show.join('\n')}${tail}`;

  if (answer) return { answer, answerStatus: 'ok', explanation, confidence: 'high' };
  return { answer: '', answerStatus: 'draft', explanation, confidence: 'low' };
}

// ---------- Задание 15: Н/НН по разобранным правилам ----------
function solve15(t) {
  const gaps = nGaps(t.body);
  if (gaps.length < 2) return null;
  const wantNN = /пишется НН/i.test(t.instruction);
  const want = wantNN ? 'нн' : 'н';
  const unsure = gaps.filter((g) => !g.norm);
  const answer = unsure.length ? null : gaps.filter((g) => g.norm === want).map((g) => g.idx).join('');

  const show = gaps.map((g) => {
    const word = g.before + (g.norm === 'нн' ? 'нн' : g.norm === 'н' ? 'н' : '??') + g.after;
    if (!g.norm) return `(${g.idx}) ${g.before}??${g.after} — слово не разобрано, нужна ручная проверка.`;
    const hit = g.norm === want ? ' — **подходит**' : '';
    return `(${g.idx}) **${word}** — пишем ${g.norm === 'нн' ? 'НН' : 'Н'}${hit}.`;
  });

  const head = wantNN
    ? '**Ищем НН.** Разбираем каждое слово по правилам статьи «Н и НН».'
    : '**Ищем одну Н.** Разбираем каждое слово по правилам статьи «Н и НН».';
  const tail = answer
    ? `\n\n**Ответ: ${answer}.**`
    : `\n\n_Задание отмечено как спорное: ${unsure.map((g) => g.before + '??' + g.after).join(', ')}._`;
  const explanation = `${head}\n\n${show.join('\n')}${tail}`;

  if (answer) return { answer, answerStatus: 'ok', explanation, confidence: 'high' };
  return { answer: '', answerStatus: 'draft', explanation, confidence: 'low' };
}

// ---------- Универсальный draft-разбор ----------
function draftExplanation(t) {
  const hint = ruleHint(t.n);
  const review = optionReview(t);
  const parts = [];
  if (hint) parts.push(`**Правило.** ${hint}`);
  if (review) parts.push(`**По вариантам.**\n\n${review}`);
  parts.push('_Ответ не выведен детерминированно: задание отнесено к спорным для ручной проверки._');
  return parts.join('\n\n');
}

const OK = (answer, explanation, confidence = 'high') => ({ answer, answerStatus: 'ok', explanation, confidence });
const DRAFT = (t) => ({ answer: '', answerStatus: 'draft', explanation: draftExplanation(t), confidence: 'low' });

/**
 * Главный вход: задача (после нормализации) → {answer, answerStatus, explanation, confidence}.
 * @param {object} t task
 * @param {{stress: Map}} dicts
 */
export function solveTask(t, dicts) {
  if (t._blocked) return DRAFT(t);
  if (t.answerType === 'essay') return { answer: '', answerStatus: 'ok', explanation: 'Сочинение проверяется вручную по критериям.', confidence: 'n/a' };
  if (t.n === 4) {
    const r = solve4(t, dicts.stress);
    if (r) return r;
  }
  if (t.n === 15) {
    const r = solve15(t);
    if (r && r.answerStatus === 'ok') return r;
    if (r) return { ...r, explanation: r.explanation + '\n\n' + draftExplanation(t) };
  }
  return DRAFT(t);
}

export { buildStressDict };
