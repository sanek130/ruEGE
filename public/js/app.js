import { h, icon, api, store, setUser, route, render, setNotFound, navigate, isTeacher, isAdmin, clear, toast } from './core.js';
import * as home from './pages/home.js';
import * as auth from './pages/auth.js';
import * as train from './pages/train.js';
import * as variants from './pages/variants.js';
import * as solve from './pages/solve.js';
import * as theory from './pages/theory.js';
import * as drill from './pages/drill.js';
import * as practice from './pages/practice.js';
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
  { href: '/drill', icon: 'bulb', label: 'Тренинг теории' },
  { href: '/practice', icon: 'target', label: 'Нарешка теории' },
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

function toggleTheme(e) {
  const cur = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = cur;
  try { localStorage.setItem('ruege-theme', cur); } catch { /* */ }
  const wipe = h('div.theme-wipe');
  const hasPos = e && e.clientX > 0;
  wipe.style.setProperty('--cx', (hasPos ? (e.clientX / innerWidth) * 100 : 50) + '%');
  wipe.style.setProperty('--cy', (hasPos ? (e.clientY / innerHeight) * 100 : 50) + '%');
  document.body.append(wipe);
  requestAnimationFrame(() => requestAnimationFrame(() => wipe.classList.add('go')));
  setTimeout(() => wipe.remove(), 800);
  renderChrome();
}

let topbar, rail, menuOpen = false;
function renderChrome() {
  const path = location.pathname;
  const u = store.user;
  const light = document.documentElement.dataset.theme === 'light';
  clear(topbar).append(
    h('button.ege-mobile-menu', { type: 'button', 'aria-label': menuOpen ? 'Закрыть меню' : 'Открыть меню', 'aria-expanded': String(menuOpen), onclick: toggleMenu }, icon(menuOpen ? 'x' : 'menu', 19)),
    h('a.ege-brand', { href: '/', 'aria-label': 'ruEGE — на главную' },
      h('img.ege-brand-logo', { src: '/logo.png', alt: 'ruEGE', width: 128, height: 57 })),
    h('nav.ege-top-links', { 'aria-label': 'Основные разделы' },
      [['/train', 'Тренировка'], ['/variants', 'Варианты'], ['/theory', 'Теория'], ['/news', 'Новости']].map(([href, label]) => h('a', { href, class: path.startsWith(href) ? 'is-current' : '' }, label))),
    h('div.ege-top-spacer'),
    h('span.ege-course-label', h('i'), 'Русский язык ', h('b', '·'), ' ЕГЭ 2026'),
    h('button.ege-theme-toggle', { type: 'button', 'aria-label': light ? 'Включить тёмную тему' : 'Включить светлую тему', title: light ? 'Включить тёмную тему' : 'Включить светлую тему', onclick: toggleTheme },
      icon(light ? 'moon' : 'sun', 17), h('span', light ? 'Тёмная тема' : 'Светлая тема')),
    h('div.ege-top-actions',
      u?.streak?.current ? h('a.streak-pill', { href: '/me', title: 'Дней подряд с решёнными заданиями' }, icon('fire', 15), u.streak.current) : null,
      u ? h('a.user-chip', { href: '/me' }, h('span.avatar', (u.name || u.email || '?').trim()[0].toUpperCase()), h('span.user-name', u.name || u.email)) :
        h('a.btn.btn-primary.btn-sm', { href: '/login' }, 'Войти'),
    ),
  );
  rail.classList.toggle('is-open', menuOpen);
  const navItem = (it) => h('a', { href: it.href, class: isActive(it, path) ? 'is-current' : '', onclick: closeMenu }, icon(it.icon, 17), it.label);
  const streak = u?.streak?.current;
  clear(rail).append(
    h('div.ege-side-caption', 'РАЗДЕЛЫ'),
    h('nav.ege-side-nav', { 'aria-label': 'Навигация по разделам' }, [...NAV.filter(visible), ...NAV2].map(navItem)),
    h('div.ege-side-rule'),
    h('div.ege-side-caption', 'ПРОГРЕСС'),
    streak ? h('div.ege-daily-note',
      h('span.ege-note-kicker', 'СЕРИЯ ДНЕЙ'),
      h('strong', `${streak} ${pluralDays(streak)}`),
      h('span.ege-daily-foot', h('b', streak), h('span', 'подряд')))
      : h('div.ege-daily-note',
        h('span.ege-note-kicker', 'ПРОГРЕСС'),
        h('strong', u ? 'Решайте задания каждый день' : 'Войдите, чтобы сохранять прогресс'),
        h('span.ege-daily-foot', h('b', 'ruЕГЭ'), h('span', 'бесплатно'))),
    h('div.ege-side-bottom',
      u ? h('span.ege-avatar', (u.name || u.email || '?').trim()[0].toUpperCase()) : h('span.ege-avatar', icon('user', 15)),
      h('div', null, h('strong', u ? (u.name || u.email) : 'Гость'), h('span', u ? (isAdmin() ? 'Администратор' : isTeacher() ? 'Учитель' : 'Ученик') : 'Войдите, чтобы сохранять прогресс')),
      u ? h('a', { href: '#', 'aria-label': 'Выйти', title: 'Выйти', onclick: (e) => { e.preventDefault(); logout(); } }, icon('logout', 16)) :
        h('a', { href: '/login', 'aria-label': 'Войти', title: 'Войти' }, icon('login', 16)),
    ),
  );
}
function pluralDays(n) { return n % 10 === 1 && n % 100 !== 11 ? 'день подряд' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня подряд' : 'дней подряд'; }
function toggleMenu() { menuOpen = !menuOpen; rail.classList.toggle('is-open', menuOpen); }
function closeMenu() { menuOpen = false; rail?.classList.remove('is-open'); }

export async function logout() {
  await api('/auth/logout', { method: 'POST' });
  setUser(null);
  closeMenu();
  toast('Вы вышли из аккаунта');
  navigate('/');
}

async function boot() {
  const app = document.getElementById('app');
  topbar = h('header.ege-topbar');
  rail = h('aside.ege-sidebar', { 'aria-label': 'Навигация' });
  const outlet = h('main#outlet.outlet.ege-main', { tabindex: '-1' });
  app.append(topbar, h('div.ege-body', rail, outlet));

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
  route('/drill/:cat', drill.index);
  route('/drill', drill.index);
  route('/practice/:n', practice.index);
  route('/practice', practice.index);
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
