// Smoke-прогон живого сервера: тренажёры, нарешка и страницы.
// Запуск: node tools/smoke.mjs [базовый URL] [число вопросов на категорию]
// Перед запуском поднимите сервер (npm run dev или MEMORY_DB=1 npm start).
const BASE = process.argv[2] || process.env.SMOKE_URL || 'http://localhost:3999';
const DEPTH = Number(process.argv[3]) || 40;

let cookie = process.env.RUEGE_TOKEN ? 'ruege_token=' + process.env.RUEGE_TOKEN : '';
const get = async (p) => {
  const r = await fetch(BASE + p, { headers: cookie ? { cookie } : {} });
  if (!cookie) cookie = r.headers.getSetCookie()?.[0]?.split(';')[0] || '';
  return [r.status, await r.json().catch(() => null)];
};

let fail = 0;
const bad = (msg) => { fail++; console.log(' ✗ ' + msg); };

// 1. Тренажёр: каждая категория должна отдавать вопрос на каждом запросе
const [, cats] = await get('/api/drill/categories');
for (const c of cats) {
  const kinds = {};
  let errors = 0;
  for (let i = 0; i < DEPTH; i++) {
    const [st, d] = await get(`/api/drill/${c.id}/next`);
    const q = d?.question;
    if (st !== 200 || !q) { errors++; continue; }
    kinds[q.kind] = (kinds[q.kind] || 0) + 1;
    if (q.kind === 'choice') {
      // Вариантов может быть 2–4: у коротких слов ударений всего два-три прочтения.
      if (!Array.isArray(q.options) || q.options.length < 2) errors++;
      if (new Set(q.options).size !== q.options.length) errors++;   // дубли в вариантах
      if (!q.q) errors++;
    } else if (q.kind === 'task') {
      if (!q.taskId) errors++;
    } else errors++;
  }
  const line = `${c.id.padEnd(10)} ${JSON.stringify(kinds).padEnd(26)} ошибок: ${errors}`;
  if (errors) bad(line); else console.log(' ✓ ' + line);
}

// 2. Нарешка: каждый номер должен отдавать упражнение
const [, metas] = await get('/api/practice/meta');
for (const m of metas) {
  const [st, d] = await get(`/api/practice/${m.n}/next`);
  if (st !== 200 || !d?.exercise) bad(`practice ${m.n}: ${st}`);
}
console.log(` ✓ нарешка: номеров ${metas.length}, все отдают упражнение`);

// 3. Ответ проверяется и возвращает разбор
const [, q1] = await get('/api/drill/roots/next');
if (q1?.question) {
  const r = await fetch(BASE + '/api/drill/roots/answer', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ qid: q1.question.id, chosen: 0 }),
  });
  const st = r.status;
  if (st !== 200) bad(`POST /api/drill/roots/answer → ${st}`);
  else console.log(' ✓ проверка ответа работает');
}

// 4. Страницы приложения отдают 200
for (const p of ['/', '/drill', '/drill/stress', '/practice', '/practice/4', '/practice/15',
  '/train', '/train/4', '/trainer', '/grades', '/theory-test', '/quick-notes', '/essay', '/exam-prep', '/me', '/variants', '/theory', '/theory/kak-reshat', '/theory/zadanie-1', '/theory/zadanie-27']) {
  const r = await fetch(BASE + p);
  if (r.status !== 200) bad(`страница ${p} → ${r.status}`);
}
console.log(' ✓ страницы отвечают');

console.log(fail ? `\nПРОВАЛОВ: ${fail}` : '\nВсе проверки пройдены');
process.exit(fail ? 1 : 0);
