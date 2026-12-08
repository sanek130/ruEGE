import assert from 'node:assert/strict';
import { test } from 'node:test';
import { essayMetrics } from '../shared/essay.js';

test('считает составные слова, но не тире и знаки препинания', () => {
  assert.deepEqual(essayMetrics('Во-первых, да. —'), { words: 2, characters: 16 });
  assert.equal(essayMetrics('кто‑то всё-таки').words, 2);
  assert.equal(essayMetrics(' — ! … ').words, 0);
});
