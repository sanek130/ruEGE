// Валидаторы формы ответа. Проверяют формат до/независимо от проверки правильности.
// subject.validators может переопределять по answerType или по номеру задания.

const clean = (v) => String(v ?? '').trim();

export const ANSWER_FORMS = {
  digits: { label: 'Число/цифры', pattern: /^[0-9]+$/, normalize: (v) => clean(v).replace(/\D/g, '') },
  sequence: { label: 'Последовательность', pattern: /^[0-9\-–—,;\s]+$/, normalize: (v) => clean(v).replace(/[^0-9\-–—]/g, '') },
  word: { label: 'Слово/фраза', normalize: (v) => clean(v) },
  essay: { label: 'Развёрнутый ответ', normalize: (v) => clean(v) },
  integer: { label: 'Целое число', pattern: /^-?\d+$/, normalize: (v) => clean(v).replace(',', '.'), integer: true },
  decimal: { label: 'Десятичное число', pattern: /^-?\d+(?:[.,]\d+)?$/, normalize: (v) => clean(v).replace(',', '.') },
  formula: { label: 'Формула', normalize: (v) => clean(v) },
  code: { label: 'Код/программа', normalize: (v) => clean(v) },
  stdout: { label: 'Вывод программы', normalize: (v) => clean(v) },
  text: { label: 'Текст', normalize: (v) => clean(v) },
  truthTable: { label: 'Таблица истинности', normalize: (v) => clean(v) },
  dpTable: { label: 'Таблица ДП', normalize: (v) => clean(v) },
  gameTree: { label: 'Игровое дерево', normalize: (v) => clean(v) },
  file: { label: 'Файл', normalize: (v) => clean(v) },
};

function formFor(subject, task) {
  const validators = subject?.validators || {};
  const n = Number(task?.n);
  const answerType = task?.answerType || task?.answer || 'digits';
  const byTask = validators[String(n)] || validators[answerType] || validators.default;
  if (typeof byTask === 'string' && ANSWER_FORMS[byTask]) return ANSWER_FORMS[byTask];
  if (byTask?.form && ANSWER_FORMS[byTask.form]) return { ...ANSWER_FORMS[byTask.form], ...byTask };
  return ANSWER_FORMS[answerType] || ANSWER_FORMS.digits;
}

export function normalizeAnswer(subject, task, value) {
  const form = formFor(subject, task);
  return form.normalize(value);
}

export function validateAnswerForm(subject, task, value) {
  const form = formFor(subject, task);
  const raw = clean(value);
  if (!raw) return { ok: false, empty: true, message: 'Ответ не введён' };
  const normalized = form.normalize(raw);
  if (form.pattern && !form.pattern.test(normalized)) {
    return { ok: false, empty: false, normalized, message: `Неверный формат: ожидается «${form.label}»` };
  }
  if (form.integer && !/^-?\d+$/.test(normalized)) {
    return { ok: false, empty: false, normalized, message: 'Нужно целое число' };
  }
  return { ok: true, empty: false, normalized, form: form.label };
}
