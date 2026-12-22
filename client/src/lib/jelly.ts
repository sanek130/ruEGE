/* ─── Живые кнопки (jelly-physics): пружина нажатия, курсорный свет, тянучесть ───
 * Делегированный движок без React: один rAF-цикл, фиксированный шаг 60 Гц.
 * Формулы из спеки пользователя:
 *   press:  v += (to - x) * 0.005 - v * 0.06;  x += v;   to = 0.92 при нажатии, 1 при отпускании
 *   тянучесть: str.to = 8 * tanh(far / 90);   long = 1 + str.x / 100;
 *             scale = `${grow * long} ${grow / long}`  (площадь сохраняется), rotate — к курсору
 * Уважает prefers-reduced-motion и отключается на нём.
 */

const SEL = '.btn-glow, .btn-primary, .btn-hero-ghost, [data-jelly]';
const STIFFNESS = 0.005;
const DAMPING = 0.06;
const PRESS_TO = 0.92;
const STRETCH = 8; // максимум % вытяжки у курсора
const STEP = 1000 / 60;

interface Spring { x: number; v: number; to: number }
interface JellyState {
  press: Spring;
  str: Spring;
  angle: number;
  hover: boolean;
  down: boolean;
}

export function initJelly(): void {
  if (typeof document === 'undefined') return;
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  } catch { /* нет matchMedia — считаем, что можно */ }

  document.documentElement.classList.add('js-jelly');

  const tracked = new Map<HTMLElement, JellyState>();
  const pointer = { x: 0, y: 0, seen: false };
  let raf: number | null = null;
  let last = 0;
  let acc = 0;

  const pick = (target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof Element)) return null;
    const el = target.closest<HTMLElement>(SEL);
    if (!el) return null;
    if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return null;
    return el;
  };

  const getState = (el: HTMLElement): JellyState => {
    let st = tracked.get(el);
    if (!st) {
      st = {
        press: { x: 1, v: 0, to: 1 },
        str: { x: 0, v: 0, to: 0 },
        angle: 0,
        hover: false,
        down: false,
      };
      tracked.set(el, st);
    }
    return st;
  };

  const ensureLoop = () => {
    if (raf === null) {
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  const lightVars = (el: HTMLElement, e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--jx', `${e.clientX - r.left}px`);
    el.style.setProperty('--jy', `${e.clientY - r.top}px`);
  };

  /* ---------- события ---------- */
  document.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.seen = e.pointerType !== 'touch';
      const el = pick(e.target);
      if (el && tracked.has(el)) {
        const st = tracked.get(el)!;
        st.hover = true;
        el.classList.add('is-lit');
        lightVars(el, e);
      }
    },
    { passive: true },
  );

  document.addEventListener(
    'pointerover',
    (e) => {
      const el = pick(e.target);
      if (!el) return;
      const st = getState(el);
      st.hover = true;
      el.classList.add('is-lit');
      if (e instanceof PointerEvent) lightVars(el, e);
      ensureLoop();
    },
    true,
  );

  document.addEventListener(
    'pointerout',
    (e) => {
      const el = pick(e.target);
      if (!el || !tracked.has(el)) return;
      const toEl = e.relatedTarget;
      if (toEl instanceof Element && el.contains(toEl)) return; // ещё внутри
      const st = tracked.get(el)!;
      st.hover = false;
      el.classList.remove('is-lit');
    },
    true,
  );

  const pressDown = (el: HTMLElement) => {
    const st = getState(el);
    st.down = true;
    st.press.to = PRESS_TO;
    el.classList.add('is-pressed');
    ensureLoop();
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.seen = e.pointerType !== 'touch';
      const el = pick(e.target);
      if (!el) return;
      const st = getState(el);
      st.hover = true;
      el.classList.add('is-lit');
      lightVars(el, e);
      pressDown(el);
    },
    true,
  );

  const releaseAll = () => {
    tracked.forEach((st, el) => {
      if (!st.down) return;
      st.down = false;
      st.press.to = 1;
      el.classList.remove('is-pressed');
    });
    ensureLoop();
  };

  window.addEventListener('pointerup', releaseAll, { passive: true });
  window.addEventListener('pointercancel', releaseAll, { passive: true });
  window.addEventListener('blur', () => {
    pointer.seen = false;
    releaseAll();
  });
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.seen = false;
  });

  /* клавиатура: только визуал, нативный click не трогаем */
  document.addEventListener('keydown', (e) => {
    if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
    const el = pick(e.target);
    if (el) pressDown(el);
  });
  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    const el = pick(e.target);
    if (!el || !tracked.has(el)) return;
    const st = tracked.get(el)!;
    if (st.down) {
      st.down = false;
      st.press.to = 1;
      el.classList.remove('is-pressed');
      ensureLoop();
    }
  });

  /* ---------- физика ---------- */
  const stepSpring = (s: Spring) => {
    s.v += (s.to - s.x) * STIFFNESS - s.v * DAMPING;
    s.x += s.v;
  };

  const tick = (now: number) => {
    let dt = now - last;
    last = now;
    if (dt > 100) dt = 100;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      tracked.forEach((st) => {
        stepSpring(st.press);
        stepSpring(st.str);
      });
      acc -= STEP;
      n++;
    }
    if (n === 5) acc = 0;

    const dead: HTMLElement[] = [];
    tracked.forEach((st, el) => {
      if (!el.isConnected) {
        dead.push(el);
        return;
      }
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;

      // цели: тянучесть и угол — если кнопка активна (hover или нажата) и мышь видима
      let targetAngle = 0;
      if ((st.hover || st.down) && pointer.seen) {
        const dx = pointer.x - cx;
        const dy = pointer.y - cy;
        const far = Math.hypot(dx, dy);
        st.str.to = STRETCH * Math.tanh(far / 90);
        let a = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (a > 90) a -= 180;
        if (a < -90) a += 180;
        targetAngle = a;
      } else {
        st.str.to = 0;
      }
      // угол плавно к цели
      st.angle += (targetAngle - st.angle) * 0.18;

      const grow = st.press.x;
      const long = 1 + st.str.x / 100;
      // поворот затухает, когда курсор далеко или рядом по центру — текст не «кутится» зря
      const calm = Math.min(1, Math.hypot(pointer.x - cx, pointer.y - cy) / 160);
      const rot = st.angle * calm;
      el.style.scale = `${(grow * long).toFixed(4)} ${(grow / long).toFixed(4)}`;
      el.style.rotate = `${rot.toFixed(2)}deg`;

      // осели и неактивны — снимаем инлайн-стили и forget
      const idle =
        !st.hover &&
        !st.down &&
        Math.abs(st.str.x) < 0.05 &&
        Math.abs(st.str.v) < 0.002 &&
        Math.abs(grow - 1) < 0.004 &&
        Math.abs(st.press.v) < 0.001 &&
        Math.abs(rot) < 0.2;
      if (idle) {
        el.style.scale = '';
        el.style.rotate = '';
        tracked.delete(el);
      }
    });
    dead.forEach((el) => tracked.delete(el));

    if (tracked.size > 0) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = null;
    }
  };
}