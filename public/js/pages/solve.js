import { reportReasons } from '/shared/reports.js';
import { countdown, formatDuration } from '/shared/study-clock.js';
import { h, icon, api, store, clear, toast, modal, confirmDialog, onCleanup, navigate, debounce, taskMeta, subject, md, DIFF, pluralN, fmtDateTime, setUser, btnLoading, curtainIn } from '../core.js';
import { createTaskView, showRule, ruleInfo } from '../engine/task.js';
import { startStudy } from './bank.js';
import { buildExplanation } from '../engine/explain.js';

export function reportDialog({ task, theory, word } = {}) {
  const ta = h('textarea.input', { rows: 5, placeholder: 'Что не так? Например: «в ряду 3 должна быть буква и», «опечатка в объяснении»' });
  const reason = h('select.input', null, Object.entries(reportReasons).map(([value, name]) =>
    h('option', { value, selected: value === 'other' }, name)));
  if (word) ta.value = `Слово «${word}»: `;
  modal({
    title: 'Сообщить об ошибке',
    body: h('div.stack', h('p.muted.small', task ? 'Сообщение получит автор задания и администраторы.' : 'Сообщение получат администраторы.'),
      h('label.field', h('span.label', 'Причина'), reason), h('label.field', h('span.label', 'Описание'), ta)),
    actions: [{ label: 'Отмена' }, {
      label: 'Отправить', primary: true, onClick: async () => {
        if (ta.value.trim().length < 3) { toast('Опишите ошибку'); return false; }
        await api('/reports', { method: 'POST', body: { task, theory, reason: reason.value, message: ta.value } });
        toast('Спасибо, сообщение отправлено', 'ok');
      },
    }],
  });
}

// ---------- перетаскиваемые панели (ruege:layout) ----------
const LAYOUT_KEY = 'ruege:layout';
function loadLayout() {
  try { return JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}') || {}; } catch { return {}; }
}
function saveLayout(layout) {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch { /* storage unavailable */ }
}
function dockZone(x, y) {
  const m = 72;
  if (y < m + 66) return 'top';
  if (y > innerHeight - m) return 'bottom';
  if (x < m) return 'left';
  if (x > innerWidth - m) return 'right';
  return null;
}
function applyDock(el, layout, key, cfg) {
  el.classList.remove('docked', 'dock-top', 'dock-bottom', 'dock-left', 'dock-right', 'dock-free');
  el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.width = el.style.transform = '';
  if (!cfg?.pos || cfg.pos === 'dock') return;
  if (cfg.pos === 'free') {
    el.classList.add('docked', 'dock-free');
    el.style.left = cfg.x + 'px'; el.style.top = cfg.y + 'px'; el.style.width = (cfg.w || 320) + 'px';
  } else {
    el.classList.add('docked', 'dock-' + cfg.pos);
  }
  layout[key] = cfg;
}
function makeDockable(el, layout, key) {
  if (!el || el.dataset.dockable || matchMedia('(max-width: 860px)').matches) return;
  el.dataset.dockable = '1';
  const saved = layout[key];
  if (saved) applyDock(el, layout, key, saved);
  const grip = h('button.dock-grip', { type: 'button', 'aria-label': 'Переместить панель', title: 'Перетащите, чтобы переместить панель' }, icon('grip', 12));
  el.append(grip);
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || matchMedia('(max-width: 860px)').matches) return;
    e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect();
    const ox = e.clientX - r.left, oy = e.clientY - r.top;
    el.classList.add('docked', 'dock-free');
    el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.width = r.width + 'px';
    el.style.right = el.style.bottom = el.style.transform = '';
    const move = (ev) => { el.style.left = ev.clientX - ox + 'px'; el.style.top = ev.clientY - oy + 'px'; };
    const up = (ev) => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      const zone = dockZone(ev.clientX, ev.clientY);
      const cfg = zone ? { pos: zone } : { pos: 'free', x: ev.clientX - ox, y: ev.clientY - oy, w: r.width };
      applyDock(el, layout, key, cfg);
      saveLayout(layout);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  });
}
function resetDocked(root) {
  document.querySelectorAll('.docked').forEach((el) => {
    el.classList.remove('docked', 'dock-top', 'dock-bottom', 'dock-left', 'dock-right', 'dock-free');
    el.removeAttribute('style');
  });
  document.querySelectorAll('.dock-grip').forEach((g) => g.remove());
  document.querySelectorAll('[data-dockable]').forEach((el) => { el.dataset.dockable = ''; });
}

function verdictOf(it) {
  if (it.score == null || it.max == null) return '';
  if (it.score >= it.max && it.max > 0) return 'ok';
  if (it.score > 0) return 'part';
  return 'bad';
}

export async function page({ params, query }) {
  const data = await api('/attempts/' + params.id);
  let A = data.attempt;
  const role = data.role;
  const isOwner = role === 'owner';
  const isExam = A.kind === 'exam';
  const from = (!isExam || A.mode === 'diagnostic') && /^\/(?:bank|train|trainer|diagnostic)(?:\?|$)/.test(query.from || '') ? query.from : '';
  const back = from || (isExam ? '/variants' : '/train');
  const backLabel = isExam && !from ? 'Варианты' : from.startsWith('/bank') ? 'Подборка в банке' : from === '/trainer' ? 'Тренажёр' : from === '/diagnostic' ? 'Диагностика' : 'Тренировки';
  const saved = new Set(isOwner ? (await api('/tasks/saved', { silent: true }).catch(() => ({ ids: [] }))).ids : []);
  let cur = Math.max(0, Math.min(A.items.length - 1, Math.trunc(Number(query.i) || 0)));
  let view = null;
  let wasFinished = false;
  const flagKey = 'ruege:flags:' + A._id;
  let storedFlags = [];
  try { storedFlags = JSON.parse(localStorage.getItem(flagKey) || '[]'); } catch { /* browser storage unavailable */ }
  const flagged = new Set(Array.isArray(storedFlags) ? storedFlags : []);
  const subj = subject(A.subject);

  const kindText = kindLabel();
  const stageOn = matchMedia('(min-width: 861px)').matches;
  if (stageOn) document.documentElement.classList.add('solve-stage-on');
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('user-reduced-motion');
  const focusModeOn = () => document.documentElement.classList.contains('user-focus-mode');
  const ACC_COLORS = ['#a78bfa', '#22d3ee', '#fbbf24', '#a3e635', '#f472b6'];
  const root = h('div.solve-page.solve-stage');
  const edgeL = h('div.solve-edge.solve-edge-l');
  const edgeR = h('div.solve-edge.solve-edge-r');
  const kbdHint = h('div.solve-kbd-hint', 'Alt — интерфейс · Alt+←/→ — навигация · Esc — назад');
  let chromeOn = false, edgeHover = false, altHeld = false;
  const setChrome = (v) => { chromeOn = v; root.classList.toggle('chrome-on', v); };
  const onEdgeEnter = () => { edgeHover = true; setChrome(true); };
  const onEdgeLeave = (e) => {
    if (e.relatedTarget && (edgeL.contains(e.relatedTarget) || edgeR.contains(e.relatedTarget))) return;
    edgeHover = false; setChrome(altHeld);
  };
  edgeL.addEventListener('mouseenter', onEdgeEnter);
  edgeR.addEventListener('mouseenter', onEdgeEnter);
  edgeL.addEventListener('mouseleave', onEdgeLeave);
  edgeR.addEventListener('mouseleave', onEdgeLeave);
  const onAltDown = (e) => { if (e.key === 'Alt' && !e.repeat) { altHeld = true; setChrome(true); } };
  const onAltUp = (e) => { if (e.key === 'Alt') { altHeld = false; if (!edgeHover) setChrome(false); } };
  const onWinBlur = () => { altHeld = false; edgeHover = false; setChrome(false); };
  window.addEventListener('keydown', onAltDown);
  window.addEventListener('keyup', onAltUp);
  window.addEventListener('blur', onWinBlur);
  const ringFg = h('circle.ring-fg', { cx: 23, cy: 23, r: 19, 'stroke-dasharray': 119.4, 'stroke-dashoffset': 119.4 });
  const ringNum = h('span.ring-num', '0');
  const ring = h('div.solve-ring',
    h('svg', { viewBox: '0 0 46 46', width: 46, height: 46, 'aria-hidden': 'true' },
      h('defs', h('linearGradient', { id: 'ring-grad', x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
        h('stop', { offset: '0%', 'stop-color': '#a78bfa' }), h('stop', { offset: '100%', 'stop-color': '#22d3ee' }))),
      h('circle.ring-bg', { cx: 23, cy: 23, r: 19 }), ringFg), ringNum);
  const streakEl = h('span.solve-streak', icon('fire', 14), '0');
  const forksPending = new Set(), forksDone = new Set();
  let forkFor = -1, slideDir = 0;
  const prevBest = store.user?.streak?.best || 0;
  let lastBest = prevBest;
  const layoutStore = loadLayout();
  const ACC_FOR_RULE = ['#a78bfa', '#22d3ee', '#fbbf24', '#a3e635', '#f472b6'];

  const numsNav = h('div.ege-question-steps', { role: 'tablist', 'aria-label': 'Задания' });
  const strip = h('div.ege-question-strip', h('span', 'ЗАДАНИЕ'), numsNav, h('span.ege-step-of', `из ${A.items.length}`));
  const topNum = h('span.ege-task-number');
  const topTitle = h('b');
  const topSub = h('small');
  const topMeta = h('div.ege-task-meta');
  const topBar = h('div.ege-exercise-top', h('div.ege-task-id', topNum, h('span', topTitle, topSub)), topMeta, streakEl, ring);
  const body = h('div.ege-exercise-body');
  const panel = h('section.ege-exercise-panel', { 'aria-label': 'Задание' }, topBar, strip, body);
  if (panel.requestFullscreen && document.fullscreenEnabled) {
    const expand = h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => {
      try {
        if (document.fullscreenElement === panel) await document.exitFullscreen();
        else await panel.requestFullscreen();
      } catch { toast('Полноэкранный режим недоступен', 'warn'); }
    } }, 'Полный экран');
    const syncFullscreen = () => {
      expand.textContent = document.fullscreenElement === panel ? 'Закрыть полный экран' : 'Полный экран';
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    onCleanup(() => document.removeEventListener('fullscreenchange', syncFullscreen));
    topBar.append(expand);
  }
  const side = h('aside.ege-aside');
  const subEl = h('p', kindText);
  const bcLast = h('span');
  root.append(
    h('div.ege-breadcrumb', { 'aria-label': 'Путь страницы' },
      h('a', { href: back }, backLabel), icon('chevronR', 13), bcLast),
    h('section.ege-heading',
      h('div', null,
        h('div.ege-eyebrow', h('span', 'РУССКИЙ ЯЗЫК'), h('i'), 'ЕГЭ 2026'),
        h('h1', A.title || 'Решение'),
        subEl),
      !isOwner ? h('span.tag.tag-warn', icon('eye', 14), 'Просмотр работы ученика') : null),
    h('div.ege-columns', panel, side),
    h('footer.ege-footer', h('span', 'ruЕГЭ ', h('i'), ' ЕГЭ 2026'), h('a', { href: back }, 'К списку ', icon('chevronR', 13))),
    edgeL, edgeR, kbdHint,
  );

  function kindLabel() {
    const k = A.mode === 'diagnostic' ? 'Диагностика' : { exam: 'Пробный вариант', training: 'Тренировка', mistakes: 'Работа над ошибками' }[A.kind] || '';
    const parts = [k, pluralN(A.items.length, 'задание', 'задания', 'заданий')];
    if (A.assignment) parts.push('работа от учителя');
    if (A.status === 'finished') parts.push('завершено ' + fmtDateTime(A.finishedAt));
    return parts.join(' · ');
  }
  const active = () => A.status === 'active';
  const reviewMode = (it) => !active() || (it.checked && !isExam) || !isOwner;

  // ---------- автосохранение ----------
  const pending = new Map();
  const localDrafts = new Map();
  const draftKey = 'ruege:unsent:' + A._id;
  function persistDrafts() {
    try {
      if (localDrafts.size) localStorage.setItem(draftKey, JSON.stringify([...localDrafts]));
      else localStorage.removeItem(draftKey);
    } catch { /* browser storage unavailable */ }
  }
  if (isOwner && active()) {
    try {
      for (const [index, draft] of JSON.parse(localStorage.getItem(draftKey) || '[]')) {
        const item = Number.isInteger(index) && A.items[index];
        if (!item || (item.checked && !isExam) || typeof draft?.answer !== 'string') continue;
        Object.assign(item, draft);
        pending.set(index, draft);
        localDrafts.set(index, draft);
      }
    } catch { /* browser storage unavailable */ }
  }
  if (isOwner) persistDrafts();
  let saving = Promise.resolve(true);
  const saveNotice = h('span.solve-save', { role: 'status' });
  topBar.append(saveNotice);
  const flush = (onExit = false) => {
    saving = saving.then(async () => {
      if (!pending.size) return true;
      saveNotice.textContent = 'Сохраняется…';
      const jobs = [...pending.entries()];
      pending.clear();
      for (const [i, payload] of jobs) {
        try {
          await api(`/attempts/${A._id}/items/${i}`, { method: 'PUT', body: payload, silent: true, keepalive: onExit && new TextEncoder().encode(JSON.stringify(payload)).length < 60000 });
          if (localDrafts.get(i) === payload) localDrafts.delete(i);
        } catch (error) {
          if (error.status !== 400 && !pending.has(i)) pending.set(i, payload);
          else if (error.status === 400 && localDrafts.get(i) === payload) localDrafts.delete(i);
        }
      }
      persistDrafts();
      saveNotice.textContent = pending.size ? 'Сохранено в браузере · ждём соединения' : 'Сохранено';
      return !pending.size;
    });
    return saving;
  };
  const save = debounce(flush, 550);
  const onUnload = () => {
    if (!isOwner || !active()) return;
    tick(); queueTime(); flush(true);
  };
  const onOnline = () => flush();
  const beforeUnload = (event) => {
    if (!active() || !localDrafts.size) return;
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', beforeUnload);
  if (pending.size) flush();
  window.addEventListener('pagehide', onUnload);
  window.addEventListener('online', onOnline);

  // ---------- таймер ----------
  let timerEl = null, itemTimer = null, pauseButton = null;
  const limit = A.settings?.timeLimit || 0;
  const clockKey = 'ruege:clock:' + A._id;
  let clock = {};
  try { clock = JSON.parse(localStorage.getItem(clockKey)) || {}; } catch { /* browser storage unavailable */ }
  let paused = !isExam && clock.paused === true;
  let showClock = clock.hidden !== true;
  let totalSeconds = Number(clock.total) || 0;
  let itemSeconds = Math.max(A.items[cur]?.secondsSpent || 0, Number(clock.items?.[cur]) || 0);
  const itemsClock = clock.items || {};
  const warned = new Set(clock.warned || []);
  let lastTick = performance.now();
  panel.inert = paused && isOwner && active();

  function saveClock() {
    itemsClock[cur] = Math.floor(itemSeconds);
    try { localStorage.setItem(clockKey, JSON.stringify({
      paused, hidden: !showClock, total: totalSeconds, items: itemsClock, warned: [...warned],
    })); } catch { /* browser storage unavailable */ }
  }
  function queueTime() {
    if (!isOwner || !active()) return;
    const item = A.items[cur];
    const secondsSpent = Math.floor(itemSeconds);
    if (!item || (item.checked && !isExam) || secondsSpent <= (item.secondsSpent || 0)) return;
    item.secondsSpent = secondsSpent;
    const draft = { ...(pending.get(cur) || { answer: item.answer || '', state: item.state }), secondsSpent };
    pending.set(cur, draft);
    localDrafts.set(cur, draft);
    persistDrafts();
  }
  function tick() {
    const now = performance.now();
    const delta = (now - lastTick) / 1000;
    lastTick = now;
    if (isOwner && active() && !paused && !document.hidden) {
      totalSeconds += delta;
      itemSeconds += delta;
    }
    const left = limit ? (isExam ? countdown(A.startedAt, limit, Date.now()) : Math.max(0, limit * 60000 - totalSeconds * 1000)) : null;
    if (timerEl) {
      timerEl.hidden = !showClock;
      timerEl.textContent = formatDuration(left == null ? totalSeconds : Math.ceil(left / 1000));
      timerEl.classList.toggle('low', left != null && left <= 60000);
    }
    if (itemTimer) {
      itemTimer.hidden = !showClock;
      itemTimer.textContent = formatDuration(itemSeconds);
      itemTimer.classList.toggle('low', itemSeconds >= 180);
      itemTimer.title = itemSeconds >= 180 ? 'На задание ушло больше трёх минут' : '';
    }
    if (isOwner && active() && left != null && !paused) {
      const threshold = left <= 60000 ? 1 : left <= 300000 && limit > 5 ? 5 : null;
      if (threshold && left > 0 && !warned.has(threshold)) {
        warned.add(threshold);
        toast(threshold === 1 ? 'По таймеру осталась одна минута' : 'По таймеру осталось пять минут', 'warn');
      }
      if (left === 0 && !warned.has(0)) {
        warned.add(0);
        toast(isExam ? 'Время вышло. Сохраняем ответы.' : 'Запланированное время вышло. Можно продолжить.', 'warn');
        if (isExam) finish(true).catch(() => toast('Завершите вариант после восстановления связи.', 'warn'));
      }
    }
    if (isOwner && active()) saveClock();
  }
  const timerId = setInterval(tick, 1000);
  function togglePause() {
    tick();
    paused = !paused;
    panel.inert = paused;
    if (pauseButton) pauseButton.textContent = paused ? 'Продолжить' : 'Пауза';
    saveClock();
    queueTime();
    flush();
  }
  onCleanup(() => {
    queueTime(); saveClock(); clearInterval(timerId); view?.destroy();
    window.removeEventListener('pagehide', onUnload); window.removeEventListener('online', onOnline);
    window.removeEventListener('beforeunload', beforeUnload); document.removeEventListener('keydown', navKeys);
    window.removeEventListener('keydown', onAltDown); window.removeEventListener('keyup', onAltUp); window.removeEventListener('blur', onWinBlur);
    window.removeEventListener('ruege:layout-reset', onLayoutReset);
    if (stageOn) document.documentElement.classList.remove('solve-stage-on');
    flush();
  });

  // ---------- навигация ----------
  function renderNums() {
    clear(numsNav);
    A.items.forEach((it, i) => {
      const answered = !!(it.answer || it.state?.essay);
      const v = reviewMode(it) ? verdictOf(it) : '';
      numsNav.append(h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(i === cur),
        class: 'nbtn' + (i === cur ? ' current' : '') + (answered ? ' answered' : '') + (v ? ' ' + v : '') + (flagged.has(i) ? ' flagged' : ''),
        title: `Задание ${it.n}` + (answered ? ', есть ответ' : ''), onclick: () => go(i),
      }, isExam && A.items.length >= 20 ? it.n : i + 1));
    });
    requestAnimationFrame(() => numsNav.querySelector('.current')?.scrollIntoView({ block: 'nearest', inline: 'center' }));
  }
  function go(i) {
    if (paused || i < 0 || i >= A.items.length) return;
    tick(); queueTime(); save.flush();
    slideDir = i > cur ? 1 : i < cur ? -1 : 0;
    cur = i;
    itemSeconds = Math.max(A.items[cur].secondsSpent || 0, Number(itemsClock[cur]) || 0);
    if (from === '/trainer') {
      try { localStorage.setItem('ruege:trainer:position:' + A._id, String(cur)); } catch { /* browser storage unavailable */ }
    }
    history.replaceState({}, '', `/solve/${A._id}?` + new URLSearchParams({ i, ...(from ? { from } : {}) }));
    renderNums(); renderCard(); renderSide();
    if (!reducedMotion() && slideDir) {
      const cardEl = body.querySelector('.solve-task-card');
      cardEl?.animate(
        [{ opacity: 0, transform: `translateX(${slideDir * 28}px) scale(.985)` }, { opacity: 1, transform: 'none' }],
        { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    slideDir = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const navKeys = (e) => {
    if (paused || document.querySelector('.modal-wrap')) return;
    if (e.key === 'Escape' && forksPending.has(cur) && !forksDone.has(cur)) {
      forksDone.add(cur); forksPending.delete(cur);
      renderCard(); return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const button = body.querySelector('[data-check]');
      if (button && !button.disabled) { e.preventDefault(); button.click(); }
      return;
    }
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  };
  document.addEventListener('keydown', navKeys);

  // ---------- правила и подсказки ----------
  async function openRule(key, word) {
    const it = A.items[cur];
    if (active() && isOwner) {
      if (A.settings?.allowRules === false) { toast('Учитель отключил правила в этой работе'); return; }
      if (A.assignment) {
        const ok = await confirmDialog(`Открыть правило «${ruleInfo(key)?.title || key}»? Учитель увидит в отчёте, что вы смотрели правило к заданию ${it.n}.`, { ok: 'Открыть правило' });
        if (!ok) return;
      }
      try { const r = await api(`/attempts/${A._id}/items/${cur}/rule`, { method: 'POST', body: { rule: key, word } }); it.rules = r.rules; } catch { return; }
    }
    showRule(key);
  }
  async function openHint(index) {
    const it = A.items[cur];
    if (A.settings?.allowHints === false) { toast('Учитель отключил подсказки в этой работе'); return; }
    if (A.assignment && !it.hints?.includes(index)) {
      const ok = await confirmDialog('Учитель увидит, что вы открыли подсказку к этому заданию. Открыть?', { ok: 'Открыть подсказку' });
      if (!ok) return;
    }
    const r = await api(`/attempts/${A._id}/items/${cur}/hint`, { method: 'POST', body: { index } });
    it.hints = r.opened;
    hintCache[`${cur}:${index}`] = r.hint;
    renderCard(false);
  }
  const hintCache = {};

  // ---------- карточка ----------
  function renderCard() {
    const it = A.items[cur];
    const t = it.task;
    const meta = taskMeta(it.n, A.subject) || {};
    view?.destroy(); view = null;
    clear(body);
    bcLast.textContent = `Задание ${it.n}`;
    if (t.missing) { body.append(h('div.empty', h('h3', 'Задание удалено автором'), h('p.muted', 'Перейдите к следующему.'))); return; }
    const review = reviewMode(it);
    topNum.textContent = String(it.n).padStart(2, '0');
    topTitle.textContent = `Задание ${it.n}`;
    topSub.textContent = meta.title || `Номер в КИМ: ${it.n}`;
    clear(topMeta);
    topMeta.append(
      h('span', DIFF[t.difficulty] || ''),
      h('span', `${meta.max ?? 1} ${meta.max === 1 ? 'балл' : (meta.max >= 2 && meta.max <= 4) ? 'балла' : 'баллов'}`),
      isOwner && active() && isExam ? h('button', { type: 'button', class: 'ege-help-button', title: flagged.has(cur) ? 'Снять отметку' : 'Отметить, чтобы вернуться позже', 'aria-label': 'Отметить задание', onclick: () => { flagged.has(cur) ? flagged.delete(cur) : flagged.add(cur); try { localStorage.setItem(flagKey, JSON.stringify([...flagged])); } catch { /* browser storage unavailable */ } renderNums(); renderCard(false); } }, icon('flag', 14)) : null,
      t.rules?.length && ruleInfo(t.rules[0]) ? h('button', { type: 'button', class: 'ege-help-button', title: 'Правило к заданию', 'aria-label': 'Открыть правило', onclick: () => openRule(t.rules[0]) }, icon('book', 14)) : null,
    );
    const canBookmark = isOwner && t.visibility === 'public' && !t.archived;
    const booking = (label = false) => {
      const current = saved.has(t._id);
      const button = h('button', { type: 'button', class: label ? 'btn btn-ghost btn-sm' : 'ege-help-button',
        title: current ? 'Убрать из отложенных' : 'Отложить задание',
        'aria-label': current ? 'Убрать из отложенных' : 'Отложить задание', 'aria-pressed': String(current),
        'data-bookmark': '', onclick: () => btnLoading(button, async () => {
          const result = await api('/tasks/' + t._id + '/saved', { method: 'PUT', body: { saved: !saved.has(t._id) } });
          if (result.saved) saved.add(t._id); else saved.delete(t._id);
          const title = result.saved ? 'Убрать из отложенных' : 'Отложить задание';
          for (const control of root.querySelectorAll('[data-bookmark]')) {
            if (A.items[cur].task._id !== t._id) break;
            control.title = title;
            control.setAttribute('aria-label', title);
            control.setAttribute('aria-pressed', String(result.saved));
            const text = control.querySelector('.solve-bookmark-text');
            if (text) text.textContent = result.saved ? 'Отложено' : 'Повторить позже';
          }
        }),
      }, icon('bookmark', 16), label ? h('span.solve-bookmark-text', current ? 'Отложено' : 'Повторить позже') : null);
      return button;
    };
    if (canBookmark) topMeta.append(booking());
    view = createTaskView({
      task: t, state: it.state, answer: it.answer, readonly: !isOwner || !active() || (it.checked && !isExam),
      reveal: review && t.revealed, result: verdictOf(it),
      onChange: (state, answer) => {
        it.state = state; it.answer = answer;
        if (isOwner && active()) {
          const draft = { answer, state: structuredClone(state), secondsSpent: Math.floor(itemSeconds) };
          pending.set(cur, draft);
          localDrafts.set(cur, draft);
          persistDrafts();
          saveNotice.textContent = 'Сохраняется…';
          save();
        }
        const btn = numsNav.children[cur]; if (btn) btn.classList.toggle('answered', !!answer);
        renderProgress();
      },
      openRule, onReport: (word) => reportDialog({ task: t._id, word }),
    });
    const card = h('details.solve-task-card', { open: true },
      h('summary', 'Свернуть или развернуть задание'),
      ...(t.sourceId ? [h('div.muted.small.mb', 'Код задания ', h('code', t.sourceId))] : []),
      ...(t.instruction ? [h('div.task-instr', { html: md(t.instruction) })] : []),
      view.el,
    );
    body.append(card);
    const toolsEl = view.el.querySelector?.('.task-tools') || body.querySelector('.task-tools');
    if (toolsEl) makeDockable(toolsEl, layoutStore, 'tools');
    makeDockable(strip, layoutStore, 'strip');
    makeDockable(side, layoutStore, 'aside');

    // подсказки
    const hintsCount = t.hintsCount || 0;
    if (hintsCount && (active() || it.hints?.length)) {
      const box = h('div.mt');
      for (let k = 0; k < hintsCount; k++) {
        const opened = it.hints?.includes(k);
        const text = hintCache[`${cur}:${k}`] || (t.hints && t.hints[k]);
        if (opened && text) box.append(h('div.hint-box', h('b', `Подсказка ${k + 1}. `), text));
        else if (opened && !text && isOwner) api(`/attempts/${A._id}/items/${cur}/hint`, { method: 'POST', body: { index: k }, silent: true }).then((r) => { hintCache[`${cur}:${k}`] = r.hint; renderCard(false); }).catch(() => {});
        else if (!opened && active() && isOwner && A.settings?.allowHints !== false) {
          box.append(h('button.link-btn', { type: 'button', onclick: () => openHint(k) }, icon('bulb', 15), `Подсказка ${k + 1} из ${hintsCount}` + (A.assignment ? ' · учитель увидит' : '')));
          break;
        }
      }
      body.append(box);
    }

    // результат
    if (review && it.score != null) {
      const v = verdictOf(it);
      body.append(h('div', { class: 'result-line ' + v }, icon(v === 'ok' ? 'check' : v === 'part' ? 'alert' : 'x', 18), `Получено баллов: ${it.score} из ${it.max}`, !it.answer && t.answerType !== 'essay' ? h('span.muted', ' · ответа нет') : null));
    }
    if (t.answerType === 'essay' && review) body.append(essayGrading(it));

    // развилка после проверки: вместо прокрутки к разбору — экран выбора ветки
    const showFork = forksPending.has(cur) && !forksDone.has(cur) && review && t.revealed && isOwner && !it.pending && it.checked && t.answerType !== 'essay';
    if (showFork) {
      forkFor = cur;
      const dismiss = () => { forksDone.add(cur); forksPending.delete(cur); forkFor = -1; renderCard(); };
      const branch = (acc, ic, title, text, onclick, external) => h('button.fork-card.acc-' + acc,
        { type: 'button', onclick },
        h('span.ico', icon(ic, 18)), h('b', title), h('span', text),
        external ? h('span.fork-hint', 'Откроется в новой вкладке') : null);
      const similarBtn = !it.correct ? branch(2, 'repeat', 'Похожее задание', 'Сразу решать задание на ту же тему', () => {
        forksDone.add(cur); forkFor = -1;
        startStudy({ similar: t._id, exclude: A.items.map((x) => x.task._id) }, back);
      }) : null;
      body.append(h('div.fork-screen',
        h('div.fork-title', 'Ответ проверен — куда дальше?'),
        h('div.fork-grid',
          branch(0, 'book', 'Разбор', 'Пошаговое объяснение с верным ответом', dismiss),
          t.rules?.length ? branch(1, 'branch', 'Правило', ruleInfo(t.rules[0])?.title || 'Открыть правило', () => { forksDone.add(cur); forkFor = -1; openRule(t.rules[0]); }) : null,
          similarBtn,
          branch(3, 'chevronR', cur < A.items.length - 1 ? 'Следующее' : 'Завершить', cur < A.items.length - 1 ? `Задание ${A.items[cur + 1].n}` : 'Итоги и статистика', () => {
            forksDone.add(cur); forkFor = -1;
            if (cur < A.items.length - 1) go(cur + 1); else finish();
          })),
        h('div.fork-hint', 'Esc — вернуться к заданию')));
    } else if (review && t.revealed) {
      const det = h('details.collapse', { open: !isExam || A.items.length < 6 },
        h('summary', 'Разбор ответа', icon('chevronD', 18)),
        t.answerType !== 'essay' && t.answer ? h('dl.solve-answer-summary',
          h('dt', 'Ваш ответ'), h('dd', it.answer || 'Пропущено'),
          h('dt', 'Правильный ответ'), h('dd', t.answer.split('|').join(' / '))) : null,
        buildExplanation(t, view, { onReport: () => reportDialog({ task: t._id }) }));
      body.append(det);
    } else if (review && !t.revealed && A.status === 'finished') {
      body.append(h('div.notice.mt', icon('lock', 16), 'Учитель откроет ответы и разбор позже.'));
    }

    if (review && t.revealed && isOwner && !it.pending && !it.correct && t.answerType !== 'essay' && canBookmark) {
      body.append(h('div.solve-retry.row',
        h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, () =>
          startStudy({ similar: t._id, exclude: A.items.map((item) => item.task._id) }, back)) }, icon('repeat', 16), 'Решить похожее'),
        booking(true)));
    }

    if (isOwner && active() && !review) {
      body.append(h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: (event) =>
        btnLoading(event.currentTarget, async () => {
          if (await flush()) toast('Черновик сохранён', 'ok');
        }) }, 'Сохранить черновик'));
    }

    // футер
    const foot = h('div.task-foot',
      h('div.row', h('button.btn.btn-ghost', { type: 'button', disabled: cur === 0, onclick: () => go(cur - 1) }, icon('chevronL', 16), 'Назад'),
        h('button.link-btn.small', { type: 'button', onclick: () => reportDialog({ task: t._id }) }, icon('flag', 13), 'Ошибка в задании')),
      h('div.row',
        isOwner && active() && !isExam && !it.checked && t.answerType !== 'essay' ? h('button.btn.btn-primary', { type: 'button', 'data-check': '', title: 'Проверить · Ctrl+Enter', onclick: (e) => btnLoading(e.currentTarget, () => check()) }, icon('check', 16), 'Проверить') : null,
        isOwner && active() && !isExam && !it.checked && t.answerType === 'essay' ? h('button.btn.btn-primary', { type: 'button', 'data-check': '', title: 'Проверить · Ctrl+Enter', onclick: (e) => btnLoading(e.currentTarget, () => check()) }, 'Сохранить и оценить') : null,
        cur < A.items.length - 1 ? h('button', { type: 'button', class: 'btn ' + (isExam || it.checked ? 'btn-primary' : 'btn-ghost'), onclick: () => go(cur + 1) }, !isExam && active() && !it.checked && !it.answer ? 'Пропустить' : 'Далее', icon('chevronR', 16)) :
          (isOwner && active() ? h('button.btn.btn-ok', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, () => finish()) }, 'Завершить') : null),
      ),
    );
    body.append(foot);
    makeDockable(foot, layoutStore, 'foot');
  }

  // burst частиц + конфетти при рекорде стрика
  function burst(el) {
    if (reducedMotion() || focusModeOn() || !el) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('i');
      p.className = 'particle';
      const ang = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
      p.style.left = (r.left + r.width / 2) + 'px';
      p.style.top = (r.top + r.height / 2) + 'px';
      p.style.background = ACC_COLORS[i % ACC_COLORS.length];
      document.body.append(p);
      p.animate(
        [{ transform: 'translate(0,0) scale(1)', opacity: 1 },
         { transform: `translate(${Math.cos(ang) * d}px, ${Math.sin(ang) * d - 34}px) scale(.15)`, opacity: 0 }],
        { duration: 550 + Math.random() * 350, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => p.remove();
    }
  }
  function confetti() {
    if (reducedMotion() || focusModeOn()) return;
    for (let i = 0; i < 26; i++) {
      const b = document.createElement('i');
      b.className = 'confetti-bit';
      const left = Math.random() < .5;
      b.style.left = (left ? -12 : innerWidth + 12) + 'px';
      b.style.top = (innerHeight * .15 + Math.random() * innerHeight * .4) + 'px';
      b.style.background = ACC_COLORS[i % ACC_COLORS.length];
      document.body.append(b);
      const dx = (left ? 1 : -1) * (140 + Math.random() * 280), dy = 90 + Math.random() * 170;
      b.animate(
        [{ transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
         { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 540 - 270}deg)`, opacity: 0 }],
        { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => b.remove();
    }
  }
  function updateStreak(streak) {
    if (!streakEl || !streak) return;
    streakEl.lastChild.textContent = streak.current || 0;
    if ((streak.current || 0) > 0) streakEl.style.display = '';
    streakEl.classList.remove('pop'); void streakEl.offsetWidth; streakEl.classList.add('pop');
    if ((streak.current || 0) > lastBest && (streak.current || 0) > prevBest) {
      lastBest = streak.current;
      confetti();
      toast(`Новый рекорд серии: ${streak.current}!`, 'ok');
    } else if ((streak.current || 0) > lastBest) lastBest = streak.current;
  }

  function essayGrading(it) {
    const crit = subj?.essayCriteria || [];
    const canGrade = role === 'teacher' || (isOwner && !A.assignment);
    const scores = { ...(it.essay || {}) };
    const total = h('b');
    const upd = () => { total.textContent = Object.values(scores).reduce((s, x) => s + (Number(x) || 0), 0) + ' из 22'; };
    upd();
    const table = h('table.table.crit-table', h('thead', h('tr', h('th', 'Критерий'), h('th', 'Баллы'))), h('tbody', crit.map(([k, name, max]) => h('tr',
      h('td', h('b', k + ' '), h('span.muted', name)),
      h('td', canGrade ? h('div.seg', Array.from({ length: max + 1 }, (_, v) => h('button', { type: 'button', class: Number(scores[k] || 0) === v ? 'on' : '', onclick: (e) => { scores[k] = v; e.target.parentElement.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === v)); upd(); } }, v))) : `${scores[k] ?? '—'} / ${max}`),
    ))));
    return h('div.mt-lg',
      h('h3', role === 'teacher' ? 'Оценка сочинения' : 'Самопроверка по критериям'),
      !canGrade && !it.essay ? h('p.muted', 'Сочинение проверит учитель.') : null,
      h('div.table-wrap', table),
      h('div.row-between.mt', h('span', 'Итого: ', total), canGrade ? h('button.btn.btn-primary', {
        type: 'button', onclick: (e) => btnLoading(e.currentTarget, async () => {
          const r = await api(`/attempts/${A._id}/items/${A.items.indexOf(it)}/essay`, { method: 'PUT', body: { scores } });
          it.essay = r.item.essay; it.score = r.item.score; it.checked = true; A.primary = r.primary; A.secondary = r.secondary;
          toast('Оценка сохранена', 'ok'); renderNums(); renderCard(); renderSide();
        }),
      }, 'Сохранить оценку') : null),
    );
  }

  async function check() {
    const index = cur;
    const it = A.items[index];
    tick();
    const payload = { answer: view.getAnswer(), state: structuredClone(view.getState()), secondsSpent: Math.floor(itemSeconds) };
    await saving;
    const r = await api(`/attempts/${A._id}/items/${index}/check`, { method: 'POST', body: payload });
    pending.delete(index);
    localDrafts.delete(index);
    persistDrafts();
    saveNotice.textContent = pending.size ? 'Сохраняется…' : 'Сохранено';
    Object.assign(it, { checked: true, correct: r.item.correct, pending: r.item.pending, score: r.item.score, max: r.item.max, task: r.item.task, answer: r.item.answer, state: r.item.state });
    A.primary = r.primary; A.maxPrimary = r.maxPrimary; A.status = r.status;
    if (r.streak && store.user) setUser({ ...store.user, streak: r.streak });
    if (it.task.answerType === 'essay') { renderNums(); renderCard(); renderSide(); return; }
    if (it.pending) { toast('Ответ сохранён. К этому заданию эталон ещё проверяется — оно не влияет на балл.', 'warn'); renderNums(); renderCard(); renderSide(); return; }
    if (it.correct) {
      burst(document.querySelector('[data-check]'));
      forksPending.add(index);
      updateStreak(r.streak);
    }
    toast(it.correct ? 'Верно' : it.score > 0 ? 'Частично верно' : 'Неверно — посмотрите разбор', it.correct ? 'ok' : 'error');
    renderNums(); renderCard(); renderSide();
  }

  async function finish(force = false) {
    queueTime();
    if (!(await flush())) { toast('Ответы не сохранены. Проверьте соединение и попробуйте снова.', 'warn'); return; }
    if (!force) {
      const empty = A.items.filter((x) => !x.answer && !x.state?.essay).length;
      const ok = await confirmDialog(empty ? `Без ответа ${pluralN(empty, 'задание', 'задания', 'заданий')}. Завершить работу? Изменить ответы будет нельзя.` : 'Завершить работу и посмотреть результат?', { ok: 'Завершить' });
      if (!ok) return;
    }
    const r = await api(`/attempts/${A._id}/finish`, { method: 'POST' });
    A = r.attempt;
    pending.clear();
    localDrafts.clear();
    persistDrafts();
    clearInterval(timerId);
    toast('Работа завершена', 'ok');
    renderNums(); renderCard(); renderSide();
    subEl.textContent = kindLabel();
  }

  // ---------- правая панель ----------
  let progressEl = null, ruleOpen = true;
  function renderProgress() {
    const n = A.items.filter((x) => x.answer || x.state?.essay).length;
    if (progressEl) progressEl.textContent = `${n} из ${A.items.length}`;
    if (ringNum) ringNum.textContent = `${n}/${A.items.length}`;
    if (ringFg) ringFg.style.strokeDashoffset = String(119.4 * (1 - (A.items.length ? n / A.items.length : 0)));
    if (streakEl) {
      const st = store.user?.streak?.current || 0;
      streakEl.lastChild.textContent = st;
      streakEl.style.display = st > 0 ? '' : 'none';
    }
  }
  function onLayoutReset() {
    Object.keys(layoutStore).forEach((k) => delete layoutStore[k]);
    try { localStorage.removeItem(LAYOUT_KEY); } catch { /* storage unavailable */ }
    resetDocked(root);
    makeDockable(strip, layoutStore, 'strip');
    makeDockable(side, layoutStore, 'aside');
    const toolsEl = body.querySelector('.task-tools');
    if (toolsEl) makeDockable(toolsEl, layoutStore, 'tools');
    const footEl = body.querySelector('.task-foot');
    if (footEl) makeDockable(footEl, layoutStore, 'foot');
    toast('Раскладка панелей сброшена', 'ok');
  }
  window.addEventListener('ruege:layout-reset', onLayoutReset);
  function renderSide() {
    clear(side);
    const it = A.items[cur] || {};
    const t = it.task || {};
    const meta = taskMeta(it.n, A.subject) || {};
    const finished = A.status === 'finished';
    const review = reviewMode(it);
    const answered = A.items.filter((x) => x.answer || x.state?.essay).length;
    const canPeek = !(active() && isOwner);
    const rkey = t.rules?.[0];
    const rule = rkey && ruleInfo(rkey);

    // правило к заданию
    if (rule && (canPeek || A.settings?.allowRules !== false)) {
      const ruleBody = h('div.ege-rule-body',
        h('span.ege-rule-topic', (meta.title || '').toUpperCase() || 'ПРАВИЛО'),
        h('h2', rule.title),
        canPeek ? h('p', rule.text) : h('p', A.assignment ? 'Откройте правило — учитель увидит это в отчёте.' : 'Откройте правило, чтобы прочитать разбор.'),
        h('a.ege-rule-link', { href: `/theory/${rule.theory}#${rule.anchor}`, target: '_blank', rel: 'noopener' }, 'Открыть теорию ', icon('chevronR', 14)),
        !canPeek ? h('a.ege-rule-link', { href: '#', onclick: (e) => { e.preventDefault(); openRule(rkey); } }, 'Читать правило ', icon('chevronR', 14)) : null,
      );
      const ruleCard = h('section.ege-rule-card' + (ruleOpen ? ' is-open' : ''),
        h('button.ege-rule-heading', { type: 'button', 'aria-expanded': String(ruleOpen), onclick: () => {
          ruleOpen = !ruleOpen;
          ruleCard.classList.toggle('is-open', ruleOpen);
          if (ruleOpen) ruleCard.append(ruleBody); else ruleBody.remove();
        } },
          h('span.ege-rule-icon', icon('book', 16)),
          h('span', null, h('small', 'ТЕОРИЯ'), h('b', rule.title)),
          h('span.ege-rule-chevron', icon('chevronR', 16))),
        ruleOpen ? ruleBody : null,
      );
      side.append(ruleCard);
    }

    // прогресс
    const prog = h('section.ege-progress-card');
    const kindShort = { exam: 'ПРОБНЫЙ ВАРИАНТ', training: 'ТРЕНИРОВКА', mistakes: 'РАБОТА НАД ОШИБКАМИ' }[A.kind] || 'ЗАДАНИЯ';
    prog.append(h('div.ege-aside-overline', h('span', kindShort), h('span', A.fullExam ? 'ЕГЭ' : '2026')));
    const scored = finished || (!isExam && A.items.some((x) => x.checked));
    if (scored) {
      const counted = A.items.filter((x) => !x.pending);
      const pr = counted.reduce((s, x) => s + (x.score || 0), 0);
      const mx = counted.reduce((s, x) => s + (x.max || 0), 0);
      prog.append(h('div.ege-progress-title', h('strong', A.fullExam ? A.secondary : pr), h('span', A.fullExam ? 'тестовых баллов' : `из ${mx} первичных`)));
      prog.append(h('div.ege-progress-track', h('i', { style: { width: `${mx ? Math.min(100, (pr / mx) * 100) : 0}%` } })));
      if (A.fullExam && subj) {
        const thr = subj.thresholds;
        prog.append(h('p.small.muted.mt', A.secondary >= thr.vuz ? `Выше порога для поступления в вуз (${thr.vuz})` : A.secondary >= thr.attestat ? `Выше порога для аттестата (${thr.attestat}), до вузовского порога ${thr.vuz}` : `Ниже порога для аттестата (${thr.attestat})`));
      }
    } else {
      prog.append(h('div.ege-progress-title', h('strong', answered), h('span', `из ${A.items.length} заданий`)));
      prog.append(h('div.ege-progress-track', h('i', { style: { width: `${A.items.length ? (answered / A.items.length) * 100 : 0}%` } })));
    }
    progressEl = h('b');
    prog.append(
      h('div.ege-progress-bottom', h('span', 'Ответы'), progressEl),
      h('div.ege-progress-bottom', h('span', 'Текущая тема'), h('b', meta.title || '—')),
      it.n ? h('div.ege-progress-bottom', h('span', 'Задание'), h('b', `${cur + 1} из ${A.items.length}`)) : null,
    );
    renderProgress();
    if (active() && isOwner) {
      timerEl = h('b.timer');
      itemTimer = h('b.timer');
      const visibility = h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => {
        showClock = !showClock;
        visibility.textContent = showClock ? 'Скрыть таймер' : 'Показать таймер';
        tick();
      } }, showClock ? 'Скрыть таймер' : 'Показать таймер');
      pauseButton = !isExam ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: togglePause }, paused ? 'Продолжить' : 'Пауза') : null;
      prog.append(h('div.ege-progress-bottom', h('span', limit ? 'До конца' : 'На тренировку'), timerEl),
        h('div.ege-progress-bottom', h('span', 'На задание'), itemTimer), h('div.row.mt', visibility, pauseButton));
      tick();
    } else { timerEl = null; itemTimer = null; }
    if (isOwner && active()) prog.append(h('button.btn.btn-ok.btn-block.mt', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, () => finish()) }, isExam ? 'Завершить вариант' : 'Завершить тренировку'));
    if (finished) {
      const links = h('div.stack.mt');
      if (A.mode === 'diagnostic' && isOwner) links.append(h('a.btn.btn-primary.btn-block', { href: '/diagnostic' }, 'Результаты диагностики'));
      if (A.startedAt && A.finishedAt) {
        const minutes = Math.max(0, Math.round((new Date(A.finishedAt) - new Date(A.startedAt)) / 60000));
        prog.append(h('div.ege-progress-bottom', h('span', 'Затрачено'), h('b', minutes + ' мин')));
      }
      const wrong = A.items.flatMap((item, index) => !item.pending && item.score != null && item.score < item.max ? [index] : []);
      if (wrong.length) links.append(h('button.btn.btn-ghost.btn-block', { type: 'button', onclick: () => go(wrong[0]) }, `К разбору ошибок (${wrong.length})`));
      if (A.assignment) links.append(h('a.btn.btn-ghost.btn-block', { href: '/results/assignment/' + A.assignment }, icon('chart', 16), 'Таблица класса'));
      else if (A.variant) links.append(h('a.btn.btn-ghost.btn-block', { href: '/results/variant/' + A.variant }, icon('chart', 16), 'Таблица результатов'));
      if (isOwner && A.items.some((x) => !x.pending && x.score != null && x.score < x.max)) links.append(h('a.btn.btn-ghost.btn-block', { href: '/mistakes' }, icon('repeat', 16), 'Работа над ошибками'));
      if (isOwner && A.variant && !A.assignment) links.append(h('button.btn.btn-ghost.btn-block', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, async () => { const r = await api('/attempts', { method: 'POST', body: { variant: A.variant, restart: true, variantPractice: A.mode === 'exam-practice' } }); navigate('/solve/' + r.attempt._id); }) }, icon('repeat', 16), 'Решить ещё раз'));
      prog.append(links);
    }
    side.append(prog);
    if (finished && !wasFinished) requestAnimationFrame(() => curtainIn(prog));
    wasFinished = finished;

    // пояснение
    const coachText = review && it.score != null
      ? `Задание ${it.n}: ${it.correct ? 'верно' : it.score > 0 ? 'частично верно' : 'есть ошибки'} — ${it.score} из ${it.max} баллов.`
      : active() && isExam ? 'В пробном варианте ответы проверяются после завершения работы.'
        : `Тема: ${meta.title || '—'}.${DIFF[t.difficulty] ? ` Сложность: ${DIFF[t.difficulty]}.` : ''}`;
    side.append(h('section.ege-coach-note',
      h('div.ege-coach-title', icon('bulb', 15), h('span', 'Пояснение')),
      h('p', coachText),
      rule && !canPeek ? h('button', { type: 'button', onclick: () => openRule(rkey) }, 'Читать правило ', icon('chevronR', 14)) : null,
      review && t.revealed ? h('button', { type: 'button', onclick: () => { const d = body.querySelector('details.collapse'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } }, 'К разбору ', icon('chevronR', 14)) : null,
    ));

    if (role === 'teacher') side.append(eventsCard());
    else if (active() && isOwner) side.append(h('section.ege-progress-card.side-extra',
      h('div.side-title', 'Подсказки по разметке'),
      h('ul.small.muted', { style: { paddingLeft: '18px', margin: 0 } },
        h('li', 'Нажмите на пропуск или наберите букву'),
        h('li', 'Нажмите на слово — подпись над ним'),
        h('li', 'Правая кнопка — правило'),
        h('li', 'Выделите слова — оборот или маркер'),
        h('li', h('span.kbd', 'Ctrl+Z'), ' отменить, ', h('span.kbd', 'Alt+→'), ' далее')),
      A.assignment ? h('p.small.mt', { style: { color: 'var(--warn)' } }, 'Это работа от учителя: открытые подсказки и правила будут видны в отчёте.') : null,
    ));
  }
  function eventsCard() {
    const ev = A.events || [];
    return h('section.ege-progress-card',
      h('div.side-title', 'Подсказки и правила'),
      ev.length ? h('div.list', ev.slice(-30).reverse().map((e) => h('div.list-item.small',
        h('span', e.type === 'hint' ? icon('bulb', 14) : icon('book', 14), ` Задание ${e.n}: `, e.type === 'hint' ? `подсказка ${(e.data?.index ?? 0) + 1}` : (ruleInfo(e.data?.rule)?.title || e.data?.rule) + (e.data?.word ? ` («${e.data.word}»)` : '')),
        h('span.muted', fmtDateTime(e.at))))) : h('p.muted.small', 'Ученик не открывал подсказки и правила.'),
    );
  }

  renderNums(); renderCard(); renderSide();
  return root;
}
