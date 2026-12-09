import { h, icon, api, store, setUser, navigate, pageHead, empty, tag, fmtDate, fmtDateTime, plural, pluralN, toast, subject, taskMeta, requireLogin, confirmDialog, md, countUp, btnLoading } from '../core.js';
import { mistakeReasons } from '/shared/mistake-reasons.js';
import { reminder } from './study-notifications.js';
import { preparation } from './preparation.js';
import { startStudy } from './bank.js';
import { logout } from '../app.js';

function kpi(label, value, sub) {
  const v = h('div.kpi-value', value ?? '—');
  if (Number.isInteger(value)) { v.dataset.count = value; v.textContent = '0'; }
  return h('div.kpi', h('div.kpi-label', label), v, sub ? h('div.kpi-sub', sub) : null);
}

// Локальный день пользователя — совпадает с ключами st.days (сервер считает по переданному tz)
const localDay = (offset = 0) => {
  const d = new Date(Date.now() - offset * 86400e3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Лёгкий SVG-спарклайн без внешних библиотек
function sparkline(values, { w = 120, height = 32, label = '' } = {}) {
  if (!values.length) return h('span.muted.small', 'нет данных');
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 3 - (v / max) * (height - 6)).toFixed(1)}`).join(' ');
  return h('svg.spark', { viewBox: `0 0 ${w} ${height}`, width: w, height, role: 'img', 'aria-label': label, preserveAspectRatio: 'none' },
    h('title', label || 'Активность'),
    h('desc', `Заданий в день за последние ${values.length} дней: от ${Math.min(...values)} до ${Math.max(...values)}`),
    h('polyline', { points: pts, fill: 'none', class: 'spark-line' }));
}

// Шкала порогов ЕГЭ 0–100 с отметками
function thresholdScale({ attestat, vuz, forecast, goal }) {
  const mark = (value, label, cls) => value == null ? null :
    h('div.th-mark ' + cls, { style: { left: Math.max(0, Math.min(100, value)) + '%' }, title: label },
      h('span.th-pin'), h('span.th-label', label));
  return h('div.th-scale',
    h('div.th-track'),
    mark(attestat, 'Аттестат ' + attestat, 'th-att'),
    mark(vuz, 'Вуз ' + vuz, 'th-vuz'),
    mark(forecast, 'Прогноз ' + forecast, 'th-fc'),
    mark(goal, 'Цель ' + goal, 'th-goal'),
    h('div.th-ends', h('span', '0'), h('span', '100')));
}

// Тепловая сетка по номерам заданий с сортировкой
function heatGrid(tasks, byN, self) {
  const wrap = h('div.heat');
  const draw = (mode) => {
    const rows = [...tasks];
    if (mode === 'weak') rows.sort((a, b) => (byN[a.n]?.accuracy ?? 101) - (byN[b.n]?.accuracy ?? 101) || a.n - b.n);
    wrap.replaceChildren(rows.map((tm) => {
      const b = byN[tm.n];
      const lv = !b ? 0 : b.accuracy < 40 ? 1 : b.accuracy < 70 ? 2 : 3;
      return h(self ? 'a' : 'div', { class: 'heat-cell lv' + lv, href: self ? '/train/' + tm.n : undefined,
        title: `${tm.title}${b ? `: точность ${b.accuracy}%, решено ${b.solved}, верно ${b.correct}` : ''}` },
        h('div.n', tm.n), h('div.p', b ? b.accuracy + '%' : '—'), b?.mistakes?.open ? h('div.p', { style: { color: 'var(--bad)' } }, 'ошибок ' + b.mistakes.open) : null);
    }));
  };
  const seg = h('div.seg.mb', [['num', 'По номеру'], ['weak', 'По слабым местам']].map(([mode, label]) =>
    h('button', { type: 'button', class: mode === 'num' ? 'on' : '', onclick: (e) => {
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target));
      draw(mode);
    } }, label)));
  draw('num');
  // Дублёр для скринридеров: тепловая сетка — это картинки-ссылки без текста таблицы
  const srTable = h('table.sr-only', { 'aria-label': 'Точность по номерам заданий' },
    h('thead', h('tr', h('th', '№'), h('th', 'Тема'), h('th.num', 'Точность'), h('th.num', 'Решено'))),
    h('tbody', tasks.map((tm) => {
      const b = byN[tm.n];
      return h('tr', h('td.num', tm.n), h('td', tm.title),
        h('td.num', b ? b.accuracy + '%' : 'нет данных'), h('td.num', b ? b.solved : 0));
    })));
  return h('div', seg, wrap, srTable);
}

// Динамика тестовых баллов по завершённым пробникам
function examTrend(history, attestat) {
  const series = history.filter((a) => a.fullExam && a.status === 'finished' && a.secondary != null)
    .sort((a, b) => new Date(a.finishedAt) - new Date(b.finishedAt));
  if (series.length < 2) return null;
  const w = 560, height = 120, pad = 8;
  const vals = series.map((a) => a.secondary);
  const min = Math.max(0, Math.min(...vals) - 5), max = Math.min(100, Math.max(...vals) + 5);
  const X = (i) => pad + (i * (w - 2 * pad)) / (series.length - 1);
  const Y = (v) => height - pad - ((v - min) / Math.max(1, max - min)) * (height - 2 * pad);
  const pts = vals.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
  return h('svg.exam-chart', { viewBox: `0 0 ${w} ${height}`, role: 'img',
    'aria-label': 'Динамика тестовых баллов по пробникам: ' + series.map((a) => a.secondary).join(', ') },
    h('title', 'Динамика тестовых баллов по пробникам'),
    h('desc', `Результаты от ${Math.min(...vals)} до ${Math.max(...vals)} баллов из 100 по ${series.length} вариантам`),
    h('line', { x1: pad, x2: w - pad, y1: Y(attestat ?? 24), y2: Y(attestat ?? 24), class: 'exam-th' }),
    h('polyline', { points: pts, class: 'exam-line' }),
    series.map((a, i) => h('circle', { cx: X(i), cy: Y(a.secondary), r: 4, class: 'exam-dot' })));
}

function activity(days) {
  const cells = [];
  const today = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400e3);
    const key = localDay(i);
    const v = days[key] || 0;
    const lv = v === 0 ? 0 : v < 5 ? 1 : v < 15 ? 2 : 3;
    cells.push(h('span', { class: 'cal-cell lv' + lv, title: `${d.toLocaleDateString('ru-RU')}: ${pluralN(v, 'задание', 'задания', 'заданий')}` }));
  }
  return h('div.cal', cells,
    h('div.cal-legend', h('span', 'Меньше'), [0, 1, 2, 3].map((lv) => h('i', { class: 'cal-cell lv' + lv })), h('span', 'Больше')));
}

// Смещение часового пояса пользователя в минутах к востоку от UTC —
// сервер считает «дни» активности в этом поясе.
const tzParam = () => -new Date().getTimezoneOffset();

function statsView(st, { self }) {
  const t = st.totals;
  const s = subject();
  const byN = Object.fromEntries(st.byN.map((b) => [b.n, b]));
  const kindName = { exam: 'Пробник', training: 'Тренировка', mistakes: 'Ошибки' };
  const weakest = st.byN.filter((row) => row.solved > 0).sort((a, b) => a.accuracy - b.accuracy || b.solved - a.solved).slice(0, 3);
  const trainerSummary = (rows, label, href) => {
    const total = rows.reduce((acc, row) => acc + row.answered, 0);
    const correct = rows.reduce((acc, row) => acc + row.correct, 0);
    return h('div', h('strong', label), h('p.muted.small', total ? `Верно ${correct} из ${total} · ${Math.round(100 * correct / total)}%` : 'Пока нет ответов'),
      self ? h('a.link-btn', { href }, 'Открыть') : null);
  };
  // Прогноз и динамика по завершённым пробникам
  const exams = st.history.filter((a) => a.fullExam && a.status === 'finished' && a.secondary != null)
    .sort((a, b) => new Date(a.finishedAt) - new Date(b.finishedAt));
  const recentScores = exams.slice(-3).map((a) => a.secondary);
  const forecast = recentScores.length ? Math.round(recentScores.reduce((a, b) => a + b, 0) / recentScores.length) : null;
  const forecastRange = recentScores.length > 1 ? [Math.min(...recentScores), Math.max(...recentScores)] : null;
  // Динамика «решено заданий»: последние 7 дней против предыдущих 7
  const solved7 = Array.from({ length: 7 }, (_, i) => st.days[localDay(i + 1)] || 0).reduce((a, b) => a + b, 0);
  const solvedPrev7 = Array.from({ length: 7 }, (_, i) => st.days[localDay(i + 8)] || 0).reduce((a, b) => a + b, 0);
  const solvedDelta = solved7 - solvedPrev7;
  const solvedSpark = Array.from({ length: 14 }, (_, i) => st.days[localDay(13 - i)] || 0);
  const hero = h('section.card.hero-stat.stack',
    h('div.kpi-label', 'Прогноз баллов ЕГЭ'),
    forecast != null
      ? h('div.hero-num', `~${forecast}`, h('span.hero-of', 'из 100'))
      : h('div.hero-num', '—'),
    h('p.muted.small', forecast != null
      ? `Среднее последних ${pluralN(recentScores.length, 'пробника', 'пробников', 'пробников')}` +
        (forecastRange ? ` · диапазон ${forecastRange[0]}–${forecastRange[1]}` : '') +
        ` · всего завершено пробников: ${exams.length}`
      : `Для прогноза решите ещё ${Math.max(1, 30 - t.solved)} ${plural(Math.max(1, 30 - t.solved), 'задание', 'задания', 'заданий')} или пройдите пробный вариант`),
    forecast != null || st.user.targetScore != null
      ? thresholdScale({ attestat: s.thresholds.attestat, vuz: s.thresholds.vuz, forecast, goal: st.user.targetScore ?? null }) : null);
  const root = h('div',
    hero,
    h('div.kpis',
      h('div.kpi', h('div.kpi-label', 'Решено заданий'),
        h('div.kpi-value', t.solved),
        h('div.kpi-sub', `верно ${t.right} · точность ${t.percent}%`),
        sparkline(solvedSpark, { label: 'Заданий в день за 2 недели' }),
        h('div.kpi-delta ' + (solvedDelta >= 0 ? 'ok' : 'bad'), (solvedDelta >= 0 ? '▲ ' : '▼ ') + Math.abs(solvedDelta) + ' к прошлой неделе')),
      kpi('Точность', t.percent + '%', `верных ответов ${t.right} из ${t.solved}`),
      kpi('Стрик', st.user.streak?.current || 0, `дней подряд · рекорд ${st.user.streak?.best || 0}`),
      kpi('Ошибок на разбор', t.openMistakes, `подсказок открыто: ${t.hints}, правил: ${t.rules}`),
    ),
    h('div.section.grid.grid-2',
      h('div.card', h('h3', 'Активность за 12 недель'), activity(st.days),
        h('p.small.muted.mt', 'Чем ярче клетка, тем больше заданий решено в этот день.')),
      exams.length ? h('div.card.stack', h('h3', 'Результаты пробников'),
        examTrend(st.history, s.thresholds.attestat),
        h('p.small.muted', `Тестовый балл — по шкале 0–100. Средний: ${t.avgSecondary ?? '—'}${t.avgPrimary != null ? ` · первичных ${t.avgPrimary}/50` : ''}.`)) :
        h('div.card.stack', h('h3', 'Пороги ЕГЭ'),
          h('p.small.muted', `Аттестат — ${s.thresholds.attestat} тестовых баллов, поступление в вуз — ${s.thresholds.vuz}. Максимум ${s.maxPrimary} первичных = 100 тестовых.`),
          thresholdScale({ attestat: s.thresholds.attestat, vuz: s.thresholds.vuz, forecast: null, goal: st.user.targetScore ?? null }),
          h('p.muted.small', `Решите ещё ${Math.max(1, 30 - t.solved)} ${plural(Math.max(1, 30 - t.solved), 'задание', 'задания', 'заданий')} для прогноза`)),
    ),
    h('div.section', h('h2.section-title', 'По номерам заданий'),
      h('div.heat-legend',
        h('span.tag', 'нет данных'), h('span.tag', { style: { background: 'var(--bad-bg, #f8d7da)' } }, 'точность < 40%'),
        h('span.tag', { style: { background: 'var(--warn-bg, #fff3cd)' } }, '40–70%'), h('span.tag', { style: { background: 'var(--ok-bg, #d4edda)' } }, '> 70%')),
      heatGrid(s.tasks, byN, self)),
    h('div.section', h('h2.section-title', 'История'),
      st.history.length ? h('div.table-wrap', h('table.table',
        h('thead', h('tr', h('th', 'Работа'), h('th', 'Тип'), h('th.num', 'Баллы'), h('th.num', 'Подсказки / правила'), h('th', 'Дата'))),
        h('tbody', st.history.map((a) => h('tr',
          h('td', h('a', { href: '/solve/' + a._id }, a.title || 'Без названия'), a.assignment ? h('span.tag.tag-accent', { style: { marginLeft: '6px' } }, 'от учителя') : null),
          h('td', kindName[a.kind] || a.kind, a.status === 'active' ? h('span.muted', ' · в процессе') : null),
          h('td.num', a.fullExam && a.status === 'finished' ? h('b', a.secondary) : `${a.primary}/${a.maxPrimary}`),
          h('td.num', `${a.hints} / ${a.rules}`),
          h('td.muted', fmtDateTime(a.finishedAt || a.startedAt))))))) : empty('Пока пусто', 'Решите тренировку или вариант.', h('a.btn.btn-primary', { href: '/train' }, 'К тренировкам'))),
  );
  root.querySelectorAll('[data-count]').forEach((el) => countUp(el));
  return root;
}

export async function me() {
  if (!store.user) {
    const { items } = await api('/attempts/mine?limit=8');
    const active = items.find((item) => item.status === 'active');
    return h('div.study-flow.stack', pageHead('Личный кабинет', 'Занимайтесь сразу и сохраняйте статистику после входа'),
      h('section.card.stack', h('h2', 'Что сделать сегодня'),
        h('div.row',
          h('a.btn.btn-primary', { href: active ? '/solve/' + active._id : '/trainer' }, active ? 'Продолжить тренировку' : 'Начать тренировку'),
          h('a.btn.btn-ghost', { href: '/quick-notes' }, 'Повторить правило'),
          h('a.btn.btn-ghost', { href: '/essay' }, 'Написать сочинение'))),
      h('div.notice', h('a.link-btn', { href: '/login?next=/me' }, 'Войти и перенести гостевые попытки')));
  }
  const [st, guest] = await Promise.all([api('/stats/me?tz=' + tzParam()), api('/attempts/guest-progress')]);
  const u = store.user;
  const active = st.history.find((item) => item.status === 'active');
  const weak = st.byN.filter((row) => row.solved > 0 && row.accuracy < 80).sort((a, b) => a.accuracy - b.accuracy)[0];
  const actions = [
    [active ? 'Продолжить тренировку' : 'Решить тренировку', active ? '/solve/' + active._id : weak ? '/trainer?n=' + weak.n : '/trainer'],
    st.totals.openMistakes ? ['Повторить ошибки', '/mistakes'] : ['Пройти короткую подборку', '/trainer'],
    ['Повторить теорию', '/quick-notes'],
    ['Написать сочинение', '/essay'],
  ];
  const name = h('input.input', { value: u.name || '', placeholder: 'ФИО' });
  const target = h('input.input', { type: 'number', min: 0, max: 100, value: u.targetScore ?? '', placeholder: 'Например, 75' });
  const oldP = h('input.input', { type: 'password', placeholder: 'Текущий пароль', autocomplete: 'current-password' });
  const newP = h('input.input', { type: 'password', placeholder: 'Новый пароль', autocomplete: 'new-password' });
  const roleNames = { student: 'Ученик', teacher: 'Учитель', admin: 'Администратор' };
  const settings = h('div.card.stack',
    h('h3', 'Профиль'),
    h('label.field', h('span.label', 'ФИО (видно учителю)'), name),
    h('label.field', h('span.label', 'Цель в тестовых баллах (0–100)'), target),
    h('div.row', h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => { const r = await api('/auth/me', { method: 'PATCH', body: { name: name.value } }); setUser(r.user); toast('Сохранено', 'ok'); } }, 'Сохранить имя'),
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { const r = await api('/auth/me', { method: 'PATCH', body: { targetScore: target.value === '' ? null : Number(target.value) } }); setUser(r.user); toast('Цель сохранена', 'ok'); navigate('/me', { replace: true }); } }, 'Сохранить цель'),
      u.role === 'student' ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { if (!(await confirmDialog('Переключить аккаунт в режим учителя? Появится кабинет для создания заданий, вариантов и классов.', { ok: 'Стать учителем' }))) return; const r = await api('/auth/me', { method: 'PATCH', body: { role: 'teacher' } }); setUser(r.user); toast('Теперь вам доступен кабинет учителя', 'ok'); navigate('/teacher'); } }, 'Я учитель') : null),
    h('details', h('summary.small', { style: { cursor: 'pointer' } }, 'Сменить пароль'), h('div.stack.mt', oldP, newP, h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { await api('/auth/me', { method: 'PATCH', body: { password: oldP.value, newPassword: newP.value } }); oldP.value = newP.value = ''; toast('Пароль изменён', 'ok'); } }, 'Сменить пароль'))),
    h('button.btn.btn-danger.btn-sm', { type: 'button', onclick: logout }, icon('logout', 14), 'Выйти'),
  );
  return h('div.study-flow',
    pageHead(u.name ? 'Привет, ' + u.name : 'Личный кабинет', `${roleNames[u.role]} · ${u.email} · с нами с ${fmtDate(u.createdAt)}`,
      h('div.row', h('a.btn.btn-ghost', { href: '/bank?status=saved' }, icon('bookmark', 16), 'Отложенные'),
        h('a.btn.btn-ghost', { href: '/bank?status=wrong' }, icon('repeat', 16), 'Задания с ошибками'))),
    guest.count ? h('section.card.stack.mb', h('h2', 'Гостевые попытки'),
      h('p', `На этом устройстве найдено попыток: ${guest.count}.`),
      h('div.row', h('button.btn.btn-primary', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, async () => {
        const { moved } = await api('/attempts/guest-progress', { method: 'POST' });
        toast(`Перенесено попыток: ${moved}`, 'ok');
        navigate('/me', { replace: true });
      }) }, 'Перенести в аккаунт'))) : null,
    reminder(st),
    h('section.card.stack', h('h2', 'Что сделать сегодня'),
      h('div.row', actions.map(([label, href], index) => h('a', { class: 'btn ' + (index ? 'btn-ghost' : 'btn-primary'), href }, label))),
      h('div.chips',
        h('a.link-btn', { href: '/skills' }, 'Карта навыков'),
        h('a.link-btn', { href: '/diagnostic' }, 'Диагностика'),
        h('a.link-btn', { href: '/study-plan' }, 'Персональный план'),
        h('a.link-btn', { href: '/forecast' }, 'Прогноз'),
        h('a.link-btn', { href: '#student-progress' }, 'Мой прогресс'),
        h('a.link-btn', { href: '#student-settings' }, 'Настройки'),
        h('a.link-btn', { href: '/bookmarks' }, 'Закладки'),
        h('a.link-btn', { href: '/history' }, 'История тренировок'),
        h('a.link-btn', { href: '/topic-stats' }, 'Статистика по темам'),
        h('a.link-btn', { href: '/notifications' }, 'Уведомления'),
        h('a.link-btn', { href: '/invite' }, 'Пригласить друга'),
        h('a.link-btn', { href: '/achievements' }, 'Достижения'),
        h('a.link-btn', { href: '/data-export' }, 'Мои данные'),
        h('a.link-btn', { href: '/my-reports' }, 'Мои жалобы'),
        h('a.link-btn', { href: '/exam-prep' }, 'Перед экзаменом'))),
    preparation(st, u._id),
    h('div', { id: 'student-progress' }, statsView(st, { self: true })),
    h('div.section.grid.grid-2', { id: 'student-settings' }, settings),
  );
}

export async function student({ params }) {
  if (!requireLogin()) return h('div');
  const [st, ms] = await Promise.all([api('/stats/user/' + params.id + '?tz=' + tzParam()), api('/stats/mistakes/user/' + params.id + '?status=open')]);
  return h('div',
    h('button.link-btn.mb', { type: 'button', onclick: () => history.back() }, icon('chevronL', 15), 'Назад'),
    pageHead(st.user.name || 'Ученик', `${['teacher', 'admin'].includes(store.user?.role) ? st.user.email + ' · ' : ''}последний визит ${fmtDateTime(st.user.lastSeen) || '—'}`),
    statsView(st, { self: false }),
    h('div.section', h('h2.section-title', 'Открытые ошибки ученика'), ms.items.length ? mistakesList(ms.items, { readonly: true }) : h('p.muted', 'Открытых ошибок нет.')),
  );
}

function mistakesList(items, { readonly = false, onUpdate } = {}) {
  return h('div.table-wrap', h('table.table',
    h('thead', h('tr', h('th.num', '№'), h('th', 'Задание'), h('th', 'Последний ответ'), h('th', 'Верный'), h('th.num', 'Ошибок'), h('th.num', 'Прогресс'), readonly ? null : h('th', 'Причина и действия'))),
    h('tbody', items.map((m) => h('tr',
      h('td.num', h('b', m.n)),
      h('td', { style: { whiteSpace: 'normal', minWidth: '240px' } }, h('details', h('summary', (m.task.instruction || '').slice(0, 110) || taskMeta(m.n)?.title),
        h('p', m.task.instruction),
        m.task.explanation ? h('div.prose', { html: md(m.task.explanation) }) : null,
        h('a.link-btn', { href: '/theory/zadanie-' + m.n }, 'Правило по теме'),
        m.nextReviewAt && !m.resolved ? h('p.small.muted', 'Следующее повторение: ' + fmtDateTime(m.nextReviewAt)) : null,
        m.lastWrongAt ? h('p.small.muted', 'Последняя ошибка: ' + fmtDateTime(m.lastWrongAt)) : null)),
      h('td', h('span.cell.cell-bad', { style: { padding: '0 8px' } }, m.lastAnswer || 'пусто')),
      h('td', h('span.cell.cell-ok', { style: { padding: '0 8px' } }, String(m.task.answer || '').split('|')[0] || '—')),
      h('td.num', m.wrongCount),
      h('td.num', m.resolved ? tag('Закрыта', 'ok') : tag(m.streak || m.wrongCount > 1 ? 'На повторении' : 'Новая', m.streak ? 'warn' : '')),
      readonly ? null : h('td', h('div.stack',
        h('select.input', { 'aria-label': 'Причина ошибки', onchange: (event) => onUpdate(m, { reason: event.target.value || null }) },
          h('option', { value: '' }, 'Выбрать причину'),
          mistakeReasons.map((value) => h('option', { value, selected: m.reason === value }, value))),
        h('div.row',
          !m.resolved ? h('button.link-btn', { type: 'button', onclick: () => onUpdate(m, { resolved: true }) }, 'Понятно') : null,
          h('button.link-btn', { type: 'button', onclick: () => startStudy({ similar: m.task._id }) }, 'Похожее')))),
    )))));
}

export async function mistakes({ query = {} } = {}) {
  if (!requireLogin('Работа над ошибками доступна после входа')) return h('div');
  let status = query.status === 'due' ? 'due' : 'open';
  const cause = h('select.input', null, h('option', { value: '' }, 'Все причины'),
    mistakeReasons.map((value) => h('option', { value }, value)));
  cause.addEventListener('change', () => load());
  const box = h('div');
  const head = h('div');
  async function load() {
    const { items } = await api('/stats/mistakes?status=' + status);
    const byN = {};
    for (const m of items) if (!m.resolved) byN[m.n] = (byN[m.n] || 0) + 1;
    head.replaceChildren(
      Object.keys(byN).length ? h('div.card.mb',
        h('div.row-between', h('div', h('b', 'Разобрать ошибки'), h('div.muted.small', 'Повторяйте задания через 1, 3, 7, 14 и 30 дней. Новая ошибка возвращает карточку к началу цикла.')),
          h('button.btn.btn-primary', { type: 'button', onclick: () => startM() }, icon('repeat', 16), 'Решать все')),
        h('div.chips.mt', Object.entries(byN).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => h('button.chip', { type: 'button', title: taskMeta(n)?.title, onclick: () => startM(Number(n)) }, `№${n}`, h('span.tag.tag-bad', c))))) : null,
    );
    const filtered = cause.value ? items.filter((m) => m.reason === cause.value) : items;
    box.replaceChildren(filtered.length ? mistakesList(filtered, { onUpdate: async (m, change) => {
      await api('/stats/mistakes/' + m._id, { method: 'PATCH', body: change });
      await load();
    } }) :
      empty(status === 'open' ? 'Ошибок нет' : 'Список пуст', status === 'open' ? 'Ошибки из тренировок и вариантов появятся здесь автоматически.' : '', h('a.btn.btn-primary', { href: '/train' }, 'К тренировкам')));
  }
  async function startM(n) {
    const r = await api('/attempts', { method: 'POST', body: { mistakes: { n, due: status === 'due' } } });
    navigate('/solve/' + r.attempt._id);
  }
  const seg = h('div.seg', [['open', 'На разбор'], ['due', 'Пора повторить'], ['new', 'Новые'], ['repeat', 'Повторные'], ['resolved', 'Разобранные'], ['', 'Все']].map(([k, l]) => h('button', { type: 'button', class: status === k ? 'on' : '', onclick: (e) => { status = k; seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); load(); } }, l)));
  await load();
  return h('div', pageHead('Работа над ошибками', 'Все задания, где вы ошиблись, собраны по номерам.', seg), head, h('label.field.mb', h('span.label', 'Причина'), cause), box);
}
