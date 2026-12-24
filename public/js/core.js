import { marked } from '/vendor/marked.js';
import DOMPurify from '/vendor/purify.js';

// ---------- DOM ----------
// append/replaceChildren пропускают null/false — удобно для условной разметки
for (const m of ['append', 'replaceChildren', 'prepend']) {
  const orig = Element.prototype[m];
  Element.prototype[m] = function (...kids) { return orig.apply(this, kids.flat(Infinity).filter((k) => k != null && k !== false)); };
}
export function h(tag, props, ...children) {
  const [head, ...cls] = tag.split('.');
  const [name, id] = head.split('#');
  const el = document.createElement(name || 'div');
  if (id) el.id = id;
  if (cls.length) el.className = cls.join(' ');
  if (props != null && props !== false && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { children.unshift(props); props = null; }
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && !['list', 'form', 'type'].includes(k) && typeof v !== 'string') el[k] = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  appendKids(el, children);
  return el;
}
function appendKids(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export function icon(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  s.classList.add('ico');
  s.innerHTML = ICONS[name] || ICONS.dot;
  return s;
}
const ICONS = {
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 5.8"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  login: '<path d="M14 4h5v16h-5M10 8l4 4-4 4M14 12H3"/>',
  logout: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H8"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  brush: '<path d="M14 4l6 6-8 8H6v-6z"/><path d="M4 20h4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.5 1.1.5 1.6V16h6v-.5c0-.5 0-1.2.5-1.6A6 6 0 0 0 12 3z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  fire: '<path d="M12 22c4 0 7-2.7 7-6.7 0-3.8-2.6-6.1-4.3-8.3-.4 2-1.6 3.2-2.7 3.7C12.5 7 11 4 8.5 2 8.5 6 5 8.5 5 13.6 5 18.6 8 22 12 22z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  chevronL: '<path d="M15 5l-7 7 7 7"/>',
  chevronR: '<path d="M9 5l7 7-7 7"/>',
  chevronD: '<path d="M5 9l7 7 7-7"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  text: '<path d="M4 6h16M4 12h10M4 18h14"/>',
  send: '<path d="M4 12l16-8-6 16-2-6z"/>',
  dot: '<circle cx="12" cy="12" r="2"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3.5 2.5 14.5 0 18-2.5-3.5-2.5-14.5 0-18z"/>',
  access: '<circle cx="12" cy="4.5" r="2"/><path d="M12 8v5.5"/><path d="M12 13.5c-2.5 1.2-4.5 3.8-5.5 7.5M12 13.5c2.5 1.2 4.5 3.8 5.5 7.5M5.5 15.5 3 14M18.5 15.5 21 14"/>',
  grip: '<circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none"/>',
  branch: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  arrowU: '<path d="M12 19V5M5 12l7-7 7 7"/>',
};

// ---------- API ----------
export async function api(path, { method = 'GET', body, silent = false, keepalive = false } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
    keepalive,
  });
  let data = null;
  try { data = await res.json(); } catch { /* пусто */ }
  if (!res.ok) {
    const err = new Error(data?.error || `Ошибка ${res.status}`);
    err.status = res.status;
    if (!silent) toast(err.message, 'error');
    throw err;
  }
  return data;
}

// ---------- store ----------
export const store = { user: null, meta: null, ruleMap: {}, listeners: new Set() };
export function setUser(u) { store.user = u; store.listeners.forEach((f) => f()); }
export const isTeacher = () => ['teacher', 'admin'].includes(store.user?.role);
export const isAdmin = () => store.user?.role === 'admin';
export const subjectKey = 'ruege-subject';
// Текущий предмет — выбор пользователя, а не жёстко прошитый русский
export const currentSubjectSlug = () => {
  try {
    const saved = localStorage.getItem(subjectKey);
    if (saved && store.meta?.subjects.some((s) => s.slug === saved)) return saved;
  } catch { /* local storage unavailable */ }
  return store.meta?.subjects[0]?.slug || 'russian';
};
export const subject = (slug) => store.meta?.subjects.find((s) => s.slug === (slug || currentSubjectSlug()));
export const taskMeta = (n, slug) => subject(slug)?.tasks.find((t) => t.n === Number(n));

// ---------- markdown + KaTeX ----------
marked.setOptions({ gfm: true, breaks: true });

// Формулы выносим до marked, после sanitize подставляем <katex-math> —
// custom element лениво подгружает KaTeX (см. client/src/lib/katex-math.ts;
// здесь дублируем определение на случай standalone-страниц без React-оболочки).
const KMATH_TOKEN = (i) => `KMATHZXQ${i}WV`;

function extractMath(text) {
  const store = [];
  const display = [];
  const put = (tex, disp) => {
    store.push(tex);
    display.push(disp);
    return KMATH_TOKEN(store.length - 1);
  };
  let s = String(text);
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_m, t) => put(t, true));
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_m, t) => put(t, true));
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_m, t) => put(t, false));
  s = s.replace(/(?<![\w$])\$([^$\n]+?)\$(?![\w$])/g, (_m, t) => put(t, false));
  return { text: s, store, display };
}

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function md(text = '') {
  const { text: src, store, display } = extractMath(text);
  let html = DOMPurify.sanitize(marked.parse(src), { ADD_ATTR: ['target'] });
  if (store.length) {
    html = html.replace(/KMATHZXQ(\d+)WV/g, (_m, i) => {
      const n = Number(i);
      const tex = store[n] || '';
      return `<katex-math data-tex="${escapeHtml(tex)}" data-display="${display[n] ? '1' : '0'}">${escapeHtml(tex)}</katex-math>`;
    });
  }
  return html;
}

if (typeof customElements !== 'undefined' && !customElements.get('katex-math')) {
  let katexCss = false;
  customElements.define('katex-math', class extends HTMLElement {
    connectedCallback() {
      const tex = this.getAttribute('data-tex') || '';
      const disp = this.getAttribute('data-display') === '1';
      if (!tex) return;
      if (!katexCss) {
        katexCss = true;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '/vendor/katex.min.css';
        document.head.appendChild(link);
      }
      import('/vendor/katex.mjs')
        .then((mod) => {
          const katex = mod.default;
          this.innerHTML = katex.renderToString(tex, { throwOnError: false, displayMode: disp });
          this.classList.add('katex-ready');
        })
        .catch(() => { this.textContent = tex; });
    }
  });
}
export const mdEl = (text, cls = 'prose') => h('div', { class: cls, html: md(text) });

// ---------- toast ----------
let toastBox;
export function toast(text, kind = 'info') {
  const host = document.fullscreenElement || document.body;
  if (!toastBox) toastBox = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
  if (toastBox.parentElement !== host) host.append(toastBox);
  while (toastBox.children.length >= 3) toastBox.firstElementChild.remove();
  const t = h('div', { class: `toast toast-${kind}` }, text);
  toastBox.append(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

// ---------- modal ----------
export function modal({ title, body, actions = [], wide = false, onClose } = {}) {
  const prev = document.activeElement;
  const close = () => {
    if (!wrap.isConnected) return;
    wrap.remove();
    document.removeEventListener('keydown', onKey);
    onClose?.();
    if (prev?.isConnected) prev.focus();
  };
  const onKey = (event) => {
    if ([...document.querySelectorAll('.modal-wrap')].at(-1) !== wrap) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const elements = [...card.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
      .filter((element) => !element.disabled && element.tabIndex >= 0 && element.getClientRects().length);
    if (!elements.length) { event.preventDefault(); card.focus(); return; }
    const first = elements[0], last = elements.at(-1), active = document.activeElement;
    if (!elements.includes(active) || (event.shiftKey ? active === first : active === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };
  const card = h('div', { class: 'modal' + (wide ? ' modal-wide' : ''), role: 'dialog', tabindex: '-1', 'aria-modal': 'true', 'aria-label': title || 'Окно' },
    h('div.modal-head', h('h2.modal-title', title || ''), h('button.icon-btn', { onclick: close, 'aria-label': 'Закрыть' }, icon('x'))),
    h('div.modal-body', body),
    actions.length ? h('div.modal-actions', actions.map((a) => h('button', { class: 'btn ' + (a.primary ? 'btn-primary' : a.danger ? 'btn-danger' : 'btn-ghost'), onclick: (e) => btnLoading(e.currentTarget, async () => { const r = await a.onClick?.(); if (r !== false) close(); }) }, a.label))) : null,
  );
  const wrap = h('div.modal-wrap', { onmousedown: (e) => { if (e.target === wrap) close(); } }, card);
  (document.fullscreenElement || document.body).append(wrap);
  document.addEventListener('keydown', onKey);
  setTimeout(() => (card.querySelector('input,textarea,select') || card.querySelector('.modal-actions .btn-primary') || card).focus?.(), 30);
  return { close, card };
}
export function confirmDialog(text, { title = 'Подтверждение', ok = 'Продолжить', cancel = 'Отмена', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    modal({
      title, body: h('p.muted-strong', text),
      actions: [{ label: cancel, onClick: () => { done = true; resolve(false); } }, { label: ok, primary: !danger, danger, onClick: () => { done = true; resolve(true); } }],
      onClose: () => { if (!done) resolve(false); },
    });
  });
}
export function promptDialog({ title, label, value = '', multiline = false, ok = 'Сохранить', placeholder = '', type = 'text' }) {
  return new Promise((resolve) => {
    let done = false;
    const input = multiline ? h('textarea.input', { rows: 5, placeholder }, value) : h('input.input', { type, value, placeholder, autocomplete: type === 'password' ? 'current-password' : undefined });
    modal({
      title, body: h('label.field', h('span.label', label || ''), input),
      actions: [{ label: 'Отмена', onClick: () => { done = true; resolve(null); } }, { label: ok, primary: true, onClick: () => { done = true; resolve(input.value); } }],
      onClose: () => { if (!done) resolve(null); },
    });
  });
}

// ---------- popover ----------
let currentPop = null;
export function closePopover() { if (currentPop) { currentPop.remove(); currentPop.cleanup?.(); currentPop = null; } }
export function popover(anchor, content, { cls = '', at = null, onClose, keepOpenOn = null } = {}) {
  closePopover();
  const pop = h('div', { class: 'popover ' + cls, role: 'dialog' }, content);
  (document.fullscreenElement || document.body).append(pop);
  const place = () => {
    const r = at || anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = r.left + (r.width || 0) / 2 - pw / 2;
    left = Math.max(8, Math.min(window.innerWidth - pw - 8, left));
    let top = r.bottom + 8;
    if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 8);
    pop.style.left = left + window.scrollX + 'px';
    pop.style.top = top + window.scrollY + 'px';
    const px = r.left + (r.width || 0) / 2, py = r.top + (r.height || 0) / 2;
    pop.style.transformOrigin = (px < window.innerWidth / 2 ? 'left' : 'right') + ' ' + (py < window.innerHeight / 2 ? 'top' : 'bottom');
  };
  place();
  const onDown = (e) => {
    if (pop.contains(e.target)) return;
    if (keepOpenOn && (keepOpenOn === e.target || keepOpenOn.contains?.(e.target))) return;
    if (anchor && anchor.contains?.(e.target)) return;
    closePopover();
  };
  const onKey = (e) => { if (e.key === 'Escape') closePopover(); };
  setTimeout(() => { document.addEventListener('mousedown', onDown); document.addEventListener('touchstart', onDown, { passive: true }); }, 0);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', closePopover, { once: true });
  pop.cleanup = () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('touchstart', onDown); document.removeEventListener('keydown', onKey); onClose?.(); };
  pop.place = place;
  currentPop = pop;
  return pop;
}

// ---------- router ----------
const routes = [];
let notFound = null;
let currentCleanup = null;
let renderVersion = 0;
export function route(pattern, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/\/:(\w+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; }) + '/?$');
  routes.push({ re, keys, handler });
}
export function setNotFound(fn) { notFound = fn; }
export function navigate(to, { replace = false } = {}) {
  const reactNavigate = window.__ruegeReactNavigate;
  if (typeof reactNavigate === 'function') {
    reactNavigate(to, { replace });
    return;
  }
  if (replace) history.replaceState({}, '', to); else history.pushState({}, '', to);
  render();
}
export function onCleanup(fn) { currentCleanup = fn; }
export function disposeRoute() {
  if (currentCleanup) { try { currentCleanup(); } catch { /* cleanup must not break navigation */ } currentCleanup = null; }
  closePopover();
}
export async function render() {
  const version = ++renderVersion;
  closePopover();
  if (currentCleanup) { try { currentCleanup(); } catch { /* */ } currentCleanup = null; }
  const url = new URL(location.href);
  const path = url.pathname;
  const outlet = document.getElementById('main');
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      clear(outlet);
      outlet.append(pageLoading());
      try {
        const el = await r.handler({ params, query: Object.fromEntries(url.searchParams) });
        if (version !== renderVersion) return;
        clear(outlet);
        if (el) outlet.append(el);
      } catch (e) {
        if (version !== renderVersion) return;
        clear(outlet);
        outlet.append(errorState(e));
      }
      window.scrollTo(0, 0);
      document.dispatchEvent(new CustomEvent('routechange', { detail: { path } }));
      return;
    }
  }
  clear(outlet);
  outlet.append(notFound ? notFound() : h('div', 'Страница не найдена'));
}
if (!window.__RUEGE_REACT__) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || a.target === '_blank' || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//') || href.startsWith('/api')) return;
    e.preventDefault();
    navigate(href);
  });
  window.addEventListener('popstate', render);
}

// ---------- helpers ----------
export function errorState(e) {
  const needLogin = e?.status === 401;
  return h('div.empty',
    h('div.empty-icon', icon(needLogin ? 'lock' : 'alert', 28)),
    h('h2', needLogin ? 'Нужен вход' : 'Не получилось открыть страницу'),
    h('p.muted', e?.message || 'Попробуйте обновить страницу'),
    needLogin ? h('a.btn.btn-primary', { href: '/login?next=' + encodeURIComponent(location.pathname) }, 'Войти') : h('a.btn.btn-ghost', { href: '/' }, 'На главную'),
  );
}
export function empty(title, text, action) {
  return h('div.empty', h('div.empty-icon', icon('file', 26)), h('h3', title), text ? h('p.muted', text) : null, action || null);
}
export const fmtDate = (d) => d ? new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}
export const pluralN = (n, one, few, many) => `${n} ${plural(n, one, few, many)}`;
export function secondary(primary, slug = 'russian') {
  const s = subject(slug); if (!s) return 0;
  return s.scale[Math.max(0, Math.min(s.scale.length - 1, Math.round(primary)))];
}
export function pageHead(title, sub, actions) {
  return h('div.page-head', h('div', h('h1.page-title', title), sub ? h('p.page-sub', sub) : null), actions ? h('div.page-actions', actions) : null);
}
export function tag(text, kind = '') { return h('span', { class: 'tag ' + (kind ? 'tag-' + kind : '') }, text); }
export const DIFF = { 1: 'Лёгкий', 2: 'Средний', 3: 'Сложный' };
export const VIS = { public: 'Открытый', unlisted: 'По ссылке', private: 'Закрытый' };
export function select(options, value, props = {}) {
  return h('select.input', props, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l)));
}
export function debounce(fn, ms = 600) {
  let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  f.flush = (...a) => { clearTimeout(t); fn(...a); };
  return f;
}
export async function btnLoading(btn, fn) {
  if (!btn || btn.classList.contains('is-loading')) return;
  btn.classList.add('is-loading');
  const sp = h('span.spin', { 'aria-hidden': 'true' });
  btn.append(sp);
  try {
    const r = await fn();
    sp.remove();
    const ok = icon('check', 16);
    ok.classList.add('spin-ok');
    btn.append(ok);
    await new Promise((res) => setTimeout(res, 420));
    return r;
  } catch (e) {
    btn.classList.add('is-shake');
    setTimeout(() => btn.classList.remove('is-shake'), 550);
    throw e;
  } finally {
    btn.querySelector('.spin, .spin-ok')?.remove();
    btn.classList.remove('is-loading');
  }
}
export function copyText(text) {
  navigator.clipboard?.writeText(text).then(() => toast('Скопировано'), () => toast(text));
}
export function pageLoading() {
  return h('div.page-loading', h('div.sk-wrap', h('div.sk.sk-a'), h('div.sk.sk-b'), h('div.sk.sk-c'), h('div.sk.sk-d')));
}
export function splitLetters(el) {
  if (el.dataset.splitDone) return;
  const wrap = document.createElement('span');
  wrap.className = 'ts-wrap';
  while (el.firstChild) wrap.append(el.firstChild);
  el.append(wrap);
  let i = 0;
  const split = (node) => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...ch.nodeValue].forEach((c) => {
          const s = document.createElement('span');
          s.textContent = c === ' ' ? ' ' : c;
          s.style.setProperty('--i', i++);
          frag.append(s);
        });
        node.replaceChild(frag, ch);
      } else if (ch.nodeType === 1) split(ch);
    }
  };
  split(el);
  el.dataset.splitDone = '1';
  el.classList.add('ts');
}
export function curtainIn(el, { delay = 0 } = {}) {
  if (!el || el.dataset.cu || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.dataset.cu = '1';
  el.classList.add('cu-box');
  const l = h('span.cu-p.l'), r = h('span.cu-p.r');
  el.append(l, r);
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => el.classList.add('cu-on'), delay)));
  setTimeout(() => { l.remove(); r.remove(); el.classList.remove('cu-box', 'cu-on'); delete el.dataset.cu; }, 900 + delay);
}
export function flipSwap(container, node, keyOf = (el) => el.textContent) {
  const first = new Map([...container.querySelectorAll('[data-flip]')].map((el) => [keyOf(el), el.getBoundingClientRect()]));
  container.replaceChildren(node);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  container.querySelectorAll('[data-flip]').forEach((el) => {
    const f = first.get(keyOf(el));
    if (!f) return;
    const l = el.getBoundingClientRect(), dx = f.left - l.left, dy = f.top - l.top;
    if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.22,.61,.36,1)' });
  });
}
export function countUp(el, to = Number(el.dataset.count), dur = 900) {
  if (!Number.isFinite(to)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to.toLocaleString('ru-RU'); return; }
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(to * e).toLocaleString('ru-RU');
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const ANIM_SEL = '.card, .v-card, .subject-card, .theory-card, .news-card, .feature, .kpi, .num-tile, .drill-card, .task-card, .stat-card, .pick-row';
export function animateIn(root) {
  const items = [...root.querySelectorAll(ANIM_SEL)].filter((el) => !el.parentElement.closest(ANIM_SEL));
  items.slice(0, 32).forEach((el, i) => { el.style.setProperty('--i', Math.min(i, 14)); el.classList.add('anim-in'); });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.btn-primary, .btn-ghost, .btn-ok, .btn-danger');
  if (!b || b.classList.contains('is-loading')) return;
  const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height);
  const cx = e.clientX || r.left + r.width / 2, cy = e.clientY || r.top + r.height / 2;
  const w = h('span.rip-wave');
  Object.assign(w.style, { width: size + 'px', height: size + 'px', left: (cx - r.left - size / 2) + 'px', top: (cy - r.top - size / 2) + 'px' });
  b.append(w);
  w.addEventListener('animationend', () => w.remove());
  setTimeout(() => w.remove(), 1200);
});
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let magEl = null, tiltEl = null;
document.addEventListener('pointermove', (e) => {
  if (RM) return;
  const mag = e.target?.closest?.('.magnetic');
  if (mag !== magEl) { magEl?.style.removeProperty('transform'); magEl = mag; }
  if (mag) {
    const r = mag.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    mag.style.transform = d < 140 ? `translate(${(dx / 140 * 10).toFixed(1)}px, ${(dy / 140 * 10).toFixed(1)}px)` : '';
  }
  const t = e.target?.closest?.('.tilt');
  if (t !== tiltEl) { tiltEl?.style.removeProperty('transform'); tiltEl = t; }
  if (t) {
    const r = t.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    t.style.transform = `perspective(800px) rotateY(${((px - .5) * 6).toFixed(2)}deg) rotateX(${((.5 - py) * 6).toFixed(2)}deg)`;
  }
});
export function requireLogin(msg = 'Войдите, чтобы продолжить') {
  if (store.user) return true;
  toast(msg, 'info');
  navigate('/login?next=' + encodeURIComponent(location.pathname + location.search));
  return false;
}
