import { test } from 'node:test';
import assert from 'node:assert/strict';

// Минимальный localStorage для node
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const { GUIDE_STEPS, guideKey, guideStepKey, guideState, saveGuideState, clearGuideState } =
  await import('../public/js/guide/steps.js');

test('шаги гайда: уникальные id, непустые тексты, валидные селекторы', () => {
  const ids = GUIDE_STEPS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(GUIDE_STEPS.length >= 10, 'ожидается минимум 10 шагов');
  for (const s of GUIDE_STEPS) {
    assert.ok(s.title && s.text, `шаг ${s.id} без текста`);
    if (s.target) assert.equal(typeof s.target, 'string');
  }
});

test('первый визит: состояние пустое, гайд не пройден', () => {
  clearGuideState('guest');
  assert.equal(guideState('guest'), null);
  assert.equal(localStorage.getItem(guideKey('guest')), null);
});

test('прогресс сохраняется и сбрасывается', () => {
  saveGuideState('u1', { done: false, completed: false, at: 1 });
  assert.deepEqual(guideState('u1'), { done: false, completed: false, at: 1 });
  localStorage.setItem(guideStepKey('u1'), '4');
  assert.equal(localStorage.getItem(guideStepKey('u1')), '4');
  clearGuideState('u1');
  assert.equal(guideState('u1'), null);
  assert.equal(localStorage.getItem(guideStepKey('u1')), null);
});

test('ключи разделены по пользователю', () => {
  saveGuideState('guest', { done: true });
  assert.equal(guideState('user-1'), null);
  assert.notEqual(guideKey('guest'), guideKey('user-1'));
});
