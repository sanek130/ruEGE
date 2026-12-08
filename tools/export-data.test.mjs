import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from '../shared/export-data.js';

test('CSV экранирует поля и нейтрализует пользовательские формулы', () => {
  assert.equal(toCsv([['До, после', 'В кавычках "да"', ' =2+2', -4]]),
    '\uFEFF"До, после","В кавычках ""да""","\' =2+2","-4"\r\n');
});
