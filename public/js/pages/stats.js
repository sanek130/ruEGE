import { h, icon, api, store, setUser, navigate, pageHead, empty, tag, fmtDate, fmtDateTime, pluralN, toast, subject, taskMeta, requireLogin, confirmDialog, md, countUp, btnLoading } from '../core.js';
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

function activity(days) {
  const cells = [];
  const today = new Date(Date.now() + 3 * 3600e3);
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400e3).toISOString().slice(0, 10);
    const v = days[d] || 0;
    const lv = v === 0 ? 0 : v < 5 ? 1 : v < 15 ? 2 : 3;
    cells.push(h('span', { class: 'cal-cell lv' + lv, title: `${d}: ${pluralN(v, 'задание', 'задания', 'заданий')}` }));
  }
  return h('div.cal', cells);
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
  const root = h('div',
    h('div.kpis',
      kpi('Решено заданий', t.solved, `верно ${t.right} · точность ${t.percent}%`),
      kpi('Средний балл за пробник', t.avgSecondary, t.exams
        ? `тестовых из 100 · первичных ${t.avgPrimary ?? '—'}/50 · ${pluralN(t.exams, 'вариант', 'варианта', 'вариантов')}, лучший — ${t.bestSecondary}`
        : 'тестовых из 100 · полных вариантов ещё нет'),
      kpi('Стрик', st.user.streak?.current || 0, `дней подряд · рекорд ${st.user.streak?.best || 0}`),
      kpi('Ошибок на разбор', t.openMistakes, `подсказок открыто: ${t.hints}, правил: ${t.rules}`),
    ),
    h('div.section.grid.grid-2',
      h('div.card', h('h3', 'Активность за 12 недель'), activity(st.days), h('p.small.muted.mt', 'Чем ярче клетка, тем больше заданий решено в этот день.')),
      h('div.card', h('h3', 'Пороги ЕГЭ'), h('p.small.muted', `Аттестат — ${s.thresholds.attestat} тестовых баллов, поступление в вуз — ${s.thresholds.vuz}. Максимум ${s.maxPrimary} первичных = 100 тестовых.`),
        t.avgSecondary != null ? h('div', { class: 'bar ' + (t.avgSecondary < s.thresholds.attestat ? 'bad' : t.avgSecondary < 70 ? 'warn' : '') }, h('span', { style: { width: t.avgSecondary + '%' } })) : h('p.muted.small', 'Решите полный пробный вариант, чтобы увидеть прогноз.')),
    ),
    h('div.section.grid.grid-2',
      h('div.card.stack', h('h3', 'Результаты коротких упражнений'),
        trainerSummary(st.drill || [], 'Тренинг теории', '/drill'), trainerSummary(st.practice || [], 'Нарешка теории', '/practice')),
      h('div.card.stack', h('h3', 'Темы для повторения'),
        weakest.length ? weakest.map((row) => h('div.row-between', h(self ? 'a' : 'span', { href: self ? '/train/' + row.n : undefined },
          `№ ${row.n}. ${taskMeta(row.n)?.title || ''}`), h('span.muted', `точность ${row.accuracy}% · решено ${row.solved} · ошибок ${row.solved - row.correct}`))) : h('p.muted', 'Здесь появятся темы после первых решений.'))),
    h('div.section', h('h2.section-title', 'По номерам заданий'),
      h('div.heat', s.tasks.map((tm) => {
        const b = byN[tm.n];
        const lv = !b ? 0 : b.accuracy < 40 ? 1 : b.accuracy < 70 ? 2 : 3;
        return h(self ? 'a' : 'div', { class: 'heat-cell lv' + lv, href: self ? '/train/' + tm.n : undefined, title: `${tm.title}${b ? `: точность ${b.accuracy}%, решено ${b.solved}, верно ${b.correct}` : ''}` },
          h('div.n', tm.n), h('div.p', b ? b.accuracy + '%' : '—'), b?.mistakes?.open ? h('div.p', { style: { color: 'var(--bad)' } }, 'ошибок ' + b.mistakes.open) : null);
      }))),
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
  const oldP = h('input.input', { type: 'password', placeholder: 'Текущий пароль', autocomplete: 'current-password' });
  const newP = h('input.input', { type: 'password', placeholder: 'Новый пароль', autocomplete: 'new-password' });
  const roleNames = { student: 'Ученик', teacher: 'Учитель', admin: 'Администратор' };
  const settings = h('div.card.stack',
    h('h3', 'Профиль'),
    h('label.field', h('span.label', 'ФИО (видно учителю)'), name),
    h('div.row', h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => { const r = await api('/auth/me', { method: 'PATCH', body: { name: name.value } }); setUser(r.user); toast('Сохранено', 'ok'); } }, 'Сохранить имя'),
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
      h('div.row',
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
