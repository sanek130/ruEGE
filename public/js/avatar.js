import { h } from './core.js';

const roles = new Set(['student', 'teacher', 'admin']);

export function avatar(user) {
  const name = (user?.name || user?.email || 'Гость').trim();
  const role = roles.has(user?.role) ? user.role : 'guest';
  return h('span.workspace-avatar', { 'aria-hidden': 'true' },
    h('img', { src: '/avatars/' + role + '.png', alt: '', width: 32, height: 32, onerror: (event) => {
      event.currentTarget.replaceWith(h('span.avatar', name.slice(0, 1).toUpperCase()));
    } }));
}
