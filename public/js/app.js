import { h, icon, api, store, setUser, route, render, setNotFound, navigate, isTeacher, isAdmin, clear, toast, modal, subject } from './core.js';
import { avatar } from './avatar.js';
import { maybeStartGuide } from './guide/tour.js';
import { loadLearningPrefs } from './learning-prefs-sync.js';
import { initLiquidSeg } from './liquid-seg.js';

const NAV = [
  { href: '/', icon: 'home', label: 'Обзор', exact: true },
  { href: '/trainer', icon: 'target', label: 'Тренажёр' },
  { href: '/bank', icon: 'layers', label: 'Банк заданий' },
  { href: '/variants', icon: 'file', label: 'Варианты' },
  { href: '/theory', icon: 'book', label: 'Конспекты' },
  { href: '/drill', icon: 'bulb', label: 'Тренинг теории' },
  { href: '/practice', icon: 'edit', label: 'Нарешка теории' },
  { href: '/me', icon: 'chart', label: 'Статистика' },
  { href: '/mistakes', icon: 'repeat', label: 'Ошибки' },
  { href: '/classes', icon: 'users', label: 'Классы', auth: true },
  { href: '/teacher', icon: 'monitor', label: 'Кабинет учителя', teacher: true },
  { href: '/admin', icon: 'shield', label: 'Админка', admin: true },
];

function searchTopics() {
  const output = h('div.workspace-search-results');
  const bank = h('div.workspace-search-results');
  const field = h('input.input', { type: 'search', placeholder: 'Тема, номер, код или фрагмент условия', 'aria-label': 'Найти тему или номер', oninput: draw });
  let timer, request = 0;
  function draw() {
    const id = ++request;
    const q = field.value.trim().toLowerCase().replace(/^№\s*/, '');
    const matches = subject().tasks.filter((item) => !q || (/^\d+$/.test(q) ? String(item.n) === q : item.title.toLowerCase().includes(q))).slice(0, 7);
    output.replaceChildren(...matches.map((item) => h('button', { type: 'button', onclick: () => { dialog.close(); navigate('/train/' + item.n); } },
      h('kbd', item.n), item.title)));
    clearTimeout(timer);
    bank.replaceChildren();
    if (q.length < 3 || /^\d{1,2}$/.test(q)) {
      if (!matches.length) bank.append(h('p.muted', 'Совпадений нет'));
      return;
    }
    timer = setTimeout(async () => {
      try {
        const { items } = await api('/tasks?' + new URLSearchParams({ q, limit: 6 }), { silent: true });
        if (id !== request || !bank.isConnected) return;
        bank.replaceChildren(...items.filter((t) => t.visibility === 'public').map((t) => h('button', {
          type: 'button', onclick: async (e) => {
            const button = e.currentTarget;
            button.disabled = true;
            try {
              const { attempt } = await api('/attempts', { method: 'POST', body: { task: t._id } });
              if (!bank.isConnected) return;
              dialog.close();
              navigate('/solve/' + attempt._id);
            } catch { button.disabled = false; }
          },
        }, h('kbd', t.sourceId || '№ ' + t.n), h('span', t.instruction.slice(0, 104)))));
        if (!output.childElementCount && !bank.childElementCount) bank.append(h('p.muted', 'Совпадений нет'));
      } catch {
        if (id === request) bank.replaceChildren(h('p.muted', 'Поиск по банку временно недоступен.'));
      }
    }, 200);
  }
  const body = h('div.stack', field, h('button.btn.btn-primary', { type: 'button', onclick: () => {
    dialog.close();
    navigate('/search?' + new URLSearchParams({ q: field.value }));
  } }, 'Искать по всему сайту'), output, bank);
  body.addEventListener('keydown', (event) => {
    const buttons = [...body.querySelectorAll('button:not(:disabled)')];
    if (!buttons.length) return;
    if (event.key === 'Enter' && event.target === field) { event.preventDefault(); buttons[0].click(); }
    const index = buttons.indexOf(event.target);
    if (event.key === 'ArrowDown') { event.preventDefault(); buttons[(index + 1) % buttons.length].focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); (buttons[index - 1] || field).focus(); }
  });
  const dialog = modal({ title: 'Поиск по русскому языку', body, onClose: () => clearTimeout(timer) });
  draw();
  field.focus();
}

function visible(item) {
  if (item.admin) return isAdmin();
  if (item.teacher) return isTeacher();
  return !item.auth || Boolean(store.user);
}
function isActive(item, path) {
  if (item.exact) return path === item.href;
  return path === item.href || path.startsWith(item.href + '/');
}

function toggleTheme() {
  const mode = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = mode;
  try { localStorage.setItem('ruege-theme', mode); } catch { /* local storage unavailable */ }
  renderChrome();
  topbar.querySelector('.ege-theme-toggle')?.focus({ preventScroll: true });
}

const comfortKey = 'ruege-comfort';
const comfortDefaults = { scale: 'normal', width: 'normal', contrast: false, motion: false, focus: false, dyslexic: false, leading: 1.55 };
function comfortSettings() {
  try { return { ...comfortDefaults, ...JSON.parse(localStorage.getItem(comfortKey) || '{}') }; }
  catch { return { ...comfortDefaults }; }
}
// Плавающая кнопка выхода из режима фокуса: в этом режиме сайдбар скрыт,
// поэтому без неё выключить режим можно было только клавишей Ctrl+Shift+F.
let focusExitBtn = null;
function syncFocusExit(on) {
  if (!on) { focusExitBtn?.remove(); focusExitBtn = null; return; }
  if (focusExitBtn?.isConnected) return;
  focusExitBtn = h('button', { type: 'button', class: 'btn btn-primary focus-exit', 'aria-label': 'Выйти из режима фокуса', onclick: () => {
    const next = { ...comfortSettings(), focus: false };
    try { localStorage.setItem(comfortKey, JSON.stringify(next)); } catch { /* local storage unavailable */ }
    applyComfort(next);
    renderChrome();
    toast('Режим фокуса выключен');
  } }, icon('x', 16), 'Выйти из режима фокуса');
  document.body.append(focusExitBtn);
}

function applyComfort(value = comfortSettings()) {
  const root = document.documentElement;
  root.dataset.textScale = value.scale;
  root.dataset.readingWidth = value.width;
  root.classList.toggle('user-high-contrast', Boolean(value.contrast));
  root.classList.toggle('user-reduced-motion', Boolean(value.motion));
  root.classList.toggle('user-focus-mode', Boolean(value.focus));
  root.classList.toggle('user-dyslexic-font', Boolean(value.dyslexic));
  root.style.setProperty('--line-height', String(value.leading ?? 1.55));
  syncFocusExit(Boolean(value.focus));
}
function openComfort() {
  const value = comfortSettings();
  const choice = (title, description, control) => h('label.comfort-row', h('span', h('strong', title), h('small', description)), control);
  const scale = h('select.input', {}, ...[['normal', 'Обычный'], ['large', 'Крупный'], ['xlarge', 'Очень крупный']]
    .map(([key, label]) => h('option', { value: key, selected: value.scale === key }, label)));
  const width = h('select.input', {}, ...[['normal', 'Обычная'], ['narrow', 'Узкая для чтения'], ['wide', 'Широкая']]
    .map(([key, label]) => h('option', { value: key, selected: value.width === key }, label)));
  const check = (key) => h('input', { type: 'checkbox', checked: Boolean(value[key]) });
  const contrast = check('contrast'), motion = check('motion'), focus = check('focus'), dyslexic = check('dyslexic');
  const leading = h('input', { type: 'range', min: '1.2', max: '2.0', step: '0.1', value: String(value.leading ?? 1.55),
    'aria-label': 'Межстрочный интервал' });
  const leadingOut = h('output', { class: 'small.muted', for: undefined }, (value.leading ?? 1.55).toFixed(1));
  const body = h('div.comfort-list',
    choice('Размер текста', 'Увеличивает интерфейс и условия заданий.', scale),
    choice('Межстрочный интервал', 'Более воздушный текст — от 1.2 до 2.0.', h('span.row', leading, leadingOut)),
    choice('Шрифт для дислексии', 'Atkinson Hyperlegible — шрифт с различимыми буквами.', dyslexic),
    choice('Ширина чтения', 'Можно сделать строки короче или вместить больше текста.', width),
    choice('Повышенный контраст', 'Усиливает границы, текст и состояния элементов.', contrast),
    choice('Минимум движения', 'Отключает анимации и плавные перемещения.', motion),
    choice('Режим фокуса', 'Скрывает боковое меню; на экране появится кнопка выхода.', focus),
    h('div.comfort-row', h('span', h('strong', 'Раскладка панелей'), h('small', 'Позиции перетаскиваемых панелей на странице решения.')),
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => {
        try { localStorage.removeItem('ruege:layout'); } catch { /* local storage unavailable */ }
        window.dispatchEvent(new Event('ruege:layout-reset'));
      } }, 'Сбросить раскладку')));
  modal({ title: 'Удобство и доступность', body });
  const save = () => {
    const next = { scale: scale.value, width: width.value, contrast: contrast.checked, motion: motion.checked, focus: focus.checked,
      dyslexic: dyslexic.checked, leading: Number(leading.value) };
    try { localStorage.setItem(comfortKey, JSON.stringify(next)); } catch { /* local storage unavailable */ }
    applyComfort(next);
  };
  leading.addEventListener('input', () => { leadingOut.value = Number(leading.value).toFixed(1); save(); });
  body.addEventListener('change', save);
  body.append(h('div.comfort-help', h('kbd', 'Ctrl'), ' + ', h('kbd', 'Shift'), ' + ', h('kbd', 'F'), ' — режим фокуса'));
}

let topbar, rail, menuOpen = false;
function renderChrome() {
  const path = location.pathname;
  const u = store.user;
  const light = document.documentElement.dataset.theme === 'light';
  clear(topbar).append(
    h('button.ege-mobile-menu', { type: 'button', 'aria-label': menuOpen ? 'Закрыть меню' : 'Открыть меню', 'aria-expanded': String(menuOpen), onclick: toggleMenu }, icon(menuOpen ? 'x' : 'menu', 19)),
    h('a.workspace-brand', { href: '/', 'aria-label': 'ruEGE — на главную' }, h('span.brand-mark', { 'aria-hidden': 'true' }, h('i', 'ru'), h('i', 'EGE'))),
    h('a.workspace-subject', { href: '/subjects' }, 'Предметы', icon('chevronD', 14)),
    h('div.ege-top-spacer'),
    h('button.workspace-search', { type: 'button', onclick: searchTopics, 'aria-label': 'Найти тему' }, icon('search', 16), h('span', 'Найти тему'), h('kbd', 'Ctrl K')),
    h('button.ege-theme-toggle', { type: 'button', 'aria-label': light ? 'Включить тёмную тему' : 'Включить светлую тему', onclick: toggleTheme }, icon(light ? 'moon' : 'sun', 18)),
    u ? h('a.user-chip', { href: '/me' }, avatar(u), h('span.user-name', u.name || u.email)) :
      h('a.btn.btn-primary.btn-sm.workspace-login', { href: '/login?next=' + encodeURIComponent(path + location.search) }, avatar(null), 'Войти'),
  );
  rail.classList.toggle('is-open', menuOpen);
  const navItem = (it) => h('a', { href: it.href, class: isActive(it, path) ? 'is-current' : '', 'aria-current': isActive(it, path) ? 'page' : undefined, onclick: closeMenu }, icon(it.icon, 20), h('span.nav-label', it.label));
  clear(rail).append(
    h('div.ege-side-caption', 'Подготовка'),
    h('nav.ege-side-nav', { 'aria-label': 'Подготовка' }, NAV.slice(0, 7).map(navItem)),
    h('div.ege-side-rule'),
    h('div.ege-side-caption', 'Личный кабинет'),
    h('nav.ege-side-nav', { 'aria-label': 'Личный кабинет' }, NAV.slice(7).filter(visible).map(navItem)),
    h('div.workspace-side-footer', h('a', { href: '/subjects', onclick: closeMenu }, icon('globe', 20), h('span.nav-label', 'Предметы ЕГЭ')), h('a', { href: '/theory/kak-reshat', onclick: closeMenu }, icon('help', 20), h('span.nav-label', 'Горячие клавиши и разметка')),
      h('button', { type: 'button', onclick: () => { closeMenu(); openComfort(); } }, icon('access', 20), h('span.nav-label', 'Удобство и доступность')),
      h('a', { href: '/guide', onclick: closeMenu }, icon('play', 20), h('span.nav-label', 'Интерактивный гайд')),
      h('a', { href: '/support', onclick: closeMenu }, icon('heart', 20), h('span.nav-label', 'Поддержка'))),
  );
}
function toggleMenu() { menuOpen = !menuOpen; renderChrome(); }
function closeMenu() { menuOpen = false; rail?.classList.remove('is-open'); }

export async function logout() {
  await api('/auth/logout', { method: 'POST' });
  setUser(null);
  closeMenu();
  toast('Вы вышли из аккаунта');
  navigate('/');
}

const lazy = (load, name) => async (context) => (await load())[name](context);

async function boot() {
  applyComfort();
  const app = document.getElementById('app');
  topbar = h('header.ege-topbar');
  rail = h('aside.ege-sidebar', { 'aria-label': 'Навигация' });
  const outlet = h('main#main.outlet.ege-main', { tabindex: '-1' });
  document.querySelector('.skip-link')?.addEventListener('click', () => outlet.focus());
  app.replaceChildren(topbar, h('div.ege-body', rail, outlet));

  try {
    const [meta, me] = await Promise.all([api('/meta'), api('/auth/me', { silent: true }).catch(() => ({ user: null }))]);
    store.meta = meta;
    store.ruleMap = Object.fromEntries(Object.values(meta.rules || {}).flat().map((r) => [r.key, r]));
    store.user = me.user;
  } catch {
    outlet.append(h('div.empty', h('h2', 'Сервер недоступен'), h('p.muted', 'Попробуйте обновить страницу через минуту — бесплатный хостинг просыпается не сразу.')));
    return;
  }

  // Регистрация обязательна: весь прогресс привязан к аккаунту.
  // Публичными остаются только логин/регистрация и витрина варианта /v/:code.
  const path = location.pathname;
  const isPublic = path === '/login' || path === '/register' || path.startsWith('/v/');
  if (!store.user && !isPublic) {
    location.href = '/login?next=' + encodeURIComponent(path + location.search);
    return;
  }

  store.listeners.add(renderChrome);
  document.addEventListener('routechange', renderChrome);

  route("/", lazy(() => import('./pages/home.js'), 'page'));
  route('/subjects', lazy(() => import('./pages/subjects.js'), 'page'));
  route('/login', lazy(() => import('./pages/auth.js'), 'login'));
  route('/register', lazy(() => import('./pages/auth.js'), 'register'));
  route('/trainer', lazy(() => import('./pages/trainer.js'), 'page'));
  route('/grades', lazy(() => import('./pages/grades.js'), 'page'));
  route('/essay', lazy(() => import('./pages/essay-workspace.js'), 'page'));
  route('/exam-prep', lazy(() => import('./pages/exam-prep.js'), 'page'));
  route('/skills', lazy(() => import('./pages/study-insights.js'), 'skills'));
  route('/onboarding', lazy(() => import('./pages/onboarding.js'), 'page'));
  route('/guide', lazy(() => import('./pages/guide.js'), 'page'));
  route('/diagnostic', lazy(() => import('./pages/study-insights.js'), 'diagnostic'));
  route('/study-plan', lazy(() => import('./pages/study-insights.js'), 'studyPlan'));
  route('/forecast', lazy(() => import('./pages/study-insights.js'), 'forecast'));
  route('/bookmarks', lazy(() => import('./pages/bookmarks.js'), 'page'));
  route('/search', lazy(() => import('./pages/site-search.js'), 'page'));
  route('/history', lazy(() => import('./pages/study-history.js'), 'page'));
  route('/topic-stats', lazy(() => import('./pages/topic-stats.js'), 'page'));
  route('/notifications', lazy(() => import('./pages/study-notifications.js'), 'page'));
  route('/invite', lazy(() => import('./pages/account-tools.js'), 'invites'));
  route('/achievements', lazy(() => import('./pages/account-tools.js'), 'achievements'));
  route('/data-export', lazy(() => import('./pages/account-tools.js'), 'dataExport'));
  route('/my-reports', lazy(() => import('./pages/account-tools.js'), 'reports'));
  route('/theory-test', lazy(() => import('./pages/quick-theory.js'), 'tests'));
  route('/quick-notes', lazy(() => import('./pages/quick-theory.js'), 'notes'));
  route('/train', lazy(() => import('./pages/train.js'), 'index'));
  route('/bank', lazy(() => import('./pages/bank.js'), 'page'));
  route('/train/:n', lazy(() => import('./pages/train.js'), 'byNumber'));
  route('/variants', lazy(() => import('./pages/variants.js'), 'catalog'));
  route('/v/:code', lazy(() => import('./pages/variants.js'), 'landing'));
  route('/solve/:id', lazy(() => import('./pages/solve.js'), 'page'));
  route('/results/variant/:id', lazy(() => import('./pages/variants.js'), 'results'));
  route('/results/assignment/:id', lazy(() => import('./pages/classes.js'), 'assignmentResults'));
  route('/theory', lazy(() => import('./pages/theory.js'), 'index'));
  route('/theory/new', lazy(() => import('./pages/theory.js'), 'edit'));
  route('/theory/:slug/edit', lazy(() => import('./pages/theory.js'), 'edit'));
  route('/theory/:slug', lazy(() => import('./pages/theory.js'), 'article'));
  route('/drill/:cat', lazy(() => import('./pages/drill.js'), 'index'));
  route('/drill', lazy(() => import('./pages/drill.js'), 'index'));
  route('/practice/:n', lazy(() => import('./pages/practice.js'), 'index'));
  route('/practice', lazy(() => import('./pages/practice.js'), 'index'));
  route('/mistakes', lazy(() => import('./pages/stats.js'), 'mistakes'));
  route('/me', lazy(() => import('./pages/stats.js'), 'me'));
  route('/students/:id', lazy(() => import('./pages/stats.js'), 'student'));
  route('/classes', lazy(() => import('./pages/classes.js'), 'list'));
  route('/classes/:id', lazy(() => import('./pages/classes.js'), 'detail'));
  route('/join/:code', lazy(() => import('./pages/classes.js'), 'join'));
  route('/work/:token', lazy(() => import('./pages/work.js'), 'link'));
  route('/teacher', lazy(() => import('./pages/teacher.js'), 'cabinet'));
  route('/teacher/tasks/new', lazy(() => import('./pages/editor.js'), 'task'));
  route('/teacher/tasks/:id', lazy(() => import('./pages/editor.js'), 'task'));
  route('/teacher/variants/new', lazy(() => import('./pages/editor.js'), 'variant'));
  route('/teacher/variants/:id', lazy(() => import('./pages/editor.js'), 'variant'));
  route('/news', lazy(() => import('./pages/info.js'), 'news'));
  route('/news/:id', lazy(() => import('./pages/info.js'), 'newsItem'));
  route('/support', lazy(() => import('./pages/info.js'), 'support'));
  route('/donate', lazy(() => import('./pages/info.js'), 'donate'));
  route('/projects', lazy(() => import('./pages/info.js'), 'projects'));
  route('/admin', lazy(() => import('./pages/admin.js'), 'page'));
  setNotFound(() => h('div.empty', h('h2', 'Такой страницы нет'), h('p.muted', 'Возможно, ссылка устарела.'), h('a.btn.btn-primary', { href: '/' }, 'На главную')));

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && !document.querySelector('.modal-wrap')) {
      e.preventDefault();
      searchTopics();
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyF') {
      e.preventDefault();
      const current = comfortSettings();
      current.focus = !current.focus;
      try { localStorage.setItem(comfortKey, JSON.stringify(current)); } catch { /* local storage unavailable */ }
      applyComfort(current);
      renderChrome();
      toast(current.focus ? 'Режим фокуса включён' : 'Режим фокуса выключен');
    }
  });
  renderChrome();
  initLiquidSeg();
  await loadLearningPrefs();
  render();
  // Интерактивный гайд — только при первом визите (флаг в localStorage)
  setTimeout(maybeStartGuide, 600);
}

boot();
