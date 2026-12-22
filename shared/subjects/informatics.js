// Каркас предмета «Информатика» (КЕГЭ/ЕГЭ). Контент заданий добавляется отдельным каталогом.
// Здесь уже зафиксированы: реестр инструментов, exam-policy, формы ответов и рубрики-заготовки.

import { informaticsTasks } from './informatics-tasks.js';

export const informatics = {
  slug: 'informatics',
  title: 'Информатика',
  exam: 'КЕГЭ',
  year: 2026,
  status: 'active', // активен: контент parser-bank reshai — драфтовый, не проверен вручную
  maxPrimary: 29,
  duration: 235,
  scale: Array.from({ length: 30 }, (_, i) => Math.max(0, Math.min(100, Math.round(i * 3.4)))),
  thresholds: { attestat: 6, vuz: 40 },
  taskCount: 27,
  tasks: informaticsTasks,
  tools: [
    'codeEditor', 'truthTable', 'graphCanvas', 'stringEditor', 'turtle', 'miniTable',
    'gameTree', 'fileTask', 'ipMask', 'numberBase', 'dpTable', 'processGraph', 'recursionTree',
  ],
  examPolicy: {
    timeLimit: 235,
    allowHints: false,
    allowRules: true,
    allowCalculator: false, // вместо калькулятора — REPL/редактор кода
    allowTextEditor: true,
    answerForm: 'code',
    tools: ['codeEditor', 'truthTable', 'graphCanvas', 'stringEditor', 'turtle', 'miniTable', 'gameTree', 'fileTask', 'ipMask', 'numberBase', 'dpTable', 'processGraph', 'recursionTree'],
  },
  validators: {
    default: 'integer',
    1: 'integer', 2: 'truthTable', 3: 'sequence', 4: 'integer', 5: 'code',
    6: 'integer', 7: 'integer', 8: 'integer', 9: 'stdout', 10: 'integer',
    11: 'integer', 12: 'integer', 13: 'integer', 14: 'integer', 15: 'truthTable',
    16: 'integer', 17: 'integer', 18: 'dpTable', 19: 'gameTree', 20: 'gameTree',
    21: 'gameTree', 22: 'integer', 23: 'integer', 24: 'integer', 25: 'integer',
    26: 'integer', 27: 'integer',
  },
  rubrics: {},
};

export default informatics;
