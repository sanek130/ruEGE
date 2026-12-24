// Жидкое стекло: пилюля-индикатор для сегмент-контролов (.seg, .cx-tabs, .solution-tabs-list).
// Одна rAF-пружина на контрол; gooey-фильтр только на слое индикатора; деградация без filter/reduced-motion.
const SEL = '.seg, .cx-tabs, .solution-tabs-list, .study-view-controls';
const states = new Map();
let svgFilter = null;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('user-reduced-motion');
const segBtn = (el) => [...el.querySelectorAll('button, a')].filter((b) => b.offsetParent !== null);

function targetOf(el) {
  const btns = segBtn(el);
  if (!btns.length) return null;
  return btns.find((b) => b.matches(':hover'))
    || btns.find((b) => b.classList.contains('on') || b.classList.contains('is-active') || b.getAttribute('aria-pressed') === 'true')
    || btns[0];
}

function ensureFilter() {
  if (svgFilter !== null || !document.body) return svgFilter;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
  svg.innerHTML = '<defs><filter id="ruege-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10"/></filter></defs>';
  document.body.append(svg);
  svgFilter = 'url(#ruege-goo)';
  return svgFilter;
}

function enhance(el) {
  if (states.has(el) || el.dataset.jelly === 'off' || !segBtn(el).length) return;
  const pill = document.createElement('span');
  pill.className = 'jelly-pill';
  pill.setAttribute('aria-hidden', 'true');
  const prevPos = el.style.position;
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.classList.add('has-jelly');
  el.append(pill);

  const st = { el, pill, x: 0, y: 0, w: 0, h: 0, tx: 0, ty: 0, tw: 0, th: 0, raf: 0 };
  states.set(el, st);

  const render = () => {
    pill.style.transform = `translate(${st.x}px, ${st.y}px)`;
    pill.style.width = Math.max(0, st.w) + 'px';
    pill.style.height = Math.max(0, st.h) + 'px';
  };
  const tick = () => {
    st.raf = 0;
    const k = 320, c = 26, dt = 1 / 60;
    let moved = false;
    for (const [cur, tgt, vel] of [['x', 'tx', 'vx'], ['y', 'ty', 'vy'], ['w', 'tw', 'vw'], ['h', 'th', 'vh']]) {
      st[vel] = (st[vel] || 0) + (k * (st[tgt] - st[cur]) - c * (st[vel] || 0)) * dt;
      st[cur] += st[vel] * dt;
      if (Math.abs(st[tgt] - st[cur]) > 0.4 || Math.abs(st[vel]) > 0.4) moved = true;
    }
    render();
    if (moved) st.raf = requestAnimationFrame(tick);
  };
  const place = (animate) => {
    const t = targetOf(el);
    if (!t) return;
    const er = el.getBoundingClientRect(), br = t.getBoundingClientRect();
    st.tx = br.left - er.left; st.ty = br.top - er.top; st.tw = br.width; st.th = br.height;
    if (!animate || reduced()) {
      st.x = st.tx; st.y = st.ty; st.w = st.tw; st.h = st.th;
      render();
      return;
    }
    if (!st.raf) st.raf = requestAnimationFrame(tick);
  };
  st.place = place;

  if (!reduced()) {
    const f = ensureFilter();
    if (f) pill.style.filter = f;
  } else {
    pill.style.transition = 'transform 200ms cubic-bezier(.2,.9,.25,1), width 200ms cubic-bezier(.2,.9,.25,1), height 200ms cubic-bezier(.2,.9,.25,1)';
  }
  place(false);

  const onOver = (e) => { if (e.target.closest?.(SEL) === el) place(true); };
  const onClick = () => place(true);
  const onFocus = () => place(true);
  el.addEventListener('pointerover', onOver);
  el.addEventListener('click', onClick, true);
  el.addEventListener('focusin', onFocus);
  st.cleanup = () => {
    if (st.raf) cancelAnimationFrame(st.raf);
    el.removeEventListener('pointerover', onOver);
    el.removeEventListener('click', onClick, true);
    el.removeEventListener('focusin', onFocus);
    pill.remove();
    el.classList.remove('has-jelly');
    if (prevPos === '') el.style.position = '';
    states.delete(el);
  };
}

function scan(root = document) {
  root.querySelectorAll?.(SEL).forEach((el) => {
    if (el.isConnected && segBtn(el).length) enhance(el);
  });
}

export function initLiquidSeg() {
  scan();
  const mo = new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches?.(SEL)) enhance(n);
      else n.querySelectorAll?.(SEL).forEach(enhance);
    }
    for (const m of muts) for (const n of m.removedNodes) {
      if (n.nodeType !== 1) continue;
      if (states.has(n)) states.get(n).cleanup();
      n.querySelectorAll?.(SEL).forEach((el) => states.get(el)?.cleanup());
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => states.forEach((st) => st.place(false)));
}
