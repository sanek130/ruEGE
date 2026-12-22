// shared/subjects/informatics-tasks.js
// ИНФОРМАТИКА (КЕГЭ) — полный реестр типов заданий 1–27
// Статус: КАРКАС. tasks[] здесь — дополняет заглушку informatics.js из репозитория.
// TODO-метки: слабой модели нужно дозаполнить types[], rules[], subjectPack.

export const informaticsTasks = [
  // ── ЧАСТЬ 1 (задания 1–12 — без файлов, автопроверка) ─────────────────────
  {
    n: 1,
    slug: 'grafy-puti',
    rules: ['grafy-puti'],
    title: 'Графы (кратчайший путь / матрица смежности)',
    short: 'Граф дорог',
    max: 1,
    answer: 'integer',
    types: [
      ['matriza-smezhnosti', 'Матрица смежности → буквы графа'],
      ['min-put', 'Кратчайший путь в графе'],
    ],
    tools: ['graphCanvas'],
    subjectPack: {
      hasGraph: true,
      hasTable: true,
      // graphAsset: { directed: false, weighted: true }
      // tableAsset: { format: 'markdown' }
      // TODO: интерактивный граф — клик по рёбрам подсвечивает пути
    },
  },
  {
    n: 2,
    slug: 'logika-tabliza',
    rules: ['logika-tabliza'],
    title: 'Логика (таблица истинности, переменные)',
    short: 'Таблица истинности',
    max: 1,
    answer: 'word', // «wzyx» — порядок переменных
    types: [
      ['poisk-stolbcov', 'Определить столбцы по фрагменту ТИ'],
      ['vychislit-F', 'Вычислить F при заданных значениях'],
    ],
    tools: ['truthTable'],
    subjectPack: {
      hasTable: true,
      // tableAsset: фрагмент таблицы истинности с пропущенными ячейками
      // TODO: конструктор ТИ с автоподсветкой противоречий
    },
  },
  {
    n: 3,
    slug: 'bazy-dannyh',
    rules: ['bazy-dannyh'],
    title: 'Базы данных (SQL-запросы)',
    short: 'БД — запрос',
    max: 1,
    answer: 'integer',
    types: [
      ['aggregat', 'Агрегатный запрос (SUM/COUNT)'],
      ['join', 'JOIN трёх таблиц'],
    ],
    tools: ['miniTable', 'fileTask'],
    subjectPack: {
      hasTable: true,
      hasFile: true, // файл БД (xls/csv)
      // TODO: добавить fileAsset с реальными данными задания КИМ
    },
  },
  {
    n: 4,
    slug: 'kodirovanie-fano',
    rules: ['kodirovanie-fano'],
    title: 'Кодирование (условие Фано, длина кода)',
    short: 'Дерево Фано',
    max: 1,
    answer: 'integer',
    types: [
      ['dlina-koda', 'Минимальная длина кодового слова'],
      ['kodovoe-slovo', 'Найти кодовое слово'],
    ],
    tools: ['numberBase'],
    // TODO: плюшка «калькулятор мощности алфавита и дерево Фано по клику»
    subjectPack: { hasFormula: false, hasBinaryTree: true },
  },
  {
    n: 5,
    slug: 'ispolniteli-algoritmy',
    rules: ['ispolniteli-algoritmy'],
    title: 'Автоматы и исполнители (алгоритм преобразования)',
    short: 'Результат работы автомата',
    max: 1,
    answer: 'integer',
    types: [
      ['dvoich-preobr', 'Двоичные преобразования (0→, 1→)'],
      ['troichnaya', 'Троичная система'],
    ],
    tools: ['numberBase'],
    subjectPack: { hasFormula: false },
  },
  {
    n: 6,
    slug: 'cherepakha',
    rules: ['cherepakha'],
    title: 'Черепаха (площадь фигуры)',
    short: 'Площадь / количество точек',
    max: 1,
    answer: 'integer',
    types: [
      ['ploshhad', 'Площадь объединения фигур'],
      ['tochki', 'Целочисленные точки внутри фигур'],
    ],
    tools: ['turtle'],
    subjectPack: {
      hasGraphics: true,
      // TODO: визуализатор команд Черепахи с анимацией
    },
  },
  {
    n: 7,
    slug: 'kodirovanie-zvuk-obraz',
    rules: ['kodirovanie-zvuk-obraz'],
    title: 'Кодирование звука / изображения',
    short: 'Размер файла',
    max: 1,
    answer: 'integer',
    types: [
      ['zvuk', 'Звук: частота × разрядность × каналы × время'],
      ['obraz', 'Изображение: пиксели × глубина цвета'],
    ],
    tools: ['numberBase', 'calculator'],
    subjectPack: { hasFormula: false },
  },
  {
    n: 8,
    slug: 'kombinatorika-permutacii',
    rules: ['kombinatorika-permutacii'],
    title: 'Комбинаторика (алфавитный порядок, перестановки)',
    short: 'Слово на N-м месте',
    max: 1,
    answer: 'word',
    types: [
      ['alfavitnyy-poryadok', 'Слово по порядковому номеру'],
      ['kolichestvo-kodov', 'Сколько кодов при ограничении'],
    ],
    tools: ['numberBase'],
    subjectPack: { hasFormula: false },
  },
  // ── ЧАСТЬ 2 (задания 9–18 — файловые, автопроверка) ───────────────────────
  {
    n: 9,
    slug: 'excel-uslovie',
    rules: ['excel-uslovie'],
    title: 'Электронные таблицы (условный подсчёт)',
    short: 'Excel/Calc — подсчёт строк',
    max: 1,
    answer: 'integer',
    types: [
      ['count-if', 'СЧЁТЕСЛИМН по условиям'],
      ['max-min', 'Максимум/минимум по условию'],
    ],
    tools: ['miniTable', 'fileTask'],
    subjectPack: {
      hasFile: true, // .xls / .xlsx
      // TODO: добавить fileAsset с xlsx-данными задания
    },
  },
  {
    n: 10,
    slug: 'textovyy-redaktor',
    rules: ['textovyy-redaktor'],
    title: 'Текстовый редактор (поиск подстроки)',
    short: 'Количество вхождений',
    max: 1,
    answer: 'integer',
    types: [
      ['poisk', 'Поиск подстроки в тексте'],
    ],
    tools: ['fileTask', 'stringEditor'],
    subjectPack: {
      hasFile: true, // текстовый файл
      // TODO: добавить fileAsset с текстом (отрывок Тургенева / Толстого)
    },
  },
  {
    n: 11,
    slug: 'paroli-bayta',
    rules: ['paroli-bayta'],
    title: 'Пароли и кодирование (байты, биты)',
    short: 'Сколько байт на пользователя',
    max: 1,
    answer: 'integer',
    types: [
      ['parol-bayt', 'Минимум байт для хранения пароля'],
      ['alfavit-bit', 'Алфавит → бит на символ'],
    ],
    tools: ['numberBase'],
    subjectPack: { hasFormula: false },
  },
  {
    n: 12,
    slug: 'mashina-tyuringa',
    rules: ['mashina-tyuringa'],
    title: 'Машина Тьюринга',
    short: 'МТ — результат на ленте',
    max: 1,
    answer: 'integer',
    types: [
      ['rezultat-lenty', 'Что будет на ленте после выполнения'],
      ['max-vkhod', 'Максимальное входное число при условии'],
    ],
    tools: ['stringEditor'],
    subjectPack: {
      hasMTTable: true,
      // TODO: визуализатор МТ — анимация состояний и ленты (плюшка)
    },
  },
  // ── ЧАСТЬ 3 (задания 13–27 — с файлами данных, автопроверка) ─────────────
  {
    n: 13,
    slug: 'ip-maska',
    rules: ['ip-maska'],
    title: 'IP-адреса и маски сетей',
    short: 'Адрес сети',
    max: 1,
    answer: 'word', // «CEHB»
    types: [
      ['adres-seti', 'Найти адрес сети (AND с маской)'],
      ['skolko-masok', 'Сколько масок дают данный адрес сети'],
    ],
    tools: ['ipMask'],
    subjectPack: { hasFormula: false },
  },
  {
    n: 14,
    slug: 'sistemy-schisleniya',
    rules: ['sistemy-schisleniya'],
    title: 'Системы счисления',
    short: 'Число в сс7, сс5…',
    max: 1,
    answer: 'integer',
    types: [
      ['ssN-tsifry', 'Количество цифр X в записи числа'],
      ['perevod', 'Перевод выражения в другую СС'],
    ],
    tools: ['numberBase'],
    subjectPack: { hasFormula: true },
    // TODO: плюшка «пошаговый конвертер СС»
  },
  {
    n: 15,
    slug: 'logicheskie-formuly',
    rules: ['logicheskie-formuly'],
    title: 'Логические формулы (тождественная истинность)',
    short: 'Тождественно истинна',
    max: 1,
    answer: 'integer',
    types: [
      ['tozhd-istinnost', 'Количество целых A при тождественной истинности'],
      ['tautologiya', 'Является ли формула тавтологией'],
    ],
    tools: ['truthTable'],
    subjectPack: { hasFormula: true },
  },
  {
    n: 16,
    slug: 'rekursiya-funkcii',
    rules: ['rekursiya-funkcii'],
    title: 'Рекурсия / функции (вычислить F(n))',
    short: 'Рекурсивная функция',
    max: 1,
    answer: 'integer',
    types: [
      ['F-G', 'Вычислить F(n) + G(n)'],
      ['factorial', 'Факториал/фибоначчи'],
    ],
    tools: ['recursionTree'],
    subjectPack: { hasFormula: false },
    // TODO: плюшка «дерево рекурсии по клику»
  },
  {
    n: 17,
    slug: 'programmirovanie-fayly',
    rules: ['programmirovanie-fayly'],
    title: 'Программирование (обработка файла)',
    short: 'Python/Pascal — подсчёт пар/троек',
    max: 2,
    answer: 'word', // два числа через пробел
    types: [
      ['pary-mn', 'Количество пар + максимальная сумма'],
      ['trojki', 'Тройки по условию'],
    ],
    tools: ['codeEditor', 'fileTask'],
    subjectPack: {
      hasCode: true,
      hasFile: true,
      // codeAsset: { language: 'python', starter: '# Прочитайте файл и ...' }
      // fileAsset: { name: 'task17.txt', type: 'txt' }
      // TODO: заполнить starter-код и подключить sandbox runner
    },
  },
  {
    n: 18,
    slug: 'dinamicheskoe-programmirovanie',
    rules: ['dinamicheskoe-programmirovanie'],
    title: 'Динамическое программирование (поле робота)',
    short: 'Робот — макс/мин запас',
    max: 1,
    answer: 'word', // «максимум минимум»
    types: [
      ['robot-energiya', 'Максимальная и минимальная энергия робота'],
      ['puti', 'Количество путей/маршрутов'],
    ],
    tools: ['dpTable', 'fileTask'],
    subjectPack: {
      hasTable: true,
      hasFile: true,
      // TODO: добавить xlsx-файл с полем
    },
  },
  {
    n: 19,
    slug: 'igrovaya-zadacha-1',
    rules: ['igrovaya-zadacha-1'],
    title: 'Игровая задача (стратегия, кучи камней)',
    short: 'Игра — выигрышная стратегия (ч.1)',
    max: 1,
    answer: 'integer',
    manual: false, // 19–21 — числовые ответы
    types: [
      ['min-S-pobeda', 'Минимальное S для победы первым ходом'],
    ],
    tools: ['gameTree'],
    subjectPack: {
      hasGameTree: true,
      // TODO: плюшка — визуальное игровое дерево с анализом позиций
    },
  },
  {
    n: 20,
    slug: 'igrovaya-zadacha-2',
    rules: ['igrovaya-zadacha-2'],
    title: 'Игровая задача (стратегия, ч.2)',
    short: 'Игра — мин/макс S (ч.2)',
    max: 1,
    answer: 'word', // два числа
    types: [
      ['min-max-S', 'Минимальное и максимальное S для условия'],
    ],
    tools: ['gameTree'],
    subjectPack: { hasGameTree: true },
  },
  {
    n: 21,
    slug: 'igrovaya-zadacha-3',
    rules: ['igrovaya-zadacha-3'],
    title: 'Игровая задача (стратегия, ч.3)',
    short: 'Игра — стратегия Вани (ч.3)',
    max: 1,
    answer: 'integer',
    types: [
      ['strategiya-vani', 'Минимальное S для стратегии 2-го игрока'],
    ],
    tools: ['gameTree'],
    subjectPack: { hasGameTree: true },
  },
  {
    n: 22,
    slug: 'parallelnye-processy',
    rules: ['parallelnye-processy'],
    title: 'Параллельные процессы (граф зависимостей)',
    short: 'Минимальное время выполнения',
    max: 1,
    answer: 'integer',
    types: [
      ['min-vremya', 'Граф процессов → минимальное время'],
      ['ogranichenie-k', 'С ограничением на число параллельных'],
    ],
    tools: ['processGraph', 'fileTask'],
    subjectPack: {
      hasTable: true,
      hasFile: true,
      // TODO: добавить таблицу процессов из КИМ как tableAsset
    },
  },
  {
    n: 23,
    slug: 'ispolnitel-programmy',
    rules: ['ispolnitel-programmy'],
    title: 'Исполнитель (количество программ)',
    short: 'Сколько программ N→M',
    max: 1,
    answer: 'integer',
    types: [
      ['kolichestvo-programm', 'Количество программ преобразования N в M'],
    ],
    tools: ['recursionTree'],
    subjectPack: {
      hasFormula: false,
      // TODO: плюшка — дерево всех возможных трасс
    },
  },
  {
    n: 24,
    slug: 'programmirovanie-stroki',
    rules: ['programmirovanie-stroki'],
    title: 'Программирование (строки/подстроки)',
    short: 'Python — макс. подстрока',
    max: 1,
    answer: 'integer',
    types: [
      ['max-podstroka', 'Максимальная длина подстроки с условием'],
    ],
    tools: ['codeEditor', 'fileTask'],
    subjectPack: {
      hasCode: true,
      hasFile: true,
      // TODO: starter-код + файл данных
    },
  },
  {
    n: 25,
    slug: 'programmirovanie-chisla',
    rules: ['programmirovanie-chisla'],
    title: 'Программирование (числа, делители)',
    short: 'Python — делители, простые',
    max: 2,
    answer: 'word', // несколько чисел
    types: [
      ['deliteli', 'Нетривиальные делители, отрезок [A; B]'],
      ['prostye', 'Простые числа с условием'],
    ],
    tools: ['codeEditor'],
    subjectPack: { hasCode: true },
  },
  {
    n: 26,
    slug: 'programmirovanie-fayly-slozh',
    rules: ['programmirovanie-fayly-slozh'],
    title: 'Программирование (сложная обработка файла)',
    short: 'Python — матрёшки / ряды',
    max: 2,
    answer: 'word', // два числа
    types: [
      ['matroshka', 'Матрёшка (вложенные коробки)'],
      ['ryady-mesta', 'Ряды и места (соседние пустые)'],
    ],
    tools: ['codeEditor', 'fileTask'],
    subjectPack: { hasCode: true, hasFile: true },
  },
  {
    n: 27,
    slug: 'programmirovanie-klasterizaciya',
    rules: ['programmirovanie-klasterizaciya'],
    title: 'Программирование (кластеризация, геометрия)',
    short: 'Python — кластеры точек',
    max: 2,
    answer: 'word', // «P1 P2» потом «Q1 Q2»
    types: [
      ['klastery', 'Кластеризация точек, центры кластеров'],
    ],
    tools: ['codeEditor', 'fileTask'],
    subjectPack: { hasCode: true, hasFile: true },
  },
];

export default informaticsTasks;
