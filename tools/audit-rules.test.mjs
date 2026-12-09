import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rules, ruleMap } from '../shared/subjects/russian-rules.js';

test('ключи правил уникальны и все доступны через ruleMap', () => {
  const keys = rules.map((r) => r.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.ok(ruleMap[k], `нет правила ${k}`);
  assert.match(ruleMap.paronimy.text, /одеть/);
});
