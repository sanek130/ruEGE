import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { scoreAnswer } from '../shared/scoring.js';
import { reviewInstruction } from './content/normalize.mjs';

const { tasks } = JSON.parse(readFileSync(new URL('../server/seed/src/new-bank.json', import.meta.url), 'utf8'));

test('инструкция к рецензии соответствует числу явно обозначенных пропусков', () => {
  const instruction = 'Запишите номера в порядке А, Б, В, Г, Д.';
  const fourSlots = '(А)___ (Б)___ (В)___ (Г)___';
  assert.equal(reviewInstruction(instruction, fourSlots), 'Запишите номера в порядке А, Б, В, Г.');
  assert.equal(reviewInstruction(instruction, fourSlots + ' (Д)___'), instruction);
  for (const task of tasks.filter((entry) => entry.n === 22 && !entry.matching)) {
    assert.equal(reviewInstruction(task.instruction, task.body), task.instruction, task.seedKey);
  }
});

test('C89E42 принимает проверенное соответствие и учитывает порядок', () => {
  const task = tasks.find((entry) => entry.sourceId === 'C89E42');
  const scoringTask = { ...task, max: 2 };
  assert.equal(task.answerStatus, 'ok');
  assert.match(task.explanation, /благодаря великолепной игре/);
  assert.equal(scoreAnswer(scoringTask, '42315').score, 2);
  assert.equal(scoreAnswer(scoringTask, '42316').score, 1);
  assert.equal(scoreAnswer(scoringTask, '24315').score, 0);
});

test('в №14 принимаются выписанные слова, а не номер предложения', () => {
  const task = tasks.find((entry) => entry.sourceId === '65C40C');
  assert.equal(scoreAnswer(task, 'впоследствии также').correct, true);
  assert.equal(scoreAnswer(task, '1').correct, false);
});

test('в №26 целые номера предложений принимаются независимо от порядка', () => {
  const task = { ...tasks.find((entry) => entry.sourceId === 'A974B4'), auto: 'sentences' };
  assert.equal(scoreAnswer(task, '26, 21').correct, true);
  assert.equal(scoreAnswer(task, '21, 6').correct, false);
});
