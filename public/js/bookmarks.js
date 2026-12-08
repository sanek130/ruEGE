import { h, toast } from './core.js';

const key = 'ruege:content-bookmarks';

export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function writeLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function contentBookmarks() {
  const entries = readLocal(key, []);
  return Array.isArray(entries) ? entries.filter((entry) => entry?.href?.startsWith('/') && !entry.href.startsWith('//')) : [];
}
export function removeContent(href) {
  return writeLocal(key, contentBookmarks().filter((entry) => entry.href !== href));
}
export function clearContent() {
  return writeLocal(key, []);
}
export function bookmarkButton(type, title, href) {
  const button = h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => {
    const list = contentBookmarks();
    const saved = list.some((item) => item.href === href);
    if (!writeLocal(key, saved ? list.filter((item) => item.href !== href) : [...list, { type, title, href }])) {
      toast('Не удалось сохранить закладку', 'warn');
    }
    refresh();
  } });
  function refresh() {
    const saved = contentBookmarks().some((item) => item.href === href);
    button.textContent = saved ? 'Убрать закладку' : 'В закладки';
    button.setAttribute('aria-pressed', String(saved));
  }
  refresh();
  return button;
}
