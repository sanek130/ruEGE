import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countdown, formatDuration } from '../shared/study-clock.js';

test('обратный отсчёт сохраняет исходный срок и останавливается на нуле', () => {
  const startedAt = '2026-01-01T12:00:00Z';
  assert.equal(countdown(startedAt, 20, Date.parse('2026-01-01T12:15:00Z')), 300000);
  assert.equal(countdown(startedAt, 20, Date.parse('2026-01-01T12:22:00Z')), 0);
  assert.equal(formatDuration(185.9), '3:05');
});
