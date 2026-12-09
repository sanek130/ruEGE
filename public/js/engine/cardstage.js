import { h, icon } from '../core.js';

// Каркас «терминальной» карточки — тот же вид, что у экрана решения задачи:
// топбар-тикер, канвас с прокруткой, боковая панель, стеклянный рейл
// инструментов и нижняя зона с кнопками действий.
export function cardStage({ num = '—', sub = '', indicators = [], actions = [], body = [], aside = null, rail = [], foot = [], bot = '', extraClass = '' }) {
  const top = h('div.term-top',
    h('span.term-grip', { 'aria-hidden': 'true' }, icon('grip', 14)),
    h('div.term-ticker', h('span.tk-num', num), sub ? h('span.tk-sub', sub) : null),
    h('div.term-indicators', ...indicators.filter(Boolean)),
    h('div.term-actions', ...actions.filter(Boolean)));
  const panel = h('section.ege-exercise-panel', { 'aria-label': sub || num },
    h('div.ege-exercise-body', ...(Array.isArray(body) ? body : [body])));
  const railR = rail.length ? h('div.term-rail-r', h('div.term-rail-in', ...rail.filter(Boolean))) : null;
  const stage = h('div', {
    class: 'solve-stage card-stage chrome-on clean' + (aside ? '' : ' side-hidden') + (extraClass ? ' ' + extraClass : ''),
  },
    top, panel, aside, railR,
    h('div.term-bot',
      h('div.term-bot-main', h('span.muted.small', bot || '')),
      h('div.term-foot-zone', ...foot.filter(Boolean))));
  if (!railR) stage.style.setProperty('--railw', '0px');
  return stage;
}
