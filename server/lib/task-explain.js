// Минимальный разбор для заданий каталога, у которых нет авторского
// explanation. Используется при показе ответа в банке, нарешке и проверке.
// Ничего не выдумывает: берёт правила задания/номера и перечисляет варианты.

import russianRules from '../../shared/subjects/russian-rules.js';
import mathProfilRules from '../../shared/subjects/math-profil-rules.js';
import informaticsRules from '../../shared/subjects/informatics-rules.js';
import { rows } from '../../tools/content/text.mjs';

const RULES_BY_SUBJECT = {
  russian: russianRules,
  'math-profil': mathProfilRules,
  informatics: informaticsRules,
};

function indexesFor(subject) {
  const list = RULES_BY_SUBJECT[subject] || (subject ? [] : russianRules);
  return {
    byKey: Object.fromEntries(list.map((r) => [r.key, r])),
    byN: Object.fromEntries(list.map((r) => [r.n, r])),
  };
}
const cache = new Map();
function idx(subject) {
  if (!cache.has(subject)) cache.set(subject, indexesFor(subject));
  return cache.get(subject);
}

/** Тексты правил, релевантных заданию: сначала привязанные ключи, затем первое правило номера. */
export function ruleTextsFor(t) {
  const { byKey, byN } = idx(t.subject || 'russian');
  const out = [];
  for (const k of t.rules || []) {
    const r = byKey[k];
    if (r && !out.includes(r.text)) out.push(r.text);
  }
  if (!out.length && t.n != null) {
    const r = byN[t.n];
    if (r) out.push(r.text);
  }
  return out;
}

/**
 * Гарантирует, что у задания есть текст разбора.
 * Авторское explanation приоритетно; иначе собираем правило + варианты + ответ.
 */
export function explainTask(t) {
  const own = String(t.explanation || '').trim();
  if (own) return own;
  if (t.answerType === 'essay') return 'Сочинение проверяется вручную по критериям.';
  const parts = [];
  const hint = ruleTextsFor(t)[0];
  if (hint) parts.push(`**Правило.** ${hint}`);
  const rs = rows(t.body);
  if (rs.length >= 2) {
    parts.push(`**Варианты.**\n\n${rs.map((r) => `${r.n}) ${r.text}`).join('\n')}`);
  }
  const answer = String(t.answer || '').trim();
  if (answer) parts.push(`**Ответ:** ${answer}`);
  return parts.join('\n\n');
}
