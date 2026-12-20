// shared/engine/editor-profiles.js
// Профили редактора по предметам и типам заданий
// Статус: АРХИТЕКТУРНЫЙ КАРКАС
//
// TODO для слабой модели:
//   1. Добавить import в client/src/pages/[редактор заданий].tsx
//   2. Реализовать виджеты из widgets[] — каждый виджет = React-компонент
//   3. Подключить validations[] к кнопке «Сохранить» в редакторе

// Возможные виджеты редактора (id → React-компонент)
// TODO: создать компоненты в client/src/components/editor/widgets/
export const EDITOR_WIDGETS = {
  // Общие
  'body-editor':      'Редактор условия (rich text / Markdown)',
  'answer-editor':    'Поле ответа + answerVariants',
  'difficulty-picker':'Выбор сложности 1-3',
  'rules-picker':     'Выбор правил из реестра',
  'hints-editor':     'Редактор 3-уровневых подсказок',
  'explanation-editor':'Редактор объяснения',
  'solutions-editor': 'Редактор эталонных решений',
  'visibility-picker':'Видимость (public/unlisted/private)',

  // Русский язык
  'gap-constructor':  'Конструктор пропусков (выделить слово → задать варианты → выбрать правильный)',
  'orfogram-editor':  'Редактор орфограмм (клик по букве → тип правила)',
  'table-rules-editor':'Редактор таблиц правил-исключений',
  'essay-criteria':   'Редактор критериев сочинения (К1-К12 + счётчик слов)',
  'passage-editor':   'Редактор общего текста пассажа',
  'matching-editor':  'Редактор пар соответствий (А↔3, Б↔1...)',
  'word-count':       'Счётчик слов (живой)',

  // Математика
  'latex-editor':     'LaTeX/WYSIWYG редактор формул',
  'graph-constructor':'Конструктор графиков функций (формула → интерактивный график)',
  'param-generator':  'Генератор вариантов числовых параметров (шаблон + диапазон → N вариаций)',
  'drawing-editor':   'Редактор чертежей (SVG с размеченными элементами)',
  'multipart-editor': 'Редактор двухпунктового задания (а + б)',

  // Информатика
  'table-constructor':'Конструктор таблиц (строки/столбцы + загрузка XLSX)',
  'graph-editor':     'Редактор графа (кликай вершины → рёбра)',
  'code-editor-adv':  'Редактор кода с проверкой синтаксиса',
  'test-cases-editor':'Конструктор тест-кейсов stdin/stdout',
  'file-uploader':    'Загрузка файлов задания (xlsx, txt)',
  'mt-table-editor':  'Редактор таблицы МТ',
};

// ── Профили по предметам и типам ─────────────────────────────────────────────

export const EDITOR_PROFILES = {
  russian: {
    // Все задания русского — общий базовый набор
    _default: {
      widgets: ['body-editor', 'answer-editor', 'difficulty-picker', 'rules-picker', 'hints-editor', 'explanation-editor', 'solutions-editor'],
      validations: [
        { id: 'answer-not-empty', label: 'Ответ заполнен', script: 'check-answer-exists' },
        { id: 'rule-exists', label: 'Хотя бы одно правило указано', script: 'check-rules' },
      ],
      livePreview: true,
    },
    // Переопределения для конкретных номеров
    1: { widgets: ['passage-editor', 'gap-constructor', 'rules-picker', 'hints-editor'] },
    5: { widgets: ['body-editor', 'answer-editor', 'rules-picker', 'hints-editor'],
         note: 'Паронимы — слово-ответ, обязательно правило paronimy' },
    8: { widgets: ['matching-editor', 'rules-picker', 'hints-editor'],
         validations: [{ id: 'matching-complete', label: '5 пар заполнены', script: 'check-matching-5' }] },
    15: {
      widgets: ['body-editor', 'answer-editor', 'orfogram-editor', 'rules-picker'],
      note: 'Н/НН — разметка букв в тексте обязательна',
    },
    22: { widgets: ['matching-editor', 'rules-picker'] },
    27: {
      widgets: ['passage-editor', 'essay-criteria', 'word-count'],
      validations: [{ id: 'criteria-sum', label: 'Сумма баллов К1-К12 ≤ 25', script: 'check-essay-max' }],
      note: 'Сочинение — нет автопроверки, только рубрика',
    },
  },

  'math-profil': {
    _default: {
      widgets: ['latex-editor', 'answer-editor', 'difficulty-picker', 'hints-editor', 'solutions-editor'],
      validations: [
        { id: 'answer-numeric', label: 'Ответ — число или "essay"', script: 'check-numeric-answer' },
        { id: 'formula-valid', label: 'LaTeX компилируется', script: 'check-katex' },
      ],
      livePreview: true,
    },
    // Часть 1 (1–12)
    1: { widgets: ['body-editor', 'latex-editor', 'drawing-editor', 'answer-editor', 'hints-editor'] },
    8: {
      widgets: ['body-editor', 'graph-constructor', 'answer-editor'],
      note: 'Нужен график производной — использовать graph-constructor или загрузить SVG',
    },
    // Часть 2 (13–19) — развёрнутые решения
    13: {
      widgets: ['latex-editor', 'multipart-editor', 'solutions-editor'],
      validations: [
        { id: 'solution-exists', label: 'Есть хотя бы одно эталонное решение', script: 'check-solution' },
      ],
    },
    14: { widgets: ['latex-editor', 'drawing-editor', 'multipart-editor', 'solutions-editor'] },
    16: {
      widgets: ['body-editor', 'latex-editor', 'solutions-editor'],
      note: 'Экономическая задача — нет LaTeX в условии, только текст',
    },
    18: {
      widgets: ['latex-editor', 'graph-constructor', 'param-generator', 'solutions-editor'],
      note: 'Параметры — рекомендуется graph-constructor для визуализации',
    },
  },

  informatics: {
    _default: {
      widgets: ['body-editor', 'answer-editor', 'difficulty-picker', 'hints-editor'],
      livePreview: true,
    },
    1: {
      widgets: ['graph-editor', 'table-constructor', 'answer-editor'],
      validations: [{ id: 'graph-connected', label: 'Граф связен', script: 'check-graph-connected' }],
    },
    2: {
      widgets: ['body-editor', 'table-constructor', 'answer-editor'],
      note: 'Таблица истинности — columns должны совпадать с числом переменных формулы',
    },
    3: {
      widgets: ['body-editor', 'file-uploader', 'table-constructor', 'answer-editor'],
      validations: [{ id: 'file-attached', label: 'Файл БД загружен', script: 'check-file-exists' }],
    },
    6: {
      widgets: ['body-editor', 'code-editor-adv', 'answer-editor'],
      note: 'Черепаха — условие в тексте, нет файлов',
    },
    // Задания с кодом и файлами (9, 10, 17, 18, 24, 25, 26, 27)
    9: { widgets: ['body-editor', 'file-uploader', 'answer-editor'] },
    17: {
      widgets: ['body-editor', 'file-uploader', 'code-editor-adv', 'test-cases-editor'],
      validations: [
        { id: 'solution-passes-tests', label: 'Эталонное решение проходит все тесты', script: 'run-solution-tests' },
        // TODO: script 'run-solution-tests' вызывает /api/run через sandbox
      ],
    },
    19: { widgets: ['body-editor', 'answer-editor'], note: 'Игровая задача — нет файлов' },
    22: { widgets: ['body-editor', 'table-constructor', 'file-uploader', 'answer-editor'] },
    // Сложные задачи с полным кодом-решением
    24: {
      widgets: ['body-editor', 'file-uploader', 'code-editor-adv', 'test-cases-editor', 'answer-editor'],
      validations: [{ id: 'solution-passes-tests', label: 'Решение проходит тесты', script: 'run-solution-tests' }],
    },
    25: { widgets: ['body-editor', 'code-editor-adv', 'answer-editor'] },
    26: { widgets: ['body-editor', 'file-uploader', 'code-editor-adv', 'test-cases-editor', 'answer-editor'] },
    27: { widgets: ['body-editor', 'file-uploader', 'code-editor-adv', 'test-cases-editor', 'answer-editor'] },
  },
};

/**
 * Получить профиль редактора для конкретного задания.
 * @param {string} subject - slug предмета
 * @param {number} n - номер задания
 * @returns {object} профиль (widgets, validations, livePreview)
 */
export function getEditorProfile(subject, n) {
  const subjectProfiles = EDITOR_PROFILES[subject];
  if (!subjectProfiles) return EDITOR_PROFILES['russian']._default; // fallback

  const specific = subjectProfiles[n];
  const defaults = subjectProfiles._default || {};

  if (!specific) return defaults;

  // Merge: specific перекрывает defaults
  return {
    ...defaults,
    ...specific,
    // validations — конкатенация
    validations: [
      ...(defaults.validations || []),
      ...(specific.validations || []),
    ],
  };
}
