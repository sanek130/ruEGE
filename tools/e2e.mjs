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

// Регистрация обязательна: тренировка создаётся только под аккаунтом.
const EMAIL = 'e2e-' + Date.now() + '@test.ru';
const [regStatus, reg] = await post('/api/auth/register', { email: EMAIL, password: 'e2e-test-123', name: 'E2E Ученик' });
check('регистрация нового ученика', regStatus === 200 && reg?.user?.email === EMAIL);
if (regStatus !== 200) process.exit(1);

const [guestStatus, guest] = await post('/api/attempts', { training: { n: 4, count: 1 } });
check('ученик может создать тренировку', guestStatus === 200 && guest?.attempt.items.length === 1);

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

// Для проверки знаменателя выбираем конкретное задание без эталона.
const unverified = catalogTasks.find((t) => t.answerType !== 'essay' && t.answerStatus === 'pending');
check('в банке есть задание, ожидающее ключ', !!unverified);
if (!unverified) process.exit(1);
const [startStatus, a2s] = await post('/api/attempts', { task: String(unverified._id) });
check('задание из поиска можно открыть отдельно', startStatus === 200 && a2s?.attempt?.items.length === 1);
if (startStatus !== 200) process.exit(1);
const id2s = a2s.attempt._id;
await post(`/api/attempts/${id2s}/items/0/check`, { answer: 'слово', state: {} });
const [, fin2] = await post(`/api/attempts/${id2s}/finish`, {});
const counted2 = fin2.attempt.items.filter((x) => !x.pending);
check(`спорные есть (${fin2.attempt.items.length - counted2.length} из ${fin2.attempt.items.length})`,
  counted2.length < fin2.attempt.items.length);
check('спорные не входят в знаменатель балла',
  fin2.attempt.maxPrimary === counted2.reduce((s, x) => s + (x.max || 0), 0));

// Повторение ошибки и фильтрация состояния после одиночного задания из банка.
const missed = byId.get(String(d2.attempt.items[0].task._id));
const missedId = String(missed._id);
const [savedStatus] = await req('/api/tasks/' + missedId + '/saved', {
  method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ saved: true }),
});
const [, saved] = await req('/api/tasks/study?n=4&status=saved');
check('отложенное задание доступно в банке', savedStatus === 200 && saved.items.some((t) => t._id === missedId));
const [, wrongSet] = await req('/api/tasks/study?n=4&status=wrong');
check('неверный ответ виден в фильтре «Ошибался»', wrongSet.items.some((t) => t._id === missedId));
const [, related] = await post('/api/attempts', { similar: missedId });
check('похожее упражнение относится к тому же номеру', related?.attempt.items[0].n === 4 && related?.attempt.items[0].task._id !== missedId);
const [, grouped] = await post('/api/attempts', { training: { status: 'saved', count: 5, bank: true } });
check('подборка учитывает все фильтры', grouped?.attempt.items.length === 1 && grouped.attempt.items[0].task._id === missedId);
const [, quick] = await post('/api/attempts', { quick: 5 });
check('короткая тренировка начинает с открытой ошибки', quick?.attempt.items.length === 3 && quick.attempt.items[0].task._id === missedId);
const [, gapSearch] = await req('/api/tasks/study?n=9&q=' + encodeURIComponent('выб..рать'));
check('поиск понимает запись пропуска из условия', gapSearch?.total > 0 && gapSearch.items.every((t) => t.n === 9 && !t.body.includes('суффиксом -а-')));

// Нарешка теперь собирается из каталога — контент вопроса заранее неизвестен.
// Отвечаем «вслепую», пока не получим ошибку, затем чиним её через повторение.
let q = (await req('/api/practice/13/next'))[1].exercise;
let rightText = null;
for (let tries = 0; tries < 6 && !rightText; tries++) {
  const pick = q.options.length - 1;
  const [, wr] = await post('/api/practice/13/answer', { id: q.id, given: pick });
  if (wr && !wr.ok) { rightText = wr.answerText; break; }
  q = (await req('/api/practice/13/next'))[1].exercise;
}
check('получили неверный ответ для проверки повторения', !!rightText);
const [, repeat] = await req('/api/practice/13/next?review=1');
check('неверный ответ попадает в повторение', !!repeat.exercise && repeat.exercise.options.includes(rightText));
if (repeat.exercise) {
  const [, shortRight] = await post('/api/practice/13/answer', {
    id: repeat.exercise.id, given: repeat.exercise.options.indexOf(rightText),
  });
  check('верный ответ убирает упражнение из повторения', shortRight.ok && shortRight.reviewCount === 0);
}

const [, faceted] = await req('/api/tasks/study?n=1,2&difficulty=1,2&material=text,key&limit=50');
check('фильтры объединяют номера и одновременно учитывают сложность и материалы',
  faceted.items.length > 0 && faceted.items.every((t) => [1, 2].includes(t.n) && [1, 2].includes(t.difficulty) && t.hasPassage && t.hasAnswer));
check('счётчики доступных соседних номеров остаются в панели',
  Number.isInteger(faceted.facets.n['3']) && faceted.facets.n['3'] > 0);
const previewTask = faceted.items.find((t) => t.canReveal);
const [, keyPreview] = await req('/api/tasks/' + previewTask._id + '/bank-answer');
check('ответ виден по отдельному запросу и отсутствует в списке',
  keyPreview.answer && !('answer' in previewTask));
const [, combinedSet] = await post('/api/attempts', {
  training: { n: '1,2', difficulty: '1,2', material: 'text,key', count: 8, bank: true },
});
check('запуск подборки применяет те же фильтры, что и список',
  combinedSet.attempt.items.length === 8 &&
  combinedSet.attempt.items.every(({ task }) => [1, 2].includes(task.n) && [1, 2].includes(task.difficulty) && task.passage));

const [, rescored] = await post(`/api/attempts/${a2.attempt._id}/items/0/check`, { answer: c2.answer });
check('повторная отправка сохраняет проверенный ответ и прежний балл',
  rescored?.item.answer === bad?.item.answer && rescored?.item.score === bad?.item.score);
const [, graded] = await post('/api/attempts', {
  training: { bank: true, gradedOnly: true, n: 22, count: 10 },
});
check('тренажёр выдаёт только задания с ключом',
  graded?.attempt.items.length > 0 && graded.attempt.items.every(({ task }) =>
    task.n === 22 && Boolean(byId.get(String(task._id))?.answer) && task.answerStatus === 'ok'));
const [, fresh] = await post('/api/attempts', {
  training: { bank: true, gradedOnly: true, n: 4, status: 'new', count: 30 },
});
const seen = new Set([missedId, ...a4.attempt.items.map(({ task }) => String(task._id))]);
check('режим новых заданий исключает уже проверенные',
  fresh?.attempt.items.length > 0 && fresh.attempt.items.every(({ task }) => !seen.has(String(task._id))));

const [, tracker] = await req('/api/stats/mistakes?status=open');
const entry = tracker.items.find((item) => item.task._id === missedId);
const [edited] = await req('/api/stats/mistakes/' + entry._id, {
  method: 'PATCH', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ reason: 'Не знаю правило', resolved: true }),
});
const [, closed] = await req('/api/stats/mistakes?status=resolved');
check('трекер сохраняет причину и закрывает ошибку',
  edited === 200 && closed.items.some((item) => item._id === entry._id && item.reason === 'Не знаю правило'));

// Перенос в аккаунт: гостевых попыток больше нет — регистрация обязательна,
// проверяем, что созданная под аккаунтом попытка видна в истории ученика.
const [, myHistory] = await req('/api/attempts/mine');
check('попытка ученика появляется в его истории',
  myHistory.items.some((attempt) => attempt._id === guest.attempt._id));

const [, diagnostic] = await post('/api/attempts', { diagnostic: true });
const [, resumed] = await post('/api/attempts', { diagnostic: true });
const [diagnosticCheck] = await post('/api/attempts/' + diagnostic.attempt._id + '/items/0/check', { answer: '1' });
check('диагностика продолжается и скрывает ключи до завершения',
  diagnostic.attempt.items.length >= 15 && diagnostic.attempt.items.length <= 25 &&
  resumed.attempt._id === diagnostic.attempt._id && diagnosticCheck === 400 &&
  diagnostic.attempt.items.every(({ task }) => !('answer' in task)));
await post('/api/attempts/' + diagnostic.attempt._id + '/finish', {});
const [, diagnosis] = await req('/api/attempts/diagnostic/latest');
check('завершённая диагностика возвращает предварительную оценку', diagnosis.result.percent === 0 && !diagnosis.active);
const [, mini] = await post('/api/attempts', { shortExam: 'mini' });
check('мини-вариант содержит 12 разных номеров и таймер 20 минут',
  mini.attempt.items.length === 12 && new Set(mini.attempt.items.map((item) => item.n)).size === 12 &&
  mini.attempt.settings.timeLimit === 20 && mini.attempt.kind === 'exam');
const [, exams] = await req('/api/variants?kind=exam&official=1&limit=1');
const examId = exams.items[0]._id;
const [, fullExam] = await post('/api/attempts', { variant: examId });
const [, practiceExam] = await post('/api/attempts', { variant: examId, variantPractice: true });
check('экзамен и тренировка заводят отдельные попытки',
  fullExam.attempt.kind === 'exam' && practiceExam.attempt.kind === 'training' &&
  fullExam.attempt._id !== practiceExam.attempt._id && !practiceExam.attempt.settings.timeLimit);

const [, timed] = await post('/api/attempts', { training: { n: 4, count: 1 } });
const target = byId.get(String(timed.attempt.items[0].task._id));
const timedId = timed.attempt._id;
await req('/api/attempts/' + timedId + '/items/0', {
  method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answer: '0', secondsSpent: 12 }),
});
const [, timedScore] = await post('/api/attempts/' + timedId + '/items/0/check', { answer: '0', secondsSpent: 9 });
const [, replay] = await post('/api/attempts', { replay: timedId, onlyWrong: true });
check('замер времени не уменьшается, а ошибки можно повторить',
  timedScore.item.secondsSpent === 12 && replay.attempt.items[0].task._id === String(target._id));
const [, historyResult] = await req('/api/attempts/mine?limit=100');
const historyRow = historyResult.items.find((attempt) => attempt._id === timedId);
check('история возвращает время и факт ответа без текста черновика',
  historyRow?.items[0].secondsSpent === 12 && historyRow.items[0].answered && !('answer' in historyRow.items[0]));

console.log(fail ? `\nПРОВАЛОВ: ${fail}` : '\nСквозной сценарий ученика пройден');
process.exit(fail ? 1 : 0);
