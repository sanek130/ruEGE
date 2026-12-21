import assert from 'node:assert/strict';

const base = 'http://localhost:3000/api';
const login = async (email) => {
  const response = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'demo1234' }) });
  assert.equal(response.status, 200, await response.text());
  const cookies = (response.headers.getSetCookie?.() || []).map((value) => value.split(';')[0]).join('; ');
  assert.ok(cookies.includes('ruege_token='));
  return cookies;
};
const student = await login('student@demo.ru');
const second = await login('student2@demo.ru');
const account = () => fetch(base + '/account-tools/export', { headers: { cookie: student } }).then((r) => r.json());
const initial = await account();
const preference = { grade: '11', target: 88, date: '2027-06-01', weekly: 150, weak: 5 };
assert.ok(!initial.attempts.some((a) => a.kind === 'guide'), 'тестовая попытка гайда уже существует');

const draft = await fetch(base + '/attempts', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: student },
  body: JSON.stringify({ guide: preference }) });
assert.equal(draft.status, 200);
const first = await draft.json();
assert.equal(first.attempt.kind, 'guide');
assert.equal(first.attempt.mode, 'guide');
assert.ok(first.attempt.items.length > 0);
assert.equal(first.attempt.items.length, 1);
const itemId = first.attempt._id + '/items/0';
const answerIndex = first.attempt.items[0].task.answer.split('|').findIndex((value) => value === first.attempt.items[0].task.answer) >= 0 ? 0 : 0;

let attempt = await fetch(base + '/attempts/' + first.attempt._id, { headers: { cookie: student } }).then((r) => r.json());
assert.equal(attempt.attempt.items[0].task.answerStatus, 'pending');
assert.equal(attempt.attempt.items[0].task.answer, undefined, 'непроверенный ответ не должен публиковаться');
const checked = await fetch(base + '/attempts/' + itemId + '/check', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: student },
  body: JSON.stringify({ answer: '1', state: {}, secondsSpent: 12 }) });
assert.equal(checked.status, 200, await checked.clone().text());
attempt = await checked.json();
assert.equal(attempt.item.correct, true);
assert.equal(attempt.item.pending, false);
assert.equal(attempt.item.task.answer, '1');
assert.ok(attempt.item.task.explanation);

const guestDraft = await fetch(base + '/attempts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guide: preference }) });
assert.equal(guestDraft.status, 200, await guestDraft.clone().text());
const guestAttempt = await guestDraft.json();
const guestCheck = await fetch(base + '/attempts/' + guestAttempt.attempt._id + '/items/0/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answer: '1' }) });
assert.equal(guestCheck.status, 200, await guestCheck.clone().text());
assert.equal((await guestCheck.json()).item.correct, true);

const activeRepeat = await fetch(base + '/attempts', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: student }, body: JSON.stringify({ guide: preference }) });
assert.equal(activeRepeat.status, 409, await activeRepeat.clone().text());
const finishedRepeat = await fetch(base + '/attempts', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: student }, body: JSON.stringify({ guide: preference }) });
assert.equal(finishedRepeat.status, 200, await finishedRepeat.clone().text());
const repeated = await finishedRepeat.json();
assert.equal(repeated.attempt.items[0].task._id, first.attempt.items[0].task._id);
assert.equal(repeated.attempt.items[0].task.explanation, first.attempt.items[0].task.explanation);
const otherAccount = await fetch(base + '/attempts', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: second }, body: JSON.stringify({ guide: preference }) });
assert.equal(otherAccount.status, 200, await otherAccount.clone().text());
const other = await otherAccount.json();
assert.notEqual(other.attempt.items[0].task._id, first.attempt.items[0].task._id);
console.log('guide API verified', { selectedTask: first.attempt.items[0].task._id, correct: attempt.item.correct });
