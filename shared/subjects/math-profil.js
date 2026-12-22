// shared/subjects/math-profil.js
// МАТЕМАТИКА ПРОФИЛЬНЫЙ УРОВЕНЬ — реестр заданий, inструменты, examPolicy
// Статус: КАРКАС. TODO-метки помечены для доработки слабой моделью.

export const mathProfil = {
  slug: 'math-profil',
  title: 'Математика · профильный уровень',
  exam: 'ЕГЭ',
  year: 2026,
  status: 'active', // каркас активен; контент bank: draft/private до ревью
  maxPrimary: 32,
  duration: 235,
  // TODO: заполнить точную шкалу перевода первичных→тестовые баллы (ЕГЭ 2026)
  scale: [], // [0, 2, 5, 8, ...до 100] — 33 элемента
  thresholds: { attestat: 6, vuz: 27 },
  tools: ['formula', 'graphPlot', 'calculator', 'unitConverter', 'drawing', 'pencil'],
  examPolicy: {
    timeLimit: 235,
    allowHints: false,
    allowRules: true,
    allowCalculator: false, // В ЕГЭ профиль калькулятор запрещён
    allowTextEditor: false,
    answerForm: 'mixed',
    tools: ['formula', 'graphPlot', 'drawing', 'pencil'],
    // Часть 1 (1–12): автопроверка, integer/decimal
    // Часть 2 (13–18): ручная проверка, развёрнутое решение
  },
  validators: {
    // Часть 1 — числовые ответы
    default: 'decimal',
    1: 'decimal',  // Планиметрия
    2: 'decimal',  // Векторы
    3: 'decimal',  // Стереометрия объём
    4: 'decimal',  // Вероятность
    5: 'decimal',  // Вероятность (ответ вида 0,657 — дробное)
    6: 'decimal',  // Уравнения (тригонометрия, лог, показ.)
    7: 'decimal',  // Преобразование выражений
    8: 'integer',  // Количество (синхронно с tasks[].answer='integer')
    9: 'decimal',  // Прикладная задача (физика, экономика)
    10: 'decimal', // Экономическая / текстовая задача
    11: 'decimal', // Задача с графиком функции
    12: 'decimal', // Экстремумы функции
    // Часть 2 — развёрнутые решения (ручная проверка)
    13: 'essay',   // Уравнение/неравенство (тригонометрия)
    14: 'essay',   // Стереометрия (доказательство + вычисление)
    15: 'essay',   // Неравенство (алгебра)
    16: 'essay',   // Экономическая задача (кредит/прогрессия)
    17: 'essay',   // Планиметрия (доказательство + вычисление)
    18: 'essay',   // Параметры
    19: 'essay',   // Олимпиадная задача / комбинаторика
  },
  // TODO: заполнить rubrics для заданий 13–18 (критерии К1, К2, К3)
  rubrics: {
    part2: [
      { id: 'К1', label: 'Получено верное решение задачи в полном объёме', max: 2 },
      { id: 'К2', label: 'Задача решена не в полном объёме (ответ верный)', max: 1 },
      { id: 'К3', label: 'Верно выполнена часть задачи (пункт а или б)', max: 1 },
    ],
    // TODO: задания 14, 17 имеют 2 пункта (а + б) — добавить раздельные рубрики на 3 балла
  },
  tasks: [
    // ── ЧАСТЬ 1 (автопроверка) ───────────────────────────────────────────────
    {
      n: 1,
      slug: 'planimetriya',
      rules: ['planimetriya'],
      title: 'Планиметрия',
      short: 'Геометрия (плоскость)',
      max: 1,
      answer: 'decimal',
      // TODO: добавить types[] с вариантами подтипов (прямоугольный треугольник, вписанные окружности…)
      types: [
        ['pryamougolnik', 'Прямоугольный треугольник'],
        ['vpisannaya', 'Вписанная/описанная окружность'],
        ['trig', 'Тригонометрия в треугольнике'],
      ],
      // Плюшки для этого задания:
      // 'drawingBoard' — динамический чертёж с перемещаемыми точками
      // 'formulaRef'  — всплывающая шпаргалка по формулам планиметрии
      tools: ['drawing', 'formula'],
      // subjectPack — расширение, специфичное для математики
      subjectPack: {
        hasFormula: true,
        hasDrawing: true,
        // TODO: добавить assets.graph для интерактивного чертежа
      },
    },
    {
      n: 2,
      slug: 'vektory',
      rules: ['vektory'],
      title: 'Векторы и координаты',
      short: 'Векторы',
      max: 1,
      answer: 'decimal',
      types: [
        ['ugol', 'Угол между векторами'],
        ['dlina', 'Длина вектора / скалярное произведение'],
      ],
      tools: ['formula'],
      subjectPack: { hasFormula: true },
    },
    {
      n: 3,
      slug: 'stereometriya',
      rules: ['stereometriya'],
      title: 'Стереометрия',
      short: 'Объём тела',
      max: 1,
      answer: 'decimal',
      types: [
        ['parallelep', 'Параллелепипед'],
        ['piramida', 'Пирамида'],
        ['prizma', 'Призма'],
      ],
      tools: ['drawing', 'formula'],
      subjectPack: { hasFormula: true, hasDrawing: true },
    },
    {
      n: 4,
      slug: 'veroyatnost-kombinat',
      rules: ['veroyatnost-kombinat'],
      title: 'Комбинаторика и вероятность',
      short: 'Вероятность',
      max: 1,
      answer: 'decimal',
      types: [
        ['klassich', 'Классическая вероятность'],
        ['geometr', 'Геометрическая вероятность'],
        ['kombinat', 'Комбинаторика (биномиальные)'],
      ],
      tools: ['formula', 'calculator'],
      subjectPack: { hasFormula: true },
    },
    {
      n: 5,
      slug: 'veroyatnost-praktic',
      rules: ['veroyatnost-praktic'],
      title: 'Практическая вероятность',
      short: 'Задача на вероятность',
      max: 1,
      answer: 'integer', // «Сколько выстрелов» — целое число
      types: [
        ['povtor', 'Повторные испытания'],
        ['labirint', 'Лабиринт/дерево'],
      ],
      tools: ['formula', 'calculator'],
      subjectPack: { hasFormula: true },
    },
    {
      n: 6,
      slug: 'uravneniya',
      rules: ['uravneniya'],
      title: 'Уравнения',
      short: 'Корень уравнения',
      max: 1,
      answer: 'decimal',
      types: [
        ['trig', 'Тригонометрические'],
        ['log', 'Логарифмические'],
        ['pokaz', 'Показательные'],
        ['alg', 'Алгебраические'],
        ['sqrt', 'Иррациональные'],
      ],
      tools: ['formula'],
      subjectPack: { hasFormula: true },
    },
    {
      n: 7,
      slug: 'preobrazovaniya',
      rules: ['preobrazovaniya'],
      title: 'Преобразование выражений',
      short: 'Вычислить выражение',
      max: 1,
      answer: 'decimal',
      types: [
        ['stepeni', 'Степени и корни'],
        ['log-vyrazh', 'Логарифмические выражения'],
        ['trig-tozhd', 'Тригонометрические тождества'],
      ],
      tools: ['formula'],
      subjectPack: { hasFormula: true },
    },
    {
      n: 8,
      slug: 'grafik-proizvodnoy',
      rules: ['grafik-proizvodnoy'],
      title: 'График производной / функции',
      short: 'По графику f′(x)',
      max: 1,
      answer: 'integer',
      types: [
        ['vozrastanie', 'Промежутки возрастания'],
        ['maksimum', 'Точки максимума/минимума'],
        ['summa-tselykh', 'Сумма целых точек'],
      ],
      // TODO: добавить assets.graph — интерактивный SVG-график (клиент рисует кривую)
      tools: ['graphPlot'],
      subjectPack: {
        hasGraphImage: true,
        // graphAsset: { type: 'plot', interactive: false } — пока статичная картинка
        // TODO: сделать интерактивным — ползунок по оси X → подсветка точек
      },
    },
    {
      n: 9,
      slug: 'prikladnaya-zadacha',
      rules: ['prikladnaya-zadacha'],
      title: 'Прикладная задача (физика/экономика)',
      short: 'Формула + задача',
      max: 1,
      answer: 'decimal',
      types: [
        ['fizika', 'Физика (колебания, движение)'],
        ['ekonomika', 'Экономика (проценты, рост)'],
      ],
      tools: ['formula', 'calculator'],
      subjectPack: { hasFormula: true },
    },
    {
      n: 10,
      slug: 'tekstovaya-zadacha',
      rules: ['tekstovaya-zadacha'],
      title: 'Текстовая задача',
      short: 'Задача на проценты/труд/движение',
      max: 1,
      answer: 'decimal',
      types: [
        ['procenty', 'Задача на проценты'],
        ['trud', 'Задача на совместную работу'],
        ['dvizhenie', 'Задача на движение'],
      ],
      tools: ['formula', 'calculator'],
      subjectPack: { hasFormula: false },
    },
    {
      n: 11,
      slug: 'grafik-funktcii',
      rules: ['grafik-funktcii'],
      title: 'График функции (нестандартный)',
      short: 'График f(x)',
      max: 1,
      answer: 'decimal',
      types: [
        ['pokazatel', 'Показательная функция'],
        ['ln-sqrt', 'Корень/логарифм'],
      ],
      tools: ['graphPlot'],
      subjectPack: {
        hasGraphImage: true,
        // TODO: интерактивный граф с ползунком k → f(kx)
      },
    },
    {
      n: 12,
      slug: 'extremum',
      rules: ['extremum'],
      title: 'Экстремумы функции',
      short: 'Точка максимума',
      max: 1,
      answer: 'decimal',
      types: [
        ['algebraic', 'Многочлен'],
        ['ln', 'С логарифмом'],
      ],
      tools: ['formula', 'graphPlot'],
      subjectPack: { hasFormula: true },
    },

    // ── ЧАСТЬ 2 (ручная проверка, развёрнутое решение) ─────────────────────
    {
      n: 13,
      slug: 'uravnenie-razvern',
      rules: ['uravnenie-razvern'],
      title: 'Уравнение/неравенство (развёрнутое)',
      short: 'Решите уравнение',
      max: 3, // За задание 13 — 3 балла (К1–К3)
      answer: 'essay',
      manual: true, // ручная проверка
      types: [
        ['trig', 'Тригонометрия (|cos x + sin x|=…)'],
        ['irratz', 'Иррациональные уравнения (√…=3−x)'],
      ],
      tools: ['formula', 'drawing'],
      subjectPack: { hasFormula: true, hasSolutionSteps: true },
    },
    {
      n: 14,
      slug: 'stereometriya-razvern',
      rules: ['stereometriya-razvern'],
      title: 'Стереометрия (доказательство + вычисление)',
      short: 'Пирамида/куб/призма',
      max: 3,
      answer: 'essay',
      manual: true,
      multiPart: true, // два пункта: (а) доказательство, (б) вычисление
      types: [
        ['piramida', 'Правильная пирамида'],
        ['kub', 'Куб'],
        ['prizma', 'Призма'],
      ],
      tools: ['drawing', 'formula'],
      subjectPack: { hasFormula: true, hasDrawing: true, hasSolutionSteps: true },
    },
    {
      n: 15,
      slug: 'neravenstvo-razvern',
      rules: ['neravenstvo-razvern'],
      title: 'Неравенство (алгебра)',
      short: 'Решите неравенство',
      max: 3,
      answer: 'essay',
      manual: true,
      types: [
        ['drobnoe', 'Дробно-рациональное'],
        ['log', 'Логарифмическое'],
      ],
      tools: ['formula'],
      subjectPack: { hasFormula: true, hasSolutionSteps: true },
    },
    {
      n: 16,
      slug: 'ekonomicheskaya-zadacha',
      rules: ['ekonomicheskaya-zadacha'],
      title: 'Экономическая задача (кредит/прогрессия)',
      short: 'Кредит / аннуитет',
      max: 3,
      answer: 'essay',
      manual: true,
      types: [
        ['kredit', 'Кредит (убывающий долг)'],
        ['annuitet', 'Аннуитетные платежи'],
        ['progressiya', 'Арифметическая/геометрическая прогрессия'],
      ],
      tools: ['formula', 'calculator'],
      subjectPack: { hasFormula: true, hasSolutionSteps: true },
    },
    {
      n: 17,
      slug: 'planimetriya-razvern',
      rules: ['planimetriya-razvern'],
      title: 'Планиметрия (доказательство + вычисление)',
      short: 'Трапеция/треугольник',
      max: 3,
      answer: 'essay',
      manual: true,
      multiPart: true,
      types: [
        ['trapeziya', 'Трапеция'],
        ['treugolnik', 'Треугольник'],
        ['okruzhnost', 'С окружностью'],
      ],
      tools: ['drawing', 'formula'],
      subjectPack: { hasFormula: true, hasDrawing: true, hasSolutionSteps: true },
    },
    {
      n: 18,
      slug: 'parametry',
      rules: ['parametry'],
      title: 'Уравнение с параметром',
      short: 'Параметр',
      max: 4,
      answer: 'essay',
      manual: true,
      types: [
        ['absolyut', 'С модулем'],
        ['sistema', 'Система уравнений'],
        ['pokazatel', 'Показательное/логарифмическое'],
      ],
      tools: ['formula', 'graphPlot'],
      subjectPack: {
        hasFormula: true,
        hasGraphImage: true,
        // TODO: интерактивный ползунок параметра a на графике
        hasSolutionSteps: true,
      },
    },
    // TODO: задание 19 (олимпиадное / дискретная математика)
    // В данных в КИМе есть задания типа «шахматы/камни» — это 19
    {
      n: 19,
      slug: 'olimpiadnoe',
      rules: ['olimpiadnoe'],
      title: 'Олимпиадная задача',
      short: 'Доказательство / комбинаторика',
      max: 4,
      answer: 'essay',
      manual: true,
      types: [
        ['kombinat', 'Комбинаторика/теория чисел'],
        ['igra', 'Игровая задача (стратегия)'],
        ['doskazatelstvo', 'Доказательство'],
      ],
      tools: ['formula'],
      subjectPack: { hasSolutionSteps: true },
    },
  ],
};

export default mathProfil;
