import { h, pageHead, store } from '../core.js';
import { GUIDE_STEPS, clearGuideState } from '../guide/steps.js';
import { startGuide } from '../guide/tour.js';
import { robot } from '../guide/robot.js';

export function page() {
  const uid = store.user?._id || 'guest';
  return h('div', pageHead('Интерактивный гайд', 'Пошаговой тур по сайту с роботом-помощником',
      h('div.row',
        h('button.btn.btn-primary', { type: 'button', onclick: () => { clearGuideState(uid); startGuide({ uid, startAt: 0 }); } }, 'Начать гайд'),
        h('button.btn.btn-ghost', { type: 'button', onclick: () => { clearGuideState(uid); } }, 'Сбросить прогресс'))),
    h('div.card.stack',
      h('div.row', robot(), h('p.muted', 'Гайд подсвечивает элементы интерфейса и рассказывает, что они делают. Шаги можно пропускать, прогресс сохраняется.')),
      h('ol.guide-list', GUIDE_STEPS.map((st) => h('li', h('b', st.title), h('span.muted', ' — ' + st.text))))));
}
