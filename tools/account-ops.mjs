import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.argv[2] || 'http://127.0.0.1:3999';
function client() {
  const cookies = new Map();
  return async (url, method = 'GET', body) => {
    const headers = { cookie: [...cookies.values()].join('; ') };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(base + '/api' + url, { method, headers, body: JSON.stringify(body) });
    for (const set of response.headers.getSetCookie()) {
      const pair = set.split(';')[0];
      cookies.set(pair.split('=')[0], pair);
    }
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  };
}
const admin = client();
const student = client();
const friend = client();
assert.equal((await admin('/auth/login', 'POST', { email: 'admin@demo.ru', password: 'demo1234' })).status, 200);
assert.equal((await student('/auth/login', 'POST', { email: 'student@demo.ru', password: 'demo1234' })).status, 200);
assert.equal((await student('/admin-tools/log')).status, 403);
const { body: invite } = await student('/account-tools/invites');
assert.match(invite.code, /^[\w-]{12}$/);
assert.equal((await friend('/auth/register', 'POST', { email: randomUUID() + '@example.test',
  password: 'test-password', inviteCode: invite.code, name: 'Проверка приглашения' })).status, 200);
const { body: training } = await friend('/attempts', 'POST', { training: { n: 4, count: 1 } });
assert.equal((await friend('/attempts/' + training.attempt._id + '/items/0/check', 'POST', { answer: '1' })).status, 200);
assert.equal((await friend('/account-tools/invites')).body.unlocked, true);
assert.equal((await student('/account-tools/invites')).body.invites[0].qualified, true);

const item = { n: 4, type: 'mix', difficulty: 1, answerType: 'digits', instruction: 'Проверка импорта ' + randomUUID(),
  body: '1) звонИт\n2) звОнит', answer: '1', explanation: 'В слове звонИт ударение на последнем слоге.' };
const preview = await admin('/admin-tools/import/tasks', 'POST', { tasks: [item] });
assert.equal(preview.body.rows[0].status, 'ready');
assert.equal((await admin('/admin-tools/import/tasks', 'POST', { tasks: [item], commit: true })).body.created, 1);
assert.equal((await admin('/admin-tools/import/tasks', 'POST', { tasks: [item], commit: true })).body.created, 0);
const { body: moderation } = await friend('/reports', 'POST', {
  task: training.attempt.items[0].task._id, reason: 'answer', message: 'Проверьте ударение в строке.',
});
assert.equal((await student('/reports/' + moderation.report._id, 'PATCH', { status: 'working' })).status, 403);
assert.equal((await admin('/reports/' + moderation.report._id, 'PATCH', { status: 'working' })).status, 200);
assert.equal((await friend('/reports/mine')).body.items[0].status, 'working');
const { body: exported } = await friend('/account-tools/export');
assert.equal(exported.attempts.length, 1);
assert.equal(exported.attempts[0]._id, training.attempt._id);
assert.equal('passwordHash' in exported.profile, false);
const { body: log } = await admin('/admin-tools/log');
assert.ok(log.items.some((entry) => entry.action === 'tasks.import'));
assert.ok(log.items.some((entry) => entry.action === 'account.export'));
assert.ok(log.items.some((entry) => entry.action === 'report.update'));
const refused = await fetch(base + '/api/analytics/events', { method: 'POST',
  headers: { origin: 'https://other.example.test', 'content-type': 'application/json' },
  body: JSON.stringify({ event: 'home.view', visitor: 'a'.repeat(32) }),
});
assert.equal(refused.status, 403);
assert.equal((await admin('/analytics/experiment', 'PUT', { active: true })).status, 200);
const visitor = 'a'.repeat(32);
const record = { event: 'home.view', visitor, experiment: 'home_cta_v1' };
assert.equal((await friend('/analytics/events', 'POST', record)).status, 204);
await friend('/analytics/events', 'POST', record);
const { body: dashboard } = await admin('/analytics/dashboard?days=7');
assert.equal(dashboard.experiment.a.seen + dashboard.experiment.b.seen, 1);
assert.equal((await admin('/analytics/experiment', 'PUT', { active: false })).body.active, false);
const anotherSession = client();
assert.equal((await anotherSession('/auth/login', 'POST', { email: exported.profile.email, password: 'test-password' })).status, 200);
assert.equal((await friend('/auth/me', 'PATCH', { password: 'test-password', newPassword: 'new-test-password' })).status, 200);
assert.equal((await anotherSession('/account-tools/export')).status, 401);
assert.equal((await friend('/account-tools/export')).status, 200);
assert.equal((await friend('/account-tools/me', 'DELETE', { password: 'bad-password' })).status, 400);
assert.equal((await friend('/account-tools/me', 'DELETE', { password: 'new-test-password' })).status, 200);
assert.equal((await friend('/account-tools/export')).status, 401);
console.log('Проверены приглашение, права администратора, идемпотентный импорт, жалоба, экспорт, отказ межсайтового запроса, A/B и удаление аккаунта');
