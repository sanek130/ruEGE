import { h, pageHead, store } from '../core.js';
import { GUIDE_STEPS, clearGuideState, guideState, guideStepKey } from '../guide/steps.js';
import { startGuide } from '../guide/tour.js';
import { saveLearningPrefs } from '../learning-prefs-sync.js';

export function page() {
  const uid = store.user?._id || 'guest';
  return h('div', pageHead('Интерактивный гайд', 'Пошаговой тур по сайту',
      h('div.row',
        h('button.btn.btn-primary', { type: 'button', onclick: () => { clearGuideState(uid); startGuide({ uid, startAt: 0 }); } }, 'Начать гайд'),
        h('button.btn.btn-ghost', { type: 'button', onclick: () => { clearGuideState(uid); saveLearningPrefs({ guide: null }); } }, 'Сбросить прогресс'))),
    h('div.card.stack',
      h('p.muted', 'Гайд подсвечивает элементы интерфейса и рассказывает, что они делают. Шаги можно пропускать, прогресс сохраняется.'),
      h('ol.guide-list', GUIDE_STEPS.map((st) => h('li', h('b', st.title), h('span.muted', ' — ' + st.text))))));
}

export function maybeStartGuide() {
  const uid = store.user?._id || 'guest';
  if (guideState(uid)?.done || guideState(uid)?.completed) return;
  const saved = Number(localStorage.getItem(guideStepKey(uid)) || 0) || 0;
  startGuide({ uid, startAt: saved });
}
