// shared/engine/multi-subject-tools.js
// Плюшки (tools) по предметам и типам заданий — детальный реестр
// Статус: ПОЛНЫЙ КАРКАС
// TODO для слабой модели: реализовать React-компоненты для каждого инструмента
//   Компоненты → client/src/components/engine/tools/<id>.tsx

export const MULTI_SUBJECT_TOOLS = {

  // ═══════════════════════════════════════════════════════════════════════════
  // РУССКИЙ ЯЗЫК
  // ═══════════════════════════════════════════════════════════════════════════

  'rule-popup': {
    id: 'rule-popup',
    label: 'Правило',
    icon: '📖',
    subject: 'russian',
    trigger: 'any',  // все задания русского
    description: 'Клик по орфограмме → всплывает правило с примерами',
    examAllowed: true,
    persistState: false,
    affectsStats: true,  // учитель видит сколько раз открывали правило
    statKey: 'rules_opened',
    // TODO: компонент уже есть как RuleModal.tsx в prototypes/ege-study/
    component: 'RuleModal',
  },

  'stress-dict': {
    id: 'stress-dict',
    label: 'Словарь ударений',
    icon: '′',
    subject: 'russian',
    trigger: { n: 4 },  // только задание 4
    description: 'Встроенный словарь ударений/паронимов с поиском',
    examAllowed: true,
    persistState: false,
    affectsStats: true,
    statKey: 'stress_dict_opened',
    // TODO: реализовать компонент StressDict.tsx
    // Данные: shared/subjects/russian-rules.js → udarenie-*
    component: 'StressDict',
  },

  'morph-highlight': {
    id: 'morph-highlight',
    label: 'Морфемный разбор',
    icon: '◑',
    subject: 'russian',
    trigger: { n: [9, 10, 11, 12] }, // корни, приставки, суффиксы, окончания
    description: 'Выдели слово → подсветка приставки/корня/суффикса/окончания',
    examAllowed: true,
    persistState: true,  // сохранять выделение между попытками
    affectsStats: false,
    // TODO: MorphHighlight.tsx — API: POST /api/morph { word } → { parts }
    component: 'MorphHighlight',
  },

  'error-finder': {
    id: 'error-finder',
    label: 'Найди ошибки',
    icon: '🔍',
    subject: 'russian',
    trigger: { n: [13, 14, 15] }, // НЕ/НИ, слитно/раздельно, НН
    description: 'Тренажёр: найди все ошибки в тексте с постепенной подсветкой',
    examAllowed: false,  // только тренировка
    persistState: true,
    affectsStats: true,
    statKey: 'error_finder_used',
    component: 'ErrorFinder',
  },

  'essay-helper': {
    id: 'essay-helper',
    label: 'Шаблоны сочинения',
    icon: '📝',
    subject: 'russian',
    trigger: { n: 27 },
    description: 'Счётчик слов + клише по критериям К1-К12 + структура сочинения',
    examAllowed: true,  // в пробнике тоже разрешён (спорно — уточнить)
    persistState: true,
    affectsStats: true,
    statKey: 'essay_helper_used',
    // TODO: EssayHelper.tsx — debounce счётчик слов + раскрывающиеся клише
    component: 'EssayHelper',
  },

  'word-spoiler': {
    id: 'word-spoiler',
    label: 'Значение слова',
    icon: '👁',
    subject: 'russian',
    trigger: { n: [2, 5, 25] }, // лексический анализ, паронимы, синонимы
    description: 'Режим «закрыть переводом»: спойлер значения слова',
    examAllowed: false,
    persistState: false,
    affectsStats: false,
    component: 'WordSpoiler',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // МАТЕМАТИКА ПРОФИЛЬ
  // ═══════════════════════════════════════════════════════════════════════════

  'param-slider': {
    id: 'param-slider',
    label: 'Ползунок параметра',
    icon: '⇐⇒',
    subject: 'math-profil',
    trigger: { n: [8, 11, 18] }, // графики, параметры
    description: 'Тянешь ползунок a → парабола/экспонента едет',
    examAllowed: false,
    persistState: true,
    affectsStats: false,
    // TODO: ParamSlider.tsx — использует assets.formula.interactive[]
    // Библиотека: Desmos API или custom SVG via d3.js
    component: 'ParamSlider',
  },

  'step-solver': {
    id: 'step-solver',
    label: 'Шаг решения',
    icon: '→',
    subject: 'math-profil',
    trigger: { n: [1, 3, 6, 7, 12] }, // стандартные вычислительные
    description: 'Показать следующий шаг решения (3 уровня: намёк → схема → полное)',
    examAllowed: false,
    persistState: true,
    affectsStats: true,
    statKey: 'hints_used',
    // TODO: StepSolver.tsx — читает solutions[0].body, показывает построчно
    component: 'StepSolver',
  },

  'geo-drawing': {
    id: 'geo-drawing',
    label: 'Чертёж',
    icon: '⬡',
    subject: 'math-profil',
    trigger: { n: [1, 3, 14, 17] }, // планиметрия, стереометрия
    description: 'Динамический чертёж: двигай точки → углы пересчитываются',
    examAllowed: true,
    persistState: true,
    affectsStats: false,
    // TODO: GeoDrawing.tsx — GeoGebra embed или JSXGraph
    // Рассмотреть: https://jsxgraph.org/ (лицензия LGPL)
    component: 'GeoDrawing',
  },

  'answer-checker': {
    id: 'answer-checker',
    label: 'Проверка формата',
    icon: '✓',
    subject: 'math-profil',
    trigger: { n: [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12] }, // часть 1
    description: 'Проверить ответ в любом формате: 2.5 = 2,5 = 5/2',
    examAllowed: true,
    persistState: false,
    affectsStats: false,
    // TODO: Уже частично есть в grading.normalize — нужен UI-индикатор
    component: 'AnswerFormatChecker',
  },

  'prob-tree': {
    id: 'prob-tree',
    label: 'Дерево вероятностей',
    icon: '⑂',
    subject: 'math-profil',
    trigger: { n: [4, 5] }, // вероятность
    description: 'Визуализатор дерева исходов с подписями вероятностей',
    examAllowed: false,
    persistState: true,
    affectsStats: false,
    component: 'ProbTree',
  },

  'hint-spoiler': {
    id: 'hint-spoiler',
    label: 'Подсказка',
    icon: '💡',
    subject: 'math-profil',
    trigger: { n: [13, 14, 15, 16, 17, 18, 19] }, // развёрнутые
    description: '3 уровня: намёк → схема → полное решение',
    examAllowed: false,
    persistState: true,
    affectsStats: true,
    statKey: 'hints_used',
    // TODO: HintSpoiler.tsx — читает task.hints[], раскрывает по клику
    component: 'HintSpoiler',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ИНФОРМАТИКА
  // ═══════════════════════════════════════════════════════════════════════════

  'interactive-graph': {
    id: 'interactive-graph',
    label: 'Граф',
    icon: '◌',
    subject: 'informatics',
    trigger: { n: [1, 20, 21, 22] }, // графы, игровое дерево, процессы
    description: 'Клик по рёбрам подсвечивает пути, счётчик найденных путей',
    examAllowed: true,
    persistState: true,
    affectsStats: true,
    statKey: 'graph_interactions',
    // TODO: InteractiveGraph.tsx — уже есть graphCanvas в TOOL_REGISTRY
    // Добавить: режим «выделение пути», счётчик
    component: 'InteractiveGraph',
  },

  'live-filter-table': {
    id: 'live-filter-table',
    label: 'Живой фильтр',
    icon: '▦',
    subject: 'informatics',
    trigger: { n: [2, 3] }, // таблицы истинности, БД
    description: 'Пересчёт таблицы при изменении фильтра + мини-полоса «сколько строк прошло»',
    examAllowed: true,
    persistState: true,
    affectsStats: false,
    // TODO: LiveFilterTable.tsx — фильтрует assets.tables[0].rows по условию
    component: 'LiveFilterTable',
  },

  'base-converter': {
    id: 'base-converter',
    label: 'Конвертер СС',
    icon: '#',
    subject: 'informatics',
    trigger: { n: [4, 5, 7, 11, 14] }, // СС, кодирование
    description: 'Пошаговый конвертер систем счисления с разбором по разрядам',
    examAllowed: true,
    persistState: false,
    affectsStats: false,
    // TODO: BaseConverter.tsx — уже есть numberBase в TOOL_REGISTRY
    // Добавить: пошаговый разбор деления/умножения
    component: 'BaseConverter',
  },

  'truth-table-builder': {
    id: 'truth-table-builder',
    label: 'Таблица истинности',
    icon: '⊤',
    subject: 'informatics',
    trigger: { n: [2, 15] }, // логика
    description: 'Конструктор ТИ с автоподсветкой противоречий',
    examAllowed: true,
    persistState: true,
    affectsStats: true,
    statKey: 'truth_table_builds',
    // TODO: TruthTableBuilder.tsx — уже есть truthTable в TOOL_REGISTRY
    // Добавить: режим «разобрать формулу» — показать вычисление по столбцам
    component: 'TruthTableBuilder',
  },

  'turtle-visualizer': {
    id: 'turtle-visualizer',
    label: 'Черепаха',
    icon: '🐢',
    subject: 'informatics',
    trigger: { n: 6 },
    description: 'Анимация команд Черепахи с трекером координат',
    examAllowed: true,
    persistState: false,
    affectsStats: false,
    // TODO: TurtleVisualizer.tsx — уже есть turtle в TOOL_REGISTRY
    // Добавить: пошаговая анимация, показ координат и направления
    component: 'TurtleVisualizer',
  },

  'fano-tree': {
    id: 'fano-tree',
    label: 'Дерево Фано',
    icon: '⑂',
    subject: 'informatics',
    trigger: { n: 4 }, // кодирование Фано
    description: 'Калькулятор мощности алфавита и дерево Фано по клику',
    examAllowed: true,
    persistState: true,
    affectsStats: false,
    component: 'FanoTree',
  },

  'ip-calculator': {
    id: 'ip-calculator',
    label: 'IP-маска',
    icon: '⌁',
    subject: 'informatics',
    trigger: { n: 13 }, // IP-адреса
    description: 'IP-маска калькулятор с побитовым разбором октетов',
    examAllowed: true,
    persistState: false,
    affectsStats: false,
    // TODO: IPCalculator.tsx — уже есть ipMask в TOOL_REGISTRY
    // Добавить: пошаговый AND по октетам с подсветкой
    component: 'IPCalculator',
  },

  'code-runner': {
    id: 'code-runner',
    label: 'Запуск кода',
    icon: '▶',
    subject: 'informatics',
    trigger: { n: [17, 24, 25, 26, 27] }, // задания с кодом
    description: 'Запуск Python кода + пошаговый дебаг-трейс по циклам',
    examAllowed: true, // в пробнике — с лимитом из runtime.limits.maxRuns
    persistState: true, // черновик кода сохраняется
    affectsStats: true,
    statKey: 'code_runs',
    // TODO: CodeEditorWidget.tsx — готов (нужна интеграция с sandbox runner)
    component: 'CodeEditorWidget',
  },

  'recursion-visualizer': {
    id: 'recursion-visualizer',
    label: 'Дерево рекурсии',
    icon: '⑂',
    subject: 'informatics',
    trigger: { n: [16, 23] }, // рекурсия, исполнитель
    description: 'Дерево вызовов F(n) с анимацией',
    examAllowed: false,
    persistState: false,
    affectsStats: false,
    // TODO: RecursionVisualizer.tsx — уже есть recursionTree в TOOL_REGISTRY
    component: 'RecursionVisualizer',
  },

  'game-tree': {
    id: 'game-tree',
    label: 'Игровое дерево',
    icon: '♟',
    subject: 'informatics',
    trigger: { n: [19, 20, 21] }, // игровые задачи
    description: 'Визуальное игровое дерево с анализом выигрышных позиций',
    examAllowed: true,
    persistState: true,
    affectsStats: true,
    statKey: 'game_tree_explored',
    component: 'GameTree',
  },

  'mt-visualizer': {
    id: 'mt-visualizer',
    label: 'МТ-трасса',
    icon: '⊢',
    subject: 'informatics',
    trigger: { n: 12 }, // машина Тьюринга
    description: 'Анимация состояний МТ и ленты, шаговое выполнение',
    examAllowed: true,
    persistState: false,
    affectsStats: false,
    component: 'MTVisualizer',
  },
};

/**
 * Получить инструменты для задания.
 * @param {string} subject
 * @param {number} n
 * @returns {object[]} список инструментов
 */
export function toolsForTask(subject, n) {
  return Object.values(MULTI_SUBJECT_TOOLS).filter((tool) => {
    if (tool.subject !== subject) return false;
    const { trigger } = tool;
    if (trigger === 'any') return true;
    if (typeof trigger === 'object') {
      if (trigger.n === undefined) return false;
      if (Array.isArray(trigger.n)) return trigger.n.includes(n);
      return trigger.n === n;
    }
    return false;
  });
}

/**
 * Инструменты, доступные в пробнике (examAllowed: true).
 */
export function examToolsForTask(subject, n) {
  return toolsForTask(subject, n).filter((t) => t.examAllowed);
}
