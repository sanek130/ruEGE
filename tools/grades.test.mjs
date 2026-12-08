import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gradePlan } from '../shared/grades.js';

test('учитывает вес текущих и будущих работ', () => {
  const result = gradePlan([{ grade: 4, weight: 20 }, { grade: 5, weight: 10 }], { count: 2, weight: 15 }, 4.5);
  assert.equal(result.average, 130 / 30);
  assert.deepEqual(result.scenarios[0], { fives: 2, fours: 0, threes: 0, projected: 280 / 60 });
});

test('распознаёт недостижимую цель и существующий средний без будущих работ', () => {
  const current = [{ grade: 3, weight: 10 }];
  assert.equal(gradePlan(current, { count: 1, weight: 1 }, 4).scenarios.length, 0);
  assert.equal(gradePlan(current, { count: 0, weight: 1 }, 3).scenarios[0].projected, 3);
});

test('обрабатывает границу с дробными весами', () => {
  const result = gradePlan([{ grade: 4, weight: 0.1 }], { count: 1, weight: 0.1 }, 4.5);
  assert.equal(result.scenarios[0].fives, 1);
});
