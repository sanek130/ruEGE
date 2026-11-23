import { h, icon, api, store, setUser, route, render, setNotFound, navigate, isTeacher, isAdmin, clear, toast, closePopover } from './core.js';
import * as home from './pages/home.js';
import * as auth from './pages/auth.js';
import * as train from './pages/train.js';
import * as variants from './pages/variants.js';
import * as solve from './pages/solve.js';
import * as theory from './pages/theory.js';
import * as stats from './pages/stats.js';
import * as classes from './pages/classes.js';
import * as teacher from './pages/teacher.js';
import * as editor from './pages/editor.js';
import * as info from './pages/info.js';
import * as admin from './pages/admin.js';

const NAV = [
  { href: '/', icon: 'home', label: 'Главная', exact: true },
  { href: '/train', icon: 'target', label: 'Тренировки' },
  { href: '/variants', icon: 'file', label: 'Варианты' },
  { href: '/theory', icon: 'book', label: 'Теория' },
  { href: '/mistakes', icon: 'repeat', label: 'Ошибки', auth: true },
  { href: '/me', icon: 'chart', label: 'Статистика', auth: true },
  { href: '/classes', icon: 'users', label: 'Классы', auth: true },
  { href: '/teacher', icon: 'edit', label: 'Кабинет учителя', teacher: true },
  { href: '/admin', icon: 'shield', label: 'Админка', admin: true },
];
const NAV2 = [
  { href: '/news', icon: 'news', label: 'Новости' },
  { href: '/support', icon: 'help', label: 'Поддержка' },
  { href: '/donate', icon: 'heart', label: 'Поддержать проект' },
  { href: '/projects', icon: 'grid', label: 'Другие проекты' },
];

function visible(item) {
  if (item.admin) return isAdmin();
  if (item.teacher) return isTeacher();
  return true;
}
function isActive(item, path) {
  if (item.exact) return path === item.href;
  return path === item.href || path.startsWith(item.href + '/');
}

function toggleTheme() {
  const cur = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = cur;
  try { localStorage.setItem('ruege-theme', cur); } catch { /* */ }
  renderChrome();
}

let topbar, rail, drawer;
function renderChrome() {
  const path = location.pathname;
  const u = store.user;
  clear(topbar).append(
    h('button.icon-btn.only-mobile', { 'aria-label': 'Меню', onclick: openDrawer }, icon('menu')),
    h('a.logo', { href: '/', 'aria-label': 'ruEGE — на главную' },
      h('span.logo-mark', { html: '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor"/><path d="M9 23V9h6.2c3 0 4.8 1.6 4.8 4.1 0 2-1.1 3.3-2.9 3.8L20.6 23h-3.4l-3.1-5.8h-1.9V23zm3.2-8.5h2.8c1.3 0 2-.6 2-1.6s-.7-1.6-2-1.6h-2.8z" fill="var(--bg)"/><circle cx="24" cy="22" r="2.2" fill="var(--ok)"/></svg>' }),
      h('span.logo-text', 'ru', h('b', 'ЕГЭ'))),
    h('nav.top-nav', { 'aria-label': 'Разделы' },
      [['/train', 'Тренировки'], ['/variants', 'Варианты'], ['/theory', 'Теория'], ['/news', 'Новости']].map(([href, label]) => h('a', { href, class: 'top-link' + (path.startsWith(href) ? ' active' : '') }, label))),
    h('div.top-subject', h('span.dot-live'), 'Русский язык · ЕГЭ 2026'),
    h('div.top-right',
      u?.streak?.current ? h('a.streak-pill', { href: '/me', title: 'Дней подряд с решёнными заданиями' }, icon('fire', 15), u.streak.current) : null,
      h('button.icon-btn', { 'aria-label': 'Сменить тему', onclick: toggleTheme }, icon(document.documentElement.dataset.theme === 'light' ? 'moon' : 'sun')),
      u ? h('a.user-chip', { href: '/me' }, h('span.avatar', (u.name || u.email || '?').trim()[0].toUpperCase()), h('span.user-name', u.name || u.email)) :
        h('a.btn.btn-primary.btn-sm', { href: '/login' }, 'Войти'),
    ),
  );
  const navItem = (it) => h('a', { href: it.href, class: 'rail-item' + (isActive(it, path) ? ' active' : ''), title: it.label, 'aria-label': it.label }, icon(it.icon, 20), h('span.rail-label', it.label));
  clear(rail).append(
    h('nav.rail-nav', NAV.filter(visible).map(navItem)),
    h('div.rail-sep'),
    h('nav.rail-nav', NAV2.map(navItem)),
  );
}

function openDrawer() {
  closePopover();
  const path = location.pathname;
  const item = (it) => h('a', { href: it.href, class: 'drawer-item' + (isActive(it, path) ? ' active' : ''), onclick: closeDrawer }, icon(it.icon, 19), it.label);
  clear(drawer).append(
    h('div.drawer-panel',
      h('div.drawer-head', h('span.logo-text', 'ru', h('b', 'ЕГЭ')), h('button.icon-btn', { 'aria-label': 'Закрыть', onclick: closeDrawer }, icon('x'))),
      NAV.filter(visible).map(item), h('div.rail-sep'), NAV2.map(item),
      store.user ? h('button.drawer-item', { onclick: logout }, icon('logout', 19), 'Выйти') : h('a.drawer-item', { href: '/login', onclick: closeDrawer }, icon('login', 19), 'Войти'),
    ),
  );
  drawer.classList.add('open');
}
function closeDrawer() { drawer.classList.remove('open'); }

export async function logout() {
  await api('/auth/logout', { method: 'POST' });
  setUser(null);
  closeDrawer();
  toast('Вы вышли из аккаунта');
  navigate('/');
}

async function boot() {
  const app = document.getElementById('app');
  topbar = h('header.topbar');
  rail = h('aside.rail', { 'aria-label': 'Навигация' });
  drawer = h('div.drawer', { onclick: (e) => { if (e.target === drawer) closeDrawer(); } });
  const outlet = h('main#outlet.outlet', { tabindex: '-1' });
  app.append(topbar, h('div.shell', rail, outlet), drawer);

  try {
    const [meta, me] = await Promise.all([api('/meta'), api('/auth/me', { silent: true }).catch(() => ({ user: null }))]);
    store.meta = meta;
    store.ruleMap = Object.fromEntries((meta.rules?.russian || []).map((r) => [r.key, r]));
    store.user = me.user;
  } catch {
    outlet.append(h('div.empty', h('h2', 'Сервер недоступен'), h('p.muted', 'Попробуйте обновить страницу через минуту — бесплатный хостинг просыпается не сразу.')));
    return;
  }
  store.listeners.add(renderChrome);
  document.addEventListener('routechange', renderChrome);

  route("/", home.page);
  route('/login', auth.login);
  route('/register', auth.register);
  route('/train', train.index);
  route('/train/:n', train.byNumber);
  route('/variants', variants.catalog);
  route('/v/:code', variants.landing);
  route('/solve/:id', solve.page);
  route('/results/variant/:id', variants.results);
  route('/results/assignment/:id', classes.assignmentResults);
  route('/theory', theory.index);
  route('/theory/new', theory.edit);
  route('/theory/:slug/edit', theory.edit);
  route('/theory/:slug', theory.article);
  route('/mistakes', stats.mistakes);
  route('/me', stats.me);
  route('/students/:id', stats.student);
  route('/classes', classes.list);
  route('/classes/:id', classes.detail);
  route('/join/:code', classes.join);
  route('/teacher', teacher.cabinet);
  route('/teacher/tasks/new', editor.task);
  route('/teacher/tasks/:id', editor.task);
  route('/teacher/variants/new', editor.variant);
  route('/teacher/variants/:id', editor.variant);
  route('/news', info.news);
  route('/news/:id', info.newsItem);
  route('/support', info.support);
  route('/donate', info.donate);
  route('/projects', info.projects);
  route('/admin', admin.page);
  setNotFound(() => h('div.empty', h('h2', 'Такой страницы нет'), h('p.muted', 'Возможно, ссылка устарела.'), h('a.btn.btn-primary', { href: '/' }, 'На главную')));

  renderChrome();
  render();
}

boot();
