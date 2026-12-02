// Сквозной сценарий ученика против живого сервера: вход, тренировка,
// проверка ответов, спорные задания, завершение, статистика.
// Запуск: node tools/e2e.mjs [http://localhost:3999]  (сервер должен быть поднят)
import { catalogTasks } from '../server/lib/catalog.js';

const B = process.argv[2] || process.env.SMOKE_URL || 'http://localhost:3999';
const byId = new Map(catalogTasks.map((t) => [String(t._id), t]));
const jar = new Map();
const req = async (p, o = {}) => {
  const headers = { ...(o.headers || {}) };
  if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const r = await fetch(B + p, { ...o, headers });
  for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
  return [r.status, await r.json().catch(() => null)];
};
const post = (p, b) => req(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });

let fail = 0;
const check = (name, cond, extra = '') => { if (cond) console.log(' ✓ ' + name); else { fail++; console.log(' ✗ ' + name + ' ' + extra); } };

const [ls] = await post('/api/auth/login', { email: 'student@demo.ru', password: 'demo1234' });
check('вход ученика', ls === 200);
if (ls !== 200) process.exit(1);

// №4: эталон есть у всех, кроме одного задания
const [, a4] = await post('/api/attempts', { training: { n: 4, count: 30 } });
const id4 = a4.attempt._id;
let right = 0, scored = 0, pend = 0, wrong = 0;
for (let i = 0; i < a4.attempt.items.length; i++) {
  const [, det] = await req('/api/attempts/' + id4);
  const cat = byId.get(String(det.attempt.items[i].task._id));
  const [, r] = await post(`/api/attempts/${id4}/items/${i}/check`, { answer: cat.answer, state: {} });
  if (r?.item?.pending) { pend++; continue; }
  scored++;
  if (r.item.correct) right++; else wrong++;
}
check(`№4: все эталонные ответы засчитаны (${right}/${scored}, спорных ${pend}, ошибок ${wrong})`,
  scored > 0 && wrong === 0);

// неверный ответ не должен пройти
const [, a2] = await post('/api/attempts', { training: { n: 4, count: 1 } });
const [, d2] = await req('/api/attempts/' + a2.attempt._id);
const c2 = byId.get(String(d2.attempt.items[0].task._id));
const [, bad] = await post(`/api/attempts/${a2.attempt._id}/items/0/check`, { answer: c2.answer === '1' ? '2' : '1', state: {} });
check('неверный ответ отклонён', bad?.item?.pending || bad?.item?.correct === false);

// №15: каждое задание оценено, спорных быть не должно — все 69 разобраны по правилам.
// Статистика накопительная, поэтому сравниваем прирост за эту работу.
const [, stBefore] = await req('/api/stats/me');
const solvedBefore = stBefore.byN?.find((x) => x.n === 15)?.solved || 0;
const [, a15] = await post('/api/attempts', { training: { n: 15, count: 30 } });
const id15 = a15.attempt._id;
for (let i = 0; i < a15.attempt.items.length; i++) {
  const [, det] = await req('/api/attempts/' + id15);
  const cat = byId.get(String(det.attempt.items[i].task._id));
  await post(`/api/attempts/${id15}/items/${i}/check`, { answer: cat.answer || '1', state: {} });
}
const [, fin] = await post(`/api/attempts/${id15}/finish`, {});
const counted = fin.attempt.items.filter((x) => !x.pending);
check(`№15: все задания проверяемые (спорных ${fin.attempt.items.length - counted.length})`,
  counted.length === fin.attempt.items.length);
check('№15: балл считается по всем заданиям',
  fin.attempt.maxPrimary === counted.reduce((s, x) => s + (x.max || 0), 0));

// Статистика растёт ровно на оценённые задания.
const [, st] = await req('/api/stats/me');
const solvedAfter = st.byN?.find((x) => x.n === 15)?.solved || 0;
const delta = solvedAfter - solvedBefore;
check(`статистика выросла ровно на оценённые задания (${delta} = ${counted.length})`, delta === counted.length);

// Спорные не входят в знаменатель балла: проверяем на задании №5, где часть
// ответов ещё не выведена (статус draft) — оно должно попасть в «спорные».
const [, a2s] = await post('/api/attempts', { training: { n: 5, count: 25 } });
const id2s = a2s.attempt._id;
for (let i = 0; i < a2s.attempt.items.length; i++) {
  const [, det] = await req('/api/attempts/' + id2s);
  const cat = byId.get(String(det.attempt.items[i].task._id));
  await post(`/api/attempts/${id2s}/items/${i}/check`, { answer: cat.answer || '1', state: {} });
}
const [, fin2] = await post(`/api/attempts/${id2s}/finish`, {});
const counted2 = fin2.attempt.items.filter((x) => !x.pending);
check(`спорные есть (${fin2.attempt.items.length - counted2.length} из ${fin2.attempt.items.length})`,
  counted2.length < fin2.attempt.items.length);
check('спорные не входят в знаменатель балла',
  fin2.attempt.maxPrimary === counted2.reduce((s, x) => s + (x.max || 0), 0));

console.log(fail ? `\nПРОВАЛОВ: ${fail}` : '\nСквозной сценарий ученика пройден');
process.exit(fail ? 1 : 0);
