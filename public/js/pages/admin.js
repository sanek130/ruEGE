import * as adminContent from './admin-content.js';
import { h, icon, api, store, pageHead, empty, tag, fmtDateTime, fmtDate, toast, isAdmin, confirmDialog, modal, select, debounce, pageLoading, animateIn } from '../core.js';
import { reportsTab } from './teacher.js';

const ROLES = [['student', 'Ученик'], ['teacher', 'Учитель'], ['admin', 'Администратор']];

export async function page({ query }) {
  if (!isAdmin()) throw Object.assign(new Error('Раздел для администраторов'), { status: store.user ? 403 : 401 });
  let tab = query.tab || 'overview';
  const T = [['overview', 'Обзор'], ['inventory', 'Задания'], ['import', 'Импорт'], ['analytics', 'Аналитика'], ['product', 'Учебные метрики'], ['log', 'Журнал'], ['users', 'Пользователи'], ['news', 'Новости'], ['projects', 'Проекты'], ['tickets', 'Поддержка'], ['reports', 'Ошибки в заданиях'], ['settings', 'Настройки']];
  const tabs = h('div.tabs');
  const body = h('div');
  const drawTabs = () => tabs.replaceChildren(...T.map(([k, l]) => h('button', { type: 'button', class: tab === k ? 'on' : '', onclick: () => { tab = k; history.replaceState({}, '', '/admin?tab=' + k); drawTabs(); load(); } }, l)));
  const views = { overview, inventory: adminContent.inventory, import: adminContent.importTasks, analytics: adminContent.analytics, product: adminContent.productAnalytics, log: adminContent.log, users, news, projects, tickets, reports: () => reportsTab(true), settings };
  let revision = 0;
  async function load() {
    const current = ++revision;
    body.replaceChildren(pageLoading());
    const view = await views[tab]();
    if (revision !== current) return;
    body.replaceChildren(view);
    animateIn(body);
  }
  drawTabs(); load();
  return h('div', pageHead('Администрирование', 'Пользователи, контент сайта, обращения и настройки.'), tabs, body);
}

async function overview() {
  const o = await api('/admin/overview');
  const k = (l, v, href) => h('a.kpi', { href, style: { color: 'var(--text)' } }, h('div.kpi-label', l), h('div.kpi-value', v));
  return h('div.kpis', k('Пользователи', o.users, '/admin?tab=users'), k('Учителя', o.teachers, '/admin?tab=users'), k('Заданий в базе', o.tasks, '/teacher?tab=bank'), k('Открытые обращения', o.tickets, '/admin?tab=tickets'), k('Сообщения об ошибках', o.reports, '/admin?tab=reports'));
}

async function users() {
  const q = h('input.input', { placeholder: 'Поиск по почте или имени', style: { maxWidth: '320px' } });
  const box = h('div');
  const load = async () => {
    const { items } = await api('/admin/users?q=' + encodeURIComponent(q.value));
    const delBtn = (u) => h('button.icon-btn', {
      type: 'button', 'aria-label': 'Удалить пользователя',
      onclick: async () => {
        if (await confirmDialog('Удалить пользователя ' + (u.email || '') + '? Его данные и попытки будут удалены.', { danger: true, ok: 'Удалить' })) {
          await api('/admin/users/' + u._id, { method: 'DELETE' });
          toast('Пользователь удалён', 'ok'); load();
        }
      },
    }, icon('trash', 16));
    const row = (u) => h('tr',
      h('td', h('a', { href: '/students/' + u._id }, u.name || '—'), h('div.muted.small', u.email)),
      h('td', select(ROLES, u.role, { disabled: u._id === store.user._id, onchange: async (e) => { await api('/admin/users/' + u._id, { method: 'PATCH', body: { role: e.target.value } }); toast('Роль изменена', 'ok'); } })),
      h('td.small', fmtDate(u.createdAt)), h('td.small', fmtDateTime(u.lastSeen)),
      h('td', u._id === store.user._id ? null : delBtn(u)));
    const table = h('table.table',
      h('thead', h('tr', h('th', 'Пользователь'), h('th', 'Роль'), h('th', 'Регистрация'), h('th', 'Был'), h('th'))),
      h('tbody', items.map(row)));
    box.replaceChildren(items.length ? h('div.table-wrap', table) : empty('Никого не найдено'));
  };
  q.addEventListener('input', debounce(load, 350));
  await load();
  return h('div', h('div.mb', q), box);
}

function editDialog({ title, fields, values = {}, onSave }) {
  const els = {};
  const body = h('div.stack', fields.map(([k, label, type]) => {
    const el = type === 'textarea' ? h('textarea.input', { rows: 8 }) : type === 'check' ? h('input', { type: 'checkbox', checked: !!values[k] }) : h('input.input', { type: type || 'text' });
    if (type !== 'check') el.value = values[k] ?? '';
    els[k] = el;
    return type === 'check' ? h('label.check', el, label) : h('label.field', h('span.label', label), el);
  }));
  const m = modal({ title, wide: true, body, actions: [
    { label: 'Отмена' },
    { label: 'Сохранить', primary: true, onClick: async () => { const d = {}; for (const [k, , t] of fields) d[k] = t === 'check' ? els[k].checked : els[k].value; await onSave(d); toast('Сохранено', 'ok'); } },
  ] });
  return m;
}

async function news() {
  const { items } = await api('/news?limit=100');
  const F = [['title', 'Заголовок'], ['tag', 'Метка'], ['body', 'Текст (Markdown)', 'textarea'], ['pinned', 'Закрепить', 'check']];
  const reload = async () => { const el = await news(); document.querySelector('#admin-news')?.replaceWith(el); };
  return h('div', { id: 'admin-news' },
    h('button.btn.btn-primary.btn-sm.mb', { type: 'button', onclick: () => editDialog({ title: 'Новая новость', fields: F, values: { tag: 'Новости' }, onSave: async (d) => { await api('/news', { method: 'POST', body: d }); reload(); } }) }, icon('plus', 14), 'Добавить'),
    items.length ? h('div.stack', items.map((n) => h('div.card.card-sm.row-between',
      h('div', h('b', n.title), h('div.tags.mt', tag(n.tag), n.pinned ? tag('закреплено', 'warn') : null, tag(fmtDate(n.createdAt)))),
      h('div.row',
        h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => editDialog({ title: 'Новость', fields: F, values: n, onSave: async (d) => { await api('/news/' + n._id, { method: 'PUT', body: d }); reload(); } }) }, icon('edit', 14), 'Изменить'),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить', onclick: async () => { if (await confirmDialog('Удалить новость?', { danger: true, ok: 'Удалить' })) { await api('/news/' + n._id, { method: 'DELETE' }); reload(); } } }, icon('trash', 16)))))) : empty('Новостей нет'));
}

async function projects() {
  const { items } = await api('/projects');
  const F = [['title', 'Название'], ['url', 'Ссылка', 'url'], ['tag', 'Метка'], ['description', 'Описание', 'textarea'], ['order', 'Порядок', 'number']];
  const reload = async () => { const el = await projects(); document.querySelector('#admin-projects')?.replaceWith(el); };
  return h('div', { id: 'admin-projects' },
    h('button.btn.btn-primary.btn-sm.mb', { type: 'button', onclick: () => editDialog({ title: 'Новый проект', fields: F, onSave: async (d) => { await api('/projects', { method: 'POST', body: d }); reload(); } }) }, icon('plus', 14), 'Добавить'),
    items.length ? h('div.stack', items.map((p) => h('div.card.card-sm.row-between',
      h('div', h('b', p.title), h('div.muted.small', p.url)),
      h('div.row',
        h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => editDialog({ title: 'Проект', fields: F, values: p, onSave: async (d) => { await api('/projects/' + p._id, { method: 'PUT', body: d }); reload(); } }) }, icon('edit', 14), 'Изменить'),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить', onclick: async () => { if (await confirmDialog('Удалить проект?', { danger: true, ok: 'Удалить' })) { await api('/projects/' + p._id, { method: 'DELETE' }); reload(); } } }, icon('trash', 16)))))) : empty('Проектов нет'));
}

async function tickets() {
  const { items } = await api('/support');
  if (!items.length) return empty('Обращений нет');
  return h('div.stack', items.map((t) => {
    const reply = h('textarea.input', { rows: 2, placeholder: 'Ответ пользователю' }); reply.value = t.reply || '';
    return h('div.card.card-sm',
      h('div.row-between', h('div.row', tag(t.topic || 'Вопрос'), tag(t.status, t.status === 'open' ? 'warn' : 'ok')), h('span.muted.small', `${t.user?.name || ''} ${t.user?.email || t.email || 'аноним'} · ${fmtDateTime(t.createdAt)}`)),
      h('p.mt', t.message), reply,
      h('div.row.mt', h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => { await api('/support/' + t._id, { method: 'PATCH', body: { reply: reply.value } }); toast('Ответ сохранён', 'ok'); } }, 'Ответить'),
        h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async (e) => { await api('/support/' + t._id, { method: 'PATCH', body: { status: 'closed' } }); e.target.closest('.card').remove(); } }, 'Закрыть'),
        !t.email && !t.user ? null : t.email || t.user?.email ? h('a.btn.btn-ghost.btn-sm', { href: 'mailto:' + (t.user?.email || t.email) }, 'Письмо') : null));
  }));
}

async function settings() {
  const s = JSON.parse(JSON.stringify(store.meta?.site || {}));
  s.donate = s.donate || [];
  const tg = h('input.input', { value: s.telegram || '', placeholder: 'https://t.me/...' });
  const em = h('input.input', { value: s.email || '', placeholder: 'support@...' });
  const about = h('textarea.input', { rows: 4 }); about.value = s.about || '';
  const list = h('div.stack');
  const draw = () => list.replaceChildren(...s.donate.map((d, i) => h('div.grid.grid-3',
    h('input.input', { value: d.title, placeholder: 'Название', oninput: (e) => { d.title = e.target.value; } }),
    h('input.input', { value: d.url, placeholder: 'https://', oninput: (e) => { d.url = e.target.value; } }),
    h('div.row', h('input.input', { value: d.note || '', placeholder: 'Подпись', oninput: (e) => { d.note = e.target.value; } }), h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить', onclick: () => { s.donate.splice(i, 1); draw(); } }, icon('x', 16))))));
  draw();
  const save = async () => {
    const r = await api('/settings', { method: 'PUT', body: { donate: s.donate, telegram: tg.value, email: em.value, about: about.value } });
    store.meta.site = r.site; toast('Настройки сохранены', 'ok');
  };
  return h('div.card.stack', { style: { maxWidth: '820px' } },
    h('h3', 'Ссылки для доната'), list,
    h('button.btn.btn-ghost.btn-sm', { type: 'button', style: { alignSelf: 'flex-start' }, onclick: () => { s.donate.push({ title: '', url: '', note: '' }); draw(); } }, icon('plus', 14), 'Добавить ссылку'),
    h('div.grid.grid-2', h('label.field', h('span.label', 'Telegram'), tg), h('label.field', h('span.label', 'Почта поддержки'), em)),
    h('label.field', h('span.label', 'О проекте (Markdown, показывается на странице доната)'), about),
    h('button.btn.btn-primary', { type: 'button', style: { alignSelf: 'flex-start' }, onclick: save }, 'Сохранить'));
}
