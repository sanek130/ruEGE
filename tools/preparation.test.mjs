import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diagnosticSummary, planTopics, repetitionSchedule, scoreRange, skillStatus } from '../shared/preparation.js';

test('повторения проходят пять интервалов, ошибка сбрасывает цикл', () => {
  const at = Date.parse('2026-01-01T00:00:00Z');
  const first = repetitionSchedule(4, false, at);
  assert.equal(first.stage, 0);
  assert.equal(first.nextReviewAt.getTime(), at + 86400e3);
  assert.deepEqual([0, 1, 2, 3].map((stage) => (repetitionSchedule(stage, true, at).nextReviewAt - at) / 86400e3), [3, 7, 14, 30]);
  assert.deepEqual(repetitionSchedule(4, true, at), { stage: 5, resolved: true, nextReviewAt: null });
});

test('диагностика исключает непроверяемое, а план не дублирует темы', () => {
  const result = diagnosticSummary([
    { n: 9, checked: true, score: 0, max: 1 },
    { n: 17, checked: true, score: 1, max: 1 },
    { n: 16, checked: true, pending: true, score: 0, max: 1 },
  ]);
  assert.equal(result.percent, 50);
  assert.equal(result.byGroup[0].priority, 9);
  const plan = planTopics([{ n: 9, percent: 5, solved: 5, mistakes: { open: 1 } }], result);
  assert.deepEqual(plan, [{ n: 9, reason: 'Есть открытые ошибки' }]);
  assert.equal(skillStatus({ solved: 5, percent: 80, mistakes: { open: 0 } }), 'confident');
});

test('диапазон строится по двум или более пробникам и ограничен шкалой', () => {
  assert.equal(scoreRange([70]), null);
  assert.deepEqual(scoreRange([98, 91]), { low: 86, high: 100, scores: [98, 91] });
});
