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
];

export const passages = [];
export const variants = [];
