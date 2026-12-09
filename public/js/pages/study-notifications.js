import { h, pageHead, store } from '../core.js';
import { readLocal, writeLocal } from '../bookmarks.js';

const key = (part) => 'ruege:notifications:' + (store.user?._id || 'guest') + ':' + part;
const pad = (value) => String(value).padStart(2, '0');

export function reminder(stats) {
  const prefs = readLocal(key('settings'), null);
  const now = new Date();
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = prefs?.time || '18:00';
  if (prefs?.enabled === false || `${pad(now.getHours())}:${pad(now.getMinutes())}` < time ||
      readLocal(key('shown'), '') === day) return null;
  const unfinished = stats?.history?.find((item) => item.status === 'active');
  const due = stats?.totals?.dueMistakes;
  const [message, href, action] = due
    ? [`Пора повторить задания с ошибками: ${due}.`, '/mistakes?status=due', 'Повторить ошибки']
    : unfinished ? ['У вас осталась незавершённая тренировка.', '/solve/' + unfinished._id, 'Продолжить']
      : ['Можно выделить несколько минут на короткую тренировку.', '/trainer', 'Начать'];
  const banner = h('aside.notice.row-between', h('p', message),
    h('div.row', h('a.link-btn', { href }, action), h('a.link-btn', { href: '/notifications' }, 'Настройки'),
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => banner.remove() }, 'Закрыть')));
  writeLocal(key('shown'), day);
  return banner;
}

export function page() {
  const prefs = readLocal(key('settings'), null);
  const enabled = h('input', { type: 'checkbox', checked: prefs ? Boolean(prefs.enabled) : true });
  const time = h('input.input', { type: 'time', required: true, value: prefs?.time || '18:00' });
  const status = h('p.small', { role: 'status' });
  return h('div.study-flow.stack', pageHead('Уведомления', 'Напоминания о тренировках и повторениях'),
    h('form.card.stack', { onsubmit: (event) => {
      event.preventDefault();
      status.textContent = writeLocal(key('settings'), { enabled: enabled.checked, time: time.value })
        ? 'Настройки сохранены' : 'Не удалось сохранить настройки в браузере';
    } },
    h('label.row', enabled, 'Показывать напоминания внутри сайта'),
    h('label.field', h('span.label', 'Показывать после этого времени'), time),
    h('p.small.muted', 'Напоминание появляется в кабинете после указанного времени, не чаще одного раза в день. Время берётся из настроек устройства.'),
    h('div.row', h('button.btn.btn-primary', { type: 'submit' }, 'Сохранить')), status));
}
