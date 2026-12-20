// Демонстрационное задание для проверки архитектуры движка (solutions[], tools[], examPolicy).
// Предмет informatics пока в статусе planned — задание доступно как образец API/каталога.

export const tasks = [
  {
    seedKey: 'engine-example-informatics-1',
    subject: 'informatics',
    n: 1,
    type: 'graph-paths',
    topic: 'Графы и пути',
    difficulty: 1,
    instruction: 'На схеме дорог вершины соответствуют населённым пунктам, а рёбра — дорогам. Определите количество различных путей из пункта 1 в пункт 5, если двигаться только в указанном направлении и нельзя проходить по одному ребру дважды.',
    body: 'Вершины: 1, 2, 3, 4, 5.\nРёбра: 1→2, 1→3, 2→4, 2→5, 3→4, 4→5.',
    answer: '3',
    answerType: 'digits',
    answerStatus: 'ok',
    examEligible: true,
    source: 'engine-example',
    tools: ['graphCanvas', 'miniTable', 'codeEditor'],
    examPolicy: { allowCalculator: false, answerForm: 'integer', tools: ['graphCanvas', 'miniTable', 'codeEditor'] },
    solutions: [
      {
        method: 'analytic',
        title: 'Разбор по шагам',
        body: 'Из 1 можно попасть в 2 и 3. Из 2 — в 4 и 5, из 3 — в 4, из 4 — в 5.\nПути: 1→2→5, 1→2→4→5, 1→3→4→5. Итого 3.',
        answer: '3',
      },
      {
        method: 'graph',
        title: 'Граф',
        body: 'Помечаем рёбра по уровням: из 1 два выхода, дальше сливаются в 4 и 5. Вершина 5 достигается тремя способами.',
        answer: '3',
      },
      {
        method: 'code',
        title: 'Python',
        code: 'from collections import defaultdict\ng = defaultdict(list)\nfor a, b in [(1,2),(1,3),(2,4),(2,5),(3,4),(4,5)]:\n    g[a].append(b)\n\ndef paths(v):\n    if v == 5:\n        return 1\n    return sum(paths(u) for u in g[v])\n\nprint(paths(1))',
        answer: '3',
      },
      {
        method: 'enumerate',
        title: 'Перебор',
        body: 'Выписываем все маршруты: 1-2-5; 1-2-4-5; 1-3-4-5. Других путей без повторного ребра нет.',
        answer: '3',
      },
    ],
  },
  { seedKey: 'engine-example-math-basic-1', subject: 'math-basic', n: 1, type: 'sample', topic: 'Проценты', difficulty: 1, instruction: 'Схема: цена 2000 ₽, скидка 15%. Найдите итоговую цену.', body: 'Схема: 2000 ₽ → скидка 15% → ?', answer: '1700', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['calculator', 'formula'], examPolicy: { answerForm: 'decimal', tools: ['calculator', 'formula'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: '2000 × 0,85 = 1700.', answer: '1700' }] },
  { seedKey: 'engine-example-math-1', subject: 'math-profil', n: 1, type: 'sample', topic: 'Касание графиков', difficulty: 2, instruction: 'Схема: парабола y = x² + a касается прямой y = 2x. Найдите a.', body: 'Схема: y=x²+a и y=2x имеют ровно одно решение.', answer: '-1', answerType: 'word', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['formula', 'graphPlot'], examPolicy: { answerForm: 'formula', tools: ['formula', 'graphPlot'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: 'x²+a=2x → x²−2x+a=0; D=4−4a=0 → a=−1.', answer: '-1' }] },
  { seedKey: 'engine-example-social-1', subject: 'social', n: 1, type: 'sample', topic: 'Спрос и предложение', difficulty: 1, instruction: 'Схема: спрос сдвинулся вправо, предложение не изменилось. Что произойдёт с равновесной ценой?', body: 'Схема: D → вправо, S = const.', answer: 'вырастет', answerType: 'word', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['supplyDemand', 'calculator'], examPolicy: { answerForm: 'word', tools: ['supplyDemand', 'calculator'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: 'При росте спроса и неизменном предложении равновесная цена повышается.', answer: 'вырастет' }] },
  { seedKey: 'engine-example-history-1', subject: 'history', n: 1, type: 'sample', topic: 'Хронология', difficulty: 1, instruction: 'Схема событий: А — 1917, Б — 1861, В — 1945. Укажите год события Б.', body: 'Схема: А=1917, Б=1861, В=1945.', answer: '1861', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['timeline', 'mapSvg'], examPolicy: { answerForm: 'digits', tools: ['timeline', 'mapSvg'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: 'Событие Б — 1861 год.', answer: '1861' }] },
  { seedKey: 'engine-example-physics-1', subject: 'physics', n: 1, type: 'sample', topic: 'Наклонная плоскость', difficulty: 2, instruction: 'Схема: груз m=2 кг на наклонной плоскости α=30°, μ=0, g=10 м/с². Найдите ускорение.', body: 'Схема: m=2 кг, α=30°, μ=0, g=10.', answer: '5', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['formula', 'unitConverter', 'calculator'], examPolicy: { answerForm: 'decimal', tools: ['formula', 'unitConverter', 'calculator'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: 'a = g·sinα = 10·0,5 = 5 м/с².', answer: '5' }] },
  { seedKey: 'engine-example-chemistry-1', subject: 'chemistry', n: 1, type: 'sample', topic: 'Уравнивание', difficulty: 1, instruction: 'Схема: H2 + O2 → H2O. Найдите сумму коэффициентов в уравнении.', body: 'Схема: H2 + O2 → H2O.', answer: '5', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['miniTable', 'periodicTable', 'calculator'], examPolicy: { answerForm: 'integer', tools: ['miniTable', 'periodicTable', 'calculator'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: '2H2 + O2 → 2H2O; сумма коэффициентов 2+1+2=5.', answer: '5' }] },
  { seedKey: 'engine-example-biology-1', subject: 'biology', n: 1, type: 'sample', topic: 'Генетика', difficulty: 1, instruction: 'Схема: AaBb × AaBb. Сколько типов гамет образует каждый родитель?', body: 'Схема: AaBb × AaBb.', answer: '4', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['punnette', 'miniTable'], examPolicy: { answerForm: 'integer', tools: ['punnette', 'miniTable'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: 'AaBb даёт 2×2=4 типа гамет: AB, Ab, aB, ab.', answer: '4' }] },
  { seedKey: 'engine-example-geography-1', subject: 'geography', n: 1, type: 'sample', topic: 'Часовые пояса', difficulty: 1, instruction: 'Схема: вылет в 10:00 из UTC+3, перелёт 8 ч, прибытие в UTC−5. Укажите местное время прибытия.', body: 'Схема: 10:00 UTC+3 → 8 ч → UTC−5.', answer: '10', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['miniTable', 'mapSvg'], examPolicy: { answerForm: 'integer', tools: ['miniTable', 'mapSvg'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: '10:00 UTC+3 = 07:00 UTC; +8 ч = 15:00 UTC; UTC−5 = 10:00.', answer: '10' }] },
  { seedKey: 'engine-example-literature-1', subject: 'literature', n: 1, type: 'sample', topic: 'Автор и произведение', difficulty: 1, instruction: 'Схема: автор → произведение. Кто написал «Отцы и дети»?', body: 'Схема: «Отцы и дети» → автор ?', answer: 'Тургенев', answerType: 'word', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['miniTable'], examPolicy: { answerForm: 'word', tools: ['miniTable'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: '«Отцы и дети» написал И. С. Тургенев.', answer: 'Тургенев' }] },
  { seedKey: 'engine-example-english-1', subject: 'english', n: 1, type: 'sample', topic: 'Grammar choice', difficulty: 1, instruction: 'Scheme: choose the correct sentence. 1) She go home. 2) She goes home.', body: 'Scheme: 1) She go home. 2) She goes home.', answer: '2', answerType: 'digits', answerStatus: 'ok', examEligible: true, source: 'engine-example', tools: ['audioPlayer', 'recorder'], examPolicy: { answerForm: 'digits', tools: ['audioPlayer', 'recorder'] }, solutions: [{ method: 'analytic', title: 'Разбор', body: 'Present Simple: she goes home.', answer: '2' }] },
];

export const passages = [];
export const variants = [];
