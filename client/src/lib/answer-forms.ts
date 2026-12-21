import type { EngineTask } from './types';

export interface AnswerForm {
  key: string;
  label: string;
  multiline?: boolean;
  inputMode?: 'text' | 'numeric' | 'decimal';
  placeholder?: string;
  pattern?: RegExp;
  normalize: (value: string) => string;
}

const clean = (value: string) => String(value ?? '').trim();

export const ANSWER_FORMS: Record<string, AnswerForm> = {
  digits: { key: 'digits', label: 'Число или набор цифр', inputMode: 'numeric', normalize: (v) => clean(v).replace(/\D/g, '') },
  sequence: { key: 'sequence', label: 'Последовательность', inputMode: 'numeric', normalize: (v) => clean(v).replace(/[^0-9\-–—]/g, '') },
  word: { key: 'word', label: 'Слово или словосочетание', normalize: clean },
  essay: { key: 'essay', label: 'Развёрнутый ответ', multiline: true, normalize: clean },
  integer: { key: 'integer', label: 'Целое число', inputMode: 'numeric', pattern: /^-?\d+$/, normalize: (v) => clean(v).replace(',', '.') },
  decimal: { key: 'decimal', label: 'Десятичное число', inputMode: 'decimal', pattern: /^-?\d+(?:[.,]\d+)?$/, normalize: (v) => clean(v).replace(',', '.') },
  formula: { key: 'formula', label: 'Формула', multiline: true, normalize: clean },
  code: { key: 'code', label: 'Код или программа', multiline: true, normalize: clean },
  stdout: { key: 'stdout', label: 'Вывод программы', multiline: true, normalize: clean },
  text: { key: 'text', label: 'Текст', multiline: true, normalize: clean },
  truthTable: { key: 'truthTable', label: 'Таблица истинности', multiline: true, normalize: clean },
  dpTable: { key: 'dpTable', label: 'Таблица ДП', multiline: true, normalize: clean },
  gameTree: { key: 'gameTree', label: 'Игровое дерево', multiline: true, normalize: clean },
  file: { key: 'file', label: 'Файл', multiline: true, normalize: clean },
};

export function answerFormFor(task?: EngineTask | null): AnswerForm {
  // Ответ конкретного задания важнее политики экзамена: у math-profil
  // answerForm='mixed' (весь предмет), а answerType — точный формат ответа.
  const specific = task?.answerType;
  const key = (specific && ANSWER_FORMS[specific] ? specific : task?.examPolicy?.answerForm) || 'digits';
  return ANSWER_FORMS[key] || ANSWER_FORMS.digits;
}

export function validateAnswerForm(task: EngineTask | null | undefined, value: string) {
  const form = answerFormFor(task);
  const raw = clean(value);
  if (!raw) return { ok: false, empty: true, message: 'Ответ не введён', normalized: '' };
  const normalized = form.normalize(raw);
  if (form.pattern && !form.pattern.test(normalized)) return { ok: false, empty: false, normalized, message: `Нужен формат: ${form.label}` };
  if (form.key === 'integer' && !/^-?\d+$/.test(normalized)) return { ok: false, empty: false, normalized, message: 'Нужно целое число' };
  return { ok: true, empty: false, normalized, message: '' };
}
