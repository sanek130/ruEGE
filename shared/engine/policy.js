// Политика экзаменационного режима по предмету.
// Источник истины — спецификация/демоверсия; значения можно переопределять в subject.examPolicy.

export const DEFAULT_EXAM_POLICY = {
  timeLimit: 0,          // минуты, 0 — без жёсткого лимита
  allowHints: true,
  allowRules: true,
  allowCalculator: false,
  allowTextEditor: true,
  answerForm: 'digits',  // digits | sequence | word | essay | code | formula | multi
  tools: [],             // пусто = разрешены все subject.tools
};

export function examPolicy(subject) {
  const slug = typeof subject === 'string' ? subject : subject?.slug;
  const base = { ...DEFAULT_EXAM_POLICY, ...(subject?.examPolicy || {}) };
  if (Array.isArray(base.tools) && !base.tools.length) base.tools = null; // null = все инструменты предмета
  return { ...base, slug };
}

export function examAllowedTools(subject) {
  const policy = examPolicy(subject);
  const all = subject?.tools || [];
  const ids = policy.tools || all;
  return all.filter((id) => ids.includes(id));
}

export function canUseToolInExam(subject, toolId) {
  const policy = examPolicy(subject);
  if (policy.tools && !policy.tools.includes(toolId)) return false;
  return true;
}
