// Реестр инструментов движка. Предмет подключает только разрешённые id в subject.tools.
// kind используется клиентом для выбора реализации; examAllowed=false — только тренировка.

export const TOOL_REGISTRY = {
  // Русский язык / текстовые инструменты
  stress: { id: 'stress', label: 'Ударения', icon: 'А', kind: 'markup', examAllowed: true },
  nn: { id: 'nn', label: 'Н/НН', icon: 'НН', kind: 'markup', examAllowed: true },
  join: { id: 'join', label: 'Слитно/раздельно', icon: 'С/Р', kind: 'markup', examAllowed: true },
  brush: { id: 'brush', label: 'Кисть', icon: '✎', kind: 'drawing', examAllowed: true },
  drawing: { id: 'drawing', label: 'Построения', icon: '⬡', kind: 'geometry', examAllowed: true },
  matching: { id: 'matching', label: 'Соотнесение', icon: '⇄', kind: 'matching', examAllowed: true },
  pencil: { id: 'pencil', label: 'Карандаш', icon: '✏', kind: 'drawing', examAllowed: true },

  // Информатика
  codeEditor: { id: 'codeEditor', label: 'Редактор кода', icon: '⌘', kind: 'code', examAllowed: true, languages: ['python'] },
  truthTable: { id: 'truthTable', label: 'Таблица истинности', icon: '⊤', kind: 'logic', examAllowed: true },
  graphCanvas: { id: 'graphCanvas', label: 'Граф', icon: '◌', kind: 'graph', examAllowed: true },
  stringEditor: { id: 'stringEditor', label: 'Редактор строк', icon: 'Aa', kind: 'text', examAllowed: true },
  turtle: { id: 'turtle', label: 'Черепашка', icon: '🐢', kind: 'canvas', examAllowed: true },
  miniTable: { id: 'miniTable', label: 'Мини-таблица', icon: '▦', kind: 'table', examAllowed: true },
  gameTree: { id: 'gameTree', label: 'Игровое дерево', icon: '⑂', kind: 'game', examAllowed: true },
  fileTask: { id: 'fileTask', label: 'Файл задания', icon: '⎙', kind: 'file', examAllowed: true },
  ipMask: { id: 'ipMask', label: 'IP и маска', icon: '⌁', kind: 'network', examAllowed: true },
  numberBase: { id: 'numberBase', label: 'Системы счисления', icon: '#', kind: 'numeric', examAllowed: true },
  dpTable: { id: 'dpTable', label: 'Таблица ДП', icon: '⌗', kind: 'table', examAllowed: true },
  processGraph: { id: 'processGraph', label: 'Граф процессов', icon: '⇉', kind: 'graph', examAllowed: true },
  recursionTree: { id: 'recursionTree', label: 'Дерево рекурсии', icon: '⑂', kind: 'tree', examAllowed: true },

  // Математика/физика/химия/биология/общество
  formula: { id: 'formula', label: 'Формулы', icon: '∑', kind: 'formula', examAllowed: true },
  graphPlot: { id: 'graphPlot', label: 'График', icon: '⌇', kind: 'plot', examAllowed: true },
  unitConverter: { id: 'unitConverter', label: 'Перевод единиц', icon: '⇄', kind: 'units', examAllowed: true },
  calculator: { id: 'calculator', label: 'Калькулятор', icon: 'calc', kind: 'calculator', examAllowed: true },
  periodicTable: { id: 'periodicTable', label: 'Таблица Менделеева', icon: '⚛', kind: 'reference', examAllowed: true },
  punnette: { id: 'punnette', label: 'Решётка Пеннета', icon: '✛', kind: 'genetics', examAllowed: true },
  supplyDemand: { id: 'supplyDemand', label: 'Спрос и предложение', icon: '⇅', kind: 'chart', examAllowed: true },
  mapSvg: { id: 'mapSvg', label: 'Карта', icon: '⌖', kind: 'map', examAllowed: true },
  timeline: { id: 'timeline', label: 'Хронология', icon: '⧗', kind: 'timeline', examAllowed: true },
  audioPlayer: { id: 'audioPlayer', label: 'Аудирование', icon: '♪', kind: 'audio', examAllowed: true },
  recorder: { id: 'recorder', label: 'Запись ответа', icon: '◉', kind: 'audio', examAllowed: true },
};

export function toolById(id) {
  return TOOL_REGISTRY[id] || null;
}

function normalizeToolIds(input) {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : input.tools;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id) => TOOL_REGISTRY[id]).map(String))];
}

/**
 * Разрешённые инструменты для предмета/задания.
 * @param {object|string[]|null} subjectOrTools subject object, slug-less {tools:[...]} or array of ids
 */
export function toolsFor(subjectOrTools) {
  return normalizeToolIds(subjectOrTools).map((id) => ({ ...TOOL_REGISTRY[id] }));
}

export function toolIdsFor(subjectOrTools) {
  return normalizeToolIds(subjectOrTools);
}
