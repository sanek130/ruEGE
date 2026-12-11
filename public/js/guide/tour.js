import { h, icon, confirmDialog, store } from '../core.js';
import { GUIDE_STEPS, guideStepKey, guideState, saveGuideState } from './steps.js';
import { saveLearningPrefs } from '../learning-prefs-sync.js';

const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Интерактивный тур с роботом-талисманом. Пропускает шаги, чья цель не найдена.
export function startGuide({ uid = store.user?._id || 'guest', startAt = 0, onDone } = {}) {
  if (document.getElementById('guide-tour')) return;
  const stepKey = guideStepKey(uid);
  let idx = Math.min(startAt, GUIDE_STEPS.length - 1);
  try { idx = Math.max(idx, Number(localStorage.getItem(stepKey)) || 0); } catch { /* */ }
  let finished = false;

  const veil = h('div.guide-veil', { 'aria-hidden': 'true' });
  const bubble = h('div.guide-bubble card', { role: 'dialog', 'aria-modal': 'false', 'aria-label': 'Интерактивный гайд' });
  const root = h('div', { id: 'guide-tour' }, veil, bubble);
  (document.fullscreenElement || document.body).append(root);

  const say = h('p.guide-text', { 'aria-live': 'polite' });
  const dots = h('div.guide-dots', { role: 'tablist', 'aria-label': 'Шаги гайда' });
  const counter = h('span.small.muted');
  const backBtn = h('button.btn.btn-ghost.btn-sm', { type: 'button' }, 'Назад');
  const nextBtn = h('button.btn.btn-primary.btn-sm', { type: 'button' }, 'Далее');
  const skipStepBtn = h('button.btn.btn-ghost.btn-sm', { type: 'button' }, 'Пропустить шаг');
  const skipAllBtn = h('button.btn.btn-ghost.btn-sm', { type: 'button' }, 'Пропустить гайд');
  bubble.append(
    h('div.guide-head', h('div.stack', h('b.guide-title'), counter)),
    say,
    dots,
    h('div.guide-foot', backBtn, skipStepBtn, skipAllBtn, nextBtn));

  const saveStep = () => {
    try { localStorage.setItem(stepKey, String(idx)); } catch { /* */ }
    if (store.user) saveLearningPrefs({ guide: { ...guideState(uid), step: idx } });
  };
  const finish = (completed) => {
    if (finished) return;
    finished = true;
    document.querySelector('.guide-spot')?.classList.remove('guide-spot');
    saveGuideState(uid, { done: true, completed, at: Date.now() });
    if (store.user) saveLearningPrefs({ guide: { done: true, completed, step: idx, at: new Date().toISOString() } });
    root.remove();
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('routechange', onNav);
    onDone?.(completed);
  };

  const findTarget = (sel) => {
    if (!sel) return null;
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
    }
    return null;
  };

  function place(target) {
    const vw = innerWidth, vh = innerHeight;
    const br = bubble.getBoundingClientRect();
    let top, left;
    if (!target) { top = vh - br.height - 24; left = Math.max(12, (vw - br.width) / 2); }
    else {
      const r = target.getBoundingClientRect();
      const below = r.bottom + 12 + br.height < vh;
      top = below ? r.bottom + 12 : Math.max(12, r.top - br.height - 12);
      left = Math.min(Math.max(12, r.left), vw - br.width - 12);
      if (vw < 640) { left = 12; top = Math.min(top, vh - br.height - 12); }
    }
    bubble.style.top = Math.max(12, top) + 'px';
    bubble.style.left = left + 'px';
    bubble.style.right = 'auto';
    bubble.style.bottom = 'auto';
  }

  function drawDots() {
    dots.replaceChildren(...GUIDE_STEPS.map((st, i) =>
      h('button', { type: 'button', class: 'guide-dot' + (i === idx ? ' on' : ''),
        'aria-label': `Шаг ${i + 1}: ${st.title}`, 'aria-current': i === idx ? 'step' : null,
        onclick: () => { idx = i; saveStep(); draw(); } })));
  }

  function draw() {
    // Пропускаем шаги без видимой цели (кроме приветствия и финала)
    let guard = 0;
    while (idx < GUIDE_STEPS.length && guard++ < GUIDE_STEPS.length) {
      const st = GUIDE_STEPS[idx];
      const target = st.target ? findTarget(st.target) : null;
      if (st.target && !target) { idx++; continue; }
      document.querySelector('.guide-spot')?.classList.remove('guide-spot');
      if (target) {
        target.classList.add('guide-spot');
        target.scrollIntoView({ block: 'center', behavior: REDUCED() ? 'auto' : 'smooth' });
      }
      bubble.querySelector('.guide-title').textContent = st.title;
      say.textContent = st.text;
      counter.textContent = `Шаг ${idx + 1} из ${GUIDE_STEPS.length}`;
      backBtn.disabled = idx === 0;
      const last = idx === GUIDE_STEPS.length - 1;
      nextBtn.textContent = last ? 'Начать' : 'Далее';
      skipStepBtn.hidden = last;
      drawDots();
      saveStep();
      requestAnimationFrame(() => place(target));
      nextBtn.focus({ preventScroll: true });
      return;
    }
    finish(true);
  }

  const next = () => { if (idx >= GUIDE_STEPS.length - 1) finish(true); else { idx++; draw(); } };
  const prev = () => { if (idx > 0) { idx--; draw(); } };
  backBtn.onclick = prev;
  nextBtn.onclick = next;
  skipStepBtn.onclick = () => { idx++; draw(); };
  skipAllBtn.onclick = async () => {
    if (await confirmDialog('Точно пропустить гайд? Его можно запустить снова в меню.', { ok: 'Пропустить', danger: true })) finish(false);
  };

  function onKey(e) {
    if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === 'Escape') { e.preventDefault(); skipAllBtn.onclick(); }
  }
  function onNav() { // после перехода по ссылке цель могла появиться — перерисуем текущий шаг
    if (!finished) draw();
  }
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('routechange', onNav);
  draw();
  return { next, prev, finish };
}

// Автозапуск при первом визите
export function maybeStartGuide() {
  // На страницах входа/регистрации тур не запускаем — он бы перекрыл формы
  if (/^\/(login|register)/.test(location.pathname)) return;
  const uid = store.user?._id || 'guest';
  let state = null;
  try { state = JSON.parse(localStorage.getItem('ruege:guide:' + uid) || 'null'); } catch { /* */ }
  if (state?.done) return;
  const saved = Number(localStorage.getItem('ruege:guide:' + uid + ':step')) || 0;
  startGuide({ uid, startAt: saved });
}
