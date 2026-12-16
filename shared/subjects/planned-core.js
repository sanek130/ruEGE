// Каркасы основных предметов ЕГЭ для пробных заданий и будущего контента.
// Это не активные предметы: subjects остаётся russian, сюда попадают plannedSubjects.

const planned = (slug, title, exam, tools = [], answerForm = 'digits', taskCount = 20) => ({
  slug,
  title,
  exam,
  year: 2026,
  status: 'planned',
  maxPrimary: taskCount,
  duration: 180,
  scale: [],
  thresholds: {},
  taskCount,
  tasks: [],
  tools,
  examPolicy: { timeLimit: 180, allowHints: true, allowRules: true, allowCalculator: true, allowTextEditor: true, answerForm, tools },
  validators: { default: answerForm },
  rubrics: {},
});

export const plannedCore = {
  mathBasic: planned('math-basic', 'Математика · базовый уровень', 'ЕГЭ', ['formula', 'graphPlot', 'calculator'], 'decimal', 21),
  math: planned('math', 'Математика · профильный уровень', 'ЕГЭ', ['formula', 'graphPlot', 'unitConverter'], 'formula', 19),
  social: planned('social', 'Обществознание', 'ЕГЭ', ['supplyDemand', 'formula', 'calculator'], 'word', 28),
  history: planned('history', 'История', 'ЕГЭ', ['mapSvg', 'timeline', 'calculator'], 'digits', 21),
  physics: planned('physics', 'Физика', 'ЕГЭ', ['formula', 'graphPlot', 'unitConverter', 'calculator'], 'decimal', 26),
  chemistry: planned('chemistry', 'Химия', 'ЕГЭ', ['formula', 'miniTable', 'periodicTable', 'calculator'], 'integer', 34),
  biology: planned('biology', 'Биология', 'ЕГЭ', ['punnette', 'miniTable', 'formula', 'calculator'], 'integer', 28),
  geography: planned('geography', 'География', 'ЕГЭ', ['mapSvg', 'miniTable', 'calculator'], 'integer', 29),
  literature: planned('literature', 'Литература', 'ЕГЭ', ['formula', 'miniTable'], 'word', 16),
  english: planned('english', 'Английский язык', 'ЕГЭ', ['audioPlayer', 'recorder', 'formula'], 'digits', 44),
};
