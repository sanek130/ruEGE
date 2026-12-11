// Минимальный разбор для заданий каталога, у которых нет авторского
// explanation. Используется при показе ответа в банке, нарешке и проверке.
// Ничего не выдумывает: берёт правила задания/номера и перечисляет варианты.

import rules from '../../shared/subjects/russian-rules.js';
import { rows } from '../../tools/content/text.mjs';

const ruleByKey = Object.fromEntries(rules.map((r) => [r.key, r]));
const firstRuleByN = Object.fromEntries(rules.map((r) => [r.n, r]));

/** Тексты правил, релевантных заданию: сначала привязанные ключи, затем первое правило номера. */
export function ruleTextsFor(t) {
  const out = [];
  for (const k of t.rules || []) {
    const r = ruleByKey[k];
    if (r && !out.includes(r.text)) out.push(r.text);
  }
  if (!out.length && t.n != null) {
    const r = firstRuleByN[t.n];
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
