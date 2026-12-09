import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreItem } from '../server/routes/attempts.js';

// Задание 27 ЕГЭ — сочинение, оценивается по критериям К1–К5 (максимум 22).
const essayTask = { _id: 'x', subject: 'russian', n: 27, answerType: 'essay', answerStatus: 'ok', answer: 'эталон' };

test('эссе без выставленных критериев не считается ошибкой', () => {
  const it = {};
  scoreItem(it, essayTask);
  assert.equal(it.pending, true);
  assert.equal(it.score, 0);
  assert.equal(it.max, 22);
});

test('проверенное эссе снимает pending и суммирует критерии', () => {
  const it = { essay: { К1: 1, К2: 3, К3: 2, К4: 1, К5: 2 } };
  scoreItem(it, essayTask);
  assert.equal(it.pending, false);
  assert.equal(it.score, 9);
});

test('пересчёт эссе после снятия оценки возвращает pending', () => {
  const it = { essay: { К1: 1 } };
  scoreItem(it, essayTask);
  assert.equal(it.pending, false);
  delete it.essay;
  scoreItem(it, essayTask);
  assert.equal(it.pending, true);
});
