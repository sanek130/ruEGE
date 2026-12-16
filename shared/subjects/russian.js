// Каталог предмета «Русский язык» (ЕГЭ 2026).
// Чтобы добавить новый предмет — создайте такой же файл и зарегистрируйте его в shared/subjects/index.js.

// Режимы ответа:
//  digits   — набор цифр, порядок не важен (сравниваются множества)
//  sequence — последовательность цифр, порядок важен (соответствия)
//  word     — слово/словосочетание (регистр и ё/е не важны)
//  essay    — развёрнутый ответ (сочинение), оценивается по критериям
//
// auto — откуда «собирать» ответ из пометок ученика:
//  rows     — отмеченные строки 1) 2) 3) ...
//  nn       — номера пропусков, где выбрано «нн»
//  commas   — номера позиций, где поставлена запятая
//  links    — линии соответствия (А→3, Б→1 ...)
//  sentences— выбранные номера предложений

export const russian = {
  slug: 'russian',
  title: 'Русский язык',
  exam: 'ЕГЭ',
  year: 2026,
  maxPrimary: 50,
  duration: 210,
  // Шкала перевода первичных баллов в тестовые (ЕГЭ 2026), индекс = первичный балл
  scale: [0, 3, 5, 8, 10, 12, 15, 17, 20, 22, 24, 27, 29, 32, 34, 36, 37, 39, 40, 42, 43, 45, 46, 48, 49, 51, 52, 54, 55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 78, 81, 83, 86, 89, 91, 94, 97, 100],
  thresholds: { attestat: 24, vuz: 36 },
  // Инструменты, разрешённые движком для этого предмета (id из shared/engine/tools.js)
  tools: ['stress', 'nn', 'join', 'brush', 'drawing', 'matching', 'pencil'],
  examPolicy: {
    timeLimit: 210,
    allowHints: true,
    allowRules: true,
    allowCalculator: false,
    allowTextEditor: false,
    answerForm: 'mixed',
    tools: ['stress', 'nn', 'join', 'brush', 'drawing', 'matching', 'pencil'],
  },
  validators: { digits: 'digits', sequence: 'sequence', word: 'word', essay: 'essay' },
  rubrics: {
    essay: [
      { id: 'К1', label: 'Отражение позиции автора по проблеме', max: 1 },
      { id: 'К2', label: 'Комментарий к позиции автора', max: 3, requires: ['К1'] },
      { id: 'К3', label: 'Собственное отношение к позиции автора', max: 2 },
      { id: 'К4', label: 'Фактологическая точность речи', max: 1, zeroIf: ['К7', 'К8', 'К9', 'К10'] },
      { id: 'К5', label: 'Логичность речи', max: 2 },
      { id: 'К6', label: 'Соблюдение этических норм', max: 1 },
      { id: 'К7', label: 'Орфографические нормы', max: 3 },
      { id: 'К8', label: 'Пунктуационные нормы', max: 3 },
      { id: 'К9', label: 'Грамматические нормы', max: 3 },
      { id: 'К10', label: 'Речевые нормы', max: 3 },
    ],
  },
  tasks: [
    { n: 1, title: 'Логико-смысловые отношения', short: 'Пропущенное слово', max: 1, answer: 'word', text: true, types: [['propusk', 'Слово на месте пропуска']], rules: ['svyaz-soyuzy'] },
    { n: 2, hintCaps: true, title: 'Лексический анализ слова', short: 'Значение слова', max: 1, answer: 'digits', text: true, auto: 'rows', types: [['znachenie', 'Значение по словарной статье']], rules: ['leks-mnogoznach'] },
    { n: 3, title: 'Функциональная стилистика', short: 'Стиль текста', max: 1, answer: 'digits', text: true, auto: 'rows', types: [['stil', 'Стилистический анализ']], rules: ['stil-osnovy'] },
    { n: 4, title: 'Ударение', short: 'Орфоэпия', max: 1, answer: 'digits', auto: 'rows', types: [['sush', 'Существительные'], ['glag', 'Глаголы'], ['prich', 'Причастия и прилагательные'], ['mix', 'Смешанные']], rules: ['udarenie-glag', 'udarenie-sush'] },
    { n: 5, hintCaps: true, title: 'Паронимы', short: 'Паронимы', max: 1, answer: 'word', types: [['paronimy', 'Паронимы']], rules: ['paronimy'] },
    { n: 6, hintCaps: true, title: 'Лексические нормы', short: 'Лишнее слово', max: 1, answer: 'word', types: [['pleonazm', 'Плеоназм и тавтология'], ['sochet', 'Лексическая сочетаемость']], rules: ['pleonazm'] },
    { n: 7, hintCaps: true, title: 'Грамматические нормы', short: 'Ошибка в форме слова', max: 1, answer: 'word', types: [['formy', 'Формы слова'], ['chisl', 'Числительные'], ['glag', 'Глаголы']], rules: ['morf-chislitelnye', 'morf-sush-rod-mn'] },
    { n: 8, title: 'Синтаксические нормы', short: 'Соответствие ошибок', max: 2, answer: 'sequence', auto: 'links', types: [['sootv', 'Соответствие ошибок и предложений']], rules: ['sint-deeprich', 'sint-odnorod', 'sint-prilozh', 'sint-podl-skaz', 'sint-prich-oborot', 'sint-predlog'] },
    { n: 9, title: 'Корни', short: 'Гласные в корне', max: 1, answer: 'digits', auto: 'rows', letters: ['а', 'о', 'е', 'и', 'я'], types: [['prover', 'Проверяемые'], ['neprover', 'Непроверяемые'], ['cheredov', 'Чередующиеся'], ['mix', 'Смешанные']], rules: ['koren-prover', 'koren-cheredov', 'koren-neprover'] },
    { n: 10, title: 'Приставки', short: 'Приставки, Ъ и Ь', max: 1, answer: 'digits', auto: 'rows', letters: ['е', 'и', 'з', 'с', 'ы', 'ъ', 'ь', 'о', 'а', 'д', 'т', '_'], types: [['pre-pri', 'ПРЕ-/ПРИ-'], ['z-s', 'З/С на конце'], ['y-i', 'Ы/И после приставок'], ['znaki', 'Ъ и Ь'], ['mix', 'Смешанные']], rules: ['prist-pre-pri', 'prist-z-s', 'prist-y-i', 'prist-tverd'] },
    { n: 11, title: 'Суффиксы', short: 'Суффиксы', max: 1, answer: 'digits', auto: 'rows', letters: ['е', 'и', 'а', 'я', 'о', 'ы', 'ь', '_'], types: [['sush', 'Существительные'], ['pril', 'Прилагательные'], ['glag', 'Глаголы'], ['mix', 'Смешанные']], rules: ['suf-ik-ek', 'suf-iv-ev', 'suf-ova-yva'] },
    { n: 12, title: 'Окончания глаголов и суффиксы причастий', short: 'Спряжения', max: 1, answer: 'digits', auto: 'rows', letters: ['е', 'и', 'у', 'ю', 'а', 'я'], morph: true, types: [['okonch', 'Личные окончания глаголов'], ['prich', 'Суффиксы причастий'], ['mix', 'Смешанные']], rules: ['glag-spryazh', 'glag-iskl', 'prich-suf-dejstv', 'prich-suf-strad', 'glag-povel'] },
    { n: 13, hintCaps: true, title: 'НЕ и НИ', short: 'НЕ / НИ', max: 1, answer: 'digits', auto: 'rows', join: ['слитно', 'раздельно'], types: [['prich', 'С причастиями'], ['pril', 'С прилагательными и наречиями'], ['mix', 'Смешанные']], rules: ['ne-prich', 'ne-pril', 'ne-glag'] },
    { n: 14, hintCaps: true, title: 'Слитно, раздельно, через дефис', short: 'Слитно/дефис', max: 1, answer: 'digits', auto: 'rows', join: ['слитно', 'раздельно', 'дефис'], types: [['narech', 'Наречия'], ['soyuzy', 'Союзы и предлоги'], ['pol', 'Пол-, полу-'], ['mix', 'Смешанные']], rules: ['def-pol', 'slit-soyuzy', 'def-narech'] },
    { n: 15, title: 'Н и НН', short: 'Н / НН', max: 1, answer: 'digits', auto: 'nn', letters: ['н', 'нн'], morph: true, types: [['prich', 'Причастия'], ['pril', 'Прилагательные'], ['krat', 'Краткие формы'], ['mix', 'Смешанные']], rules: ['nn-pril-suf', 'nn-prich', 'nn-otglag-pril', 'nn-krat', 'nn-iskl'] },
    { n: 16, title: 'Однородные члены и ССП', short: 'Одна запятая', max: 1, answer: 'digits', auto: 'rows', punct: true, members: true, types: [['odnorod', 'Однородные члены и ССП']], rules: ['punkt-odnorod', 'punkt-ssp'] },
    { n: 17, title: 'Обособленные члены', short: 'Обособление', max: 1, answer: 'digits', auto: 'commas', members: true, types: [['prich', 'Причастный оборот'], ['deeprich', 'Деепричастный оборот'], ['prilozh', 'Приложения и определения'], ['mix', 'Смешанные']], rules: ['punkt-prich-oborot', 'punkt-deeprich'] },
    { n: 18, title: 'Вводные слова и обращения', short: 'Вводные слова', max: 1, answer: 'digits', auto: 'commas', members: true, types: [['vvod', 'Вводные слова'], ['obrash', 'Обращения'], ['mix', 'Смешанные']], rules: ['punkt-vvodnye', 'punkt-obrash'] },
    { n: 19, title: 'Сложноподчинённое предложение', short: 'СПП', max: 1, answer: 'digits', auto: 'commas', members: true, types: [['spp', 'СПП']], rules: ['punkt-spp'] },
    { n: 20, title: 'Сложные предложения с разными видами связи', short: 'Разные связи', max: 1, answer: 'digits', auto: 'commas', members: true, types: [['raznye', 'Разные виды связи']], rules: ['punkt-styk-soyuzov'] },
    { n: 21, title: 'Пунктуационный анализ', short: 'Пунктуация в тексте', max: 1, answer: 'digits', auto: 'sentences', punct: true, members: true, types: [['zapyatye', 'Запятые'], ['tire', 'Тире'], ['dvoetoch', 'Двоеточие']], rules: ['punkt-tire', 'punkt-dvoetoch'] },
    { n: 22, title: 'Средства выразительности', short: 'Выразительность', max: 2, answer: 'sequence', auto: 'links', types: [['sootv', 'Соответствие']], rules: ['vyraz-tropy', 'vyraz-figury'] },
    { n: 23, title: 'Смысловая переработка текста', short: 'Верные утверждения', max: 1, answer: 'digits', text: true, auto: 'rows', types: [['soderzh', 'Соответствие содержанию']], rules: ['tekst-soderzh'] },
    { n: 24, title: 'Типы речи', short: 'Типы речи', max: 1, answer: 'digits', text: true, auto: 'rows', types: [['tipy', 'Описание, повествование, рассуждение']], rules: ['tipy-rechi'] },
    { n: 25, title: 'Лексический анализ текста', short: 'Синонимы, антонимы', max: 1, answer: 'word', text: true, types: [['sinonimy', 'Синонимы'], ['antonimy', 'Антонимы'], ['frazeo', 'Фразеологизмы']], rules: ['leks-sinonimy'] },
    { n: 26, title: 'Средства связи предложений', short: 'Средства связи', max: 1, answer: 'digits', text: true, auto: 'sentences', types: [['svyaz', 'Средства связи']], rules: ['svyaz-sredstva'] },
    { n: 27, title: 'Сочинение', short: 'Сочинение', max: 22, answer: 'essay', text: true, types: [['sochinenie', 'Сочинение-рассуждение']], rules: ['soch-plan'] },
  ],
  // Критерии сочинения (ЕГЭ 2026, максимум 22)
  essayCriteria: [
    ['К1', 'Отражение позиции автора по проблеме', 1],
    ['К2', 'Комментарий к позиции автора', 3],
    ['К3', 'Собственное отношение к позиции автора', 2],
    ['К4', 'Фактологическая точность речи', 1],
    ['К5', 'Логичность речи', 2],
    ['К6', 'Соблюдение этических норм', 1],
    ['К7', 'Орфографические нормы', 3],
    ['К8', 'Пунктуационные нормы', 3],
    ['К9', 'Грамматические нормы', 3],
    ['К10', 'Речевые нормы', 3],
  ],
};

export default russian;
