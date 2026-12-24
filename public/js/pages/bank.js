import { h, icon, api, navigate, taskMeta, subject, subjectKey, currentSubjectSlug, store, select, pageHead, btnLoading, empty, debounce, pluralN, promptDialog, copyText, md, onCleanup } from '../core.js';
import { previewBody } from '/shared/dsl.js';
import { showRule, createTaskView } from '../engine/task.js';
import { buildExplanation } from '../engine/explain.js';
import { cardStage } from '../engine/cardstage.js';

const statuses = [
  ['', 'Все'], ['new', 'Не решал'], ['wrong', 'Ошибался'], ['right', 'Решал верно'], ['saved', 'Отложил'],
];
const storageKey = 'ruege:study-filters';
const keys = ['topic', 'n', 'type', 'difficulty', 'format', 'material', 'rule', 'status', 'q', 'sort', 'task'];
const formats = {
  short: 'Короткий ответ', essay: 'Сочинение', single: 'Один вариант',
  multiple: 'Несколько вариантов', matching: 'Соответствие',
};
const labels = {
  difficulty: { 1: 'Базовая', 2: 'Повышенная', 3: 'Высокая' }, format: formats, material: { text: 'С исходным текстом', key: 'С готовым ответом' },
  status: Object.fromEntries(statuses.filter(([key]) => key)),
};
const selected = (value) => String(value || '').split(',').filter(Boolean);

function cardTitle(task) {
  if (task.n === 1 && (!task.subject || task.subject === 'russian')) {
    const categories = [
      [/противительн[а-яё]+ союз/i, 'Противительный союз в тексте'],
      [/разделительн[а-яё]+ союз/i, 'Разделительный союз в тексте'],
      [/указательн[а-яё]+ местоимени/i, 'Указательное местоимение'],
      [/определительн[а-яё]+ местоимени/i, 'Определительное местоимение'],
      [/вводн[а-яё]+ слов/i, 'Вводное слово в предложении'],
      [/подчинительн[а-яё]+ союз/i, 'Подчинительный союз в тексте'],
    ];
    const hit = categories.find(([pattern]) => pattern.test(task.instruction || ''));
    if (hit) return hit[1];
  }
  return taskMeta(task.n, task.subject || currentSubjectSlug())?.short || 'Задание ' + task.n;
}
const url = (values) => {
  const part = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  return '/bank' + (part.size ? '?' + part : '');
};

// Разбор задания с эталонными ответами в пропусках/слотах — как на странице решения.
// Делаем в два прохода: сначала парсим, заполняем state верными ответами, потом строим вид.
function revealSolution(task) {
  const probe = createTaskView({ task, readonly: true, onChange() {} });
  const { P } = probe.parsed();
  const state = probe.getState();
  for (const g of Object.values(P.gaps || {})) if (g.correct != null) state.gaps[g.id] = g.correct;
  for (const sl of Object.values(P.slots || {})) if (sl.correct != null) state.slots[sl.id] = sl.correct;
  probe.destroy();
  const view = createTaskView({ task, state, readonly: true, reveal: true, onChange() {} });
  const out = buildExplanation(task, view);
  view.destroy();
  return out;
}

function presets() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(value) ? value.filter((p) => p?.name && p?.values) : [];
  } catch { return []; }
}

export function startStudy(body, from = location.pathname + location.search) {
  return api('/attempts', { method: 'POST', body }).then(({ attempt }) => {
    const path = /^\/(?:bank|train|trainer)(?:\?|$)/.test(from) ? '?from=' + encodeURIComponent(from) : '';
    navigate('/solve/' + attempt._id + path);
  });
}

export function quickStudy() {
  return h('section.card.workspace-quick',
    h('div', h('h2', 'Короткая тренировка'), h('p.muted', 'Открытые ошибки и похожие задания на выбранное время.')),
    h('div.row',
      ...[5, 15].map((minutes) => h('button.btn.btn-ghost', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, () => startStudy({ subject: currentSubjectSlug(), quick: minutes })) }, icon('clock', 16), minutes + ' минут')),
      h('a.btn.btn-ghost', { href: '/variants?kind=exam' }, 'Полный пробник')));
}

export async function page({ query }) {
  const state = Object.fromEntries(keys.map((key) => [key, String(query[key] || '')]));
  let hideSolved = true;
  try { const v = localStorage.getItem('ruege:bank-hide-solved'); if (v != null) hideSolved = v !== '0'; } catch { /* storage unavailable */ }
  if (query.hide === '0') hideSolved = false;
  else if (query.hide === '1') hideSolved = true;
  const setHideSolved = (v) => {
    hideSolved = v;
    try { localStorage.setItem('ruege:bank-hide-solved', v ? '1' : '0'); } catch { /* storage unavailable */ }
    updateURL();
    if (!selected(state.status).length) load();
  };
  // Предмет банка: из ?subject=, иначе текущий выбор пользователя.
  const activeSlugs = new Set((store.meta?.subjects || []).map((s) => s.slug));
  let curSubject = activeSlugs.has(String(query.subject || '')) ? String(query.subject) : currentSubjectSlug();
  const subj = () => subject(curSubject) || subject();
  const numbersFor = () => subj()?.tasks || [];
  const count = h('span.study-total', { role: 'status' });
  const list = h('div.study-list');
  const pager = h('div.row.study-pager');
  const savedBar = h('div.row.study-presets');
  const railGroups = h('div.study-groups');
  const active = h('div.row.study-active');
  const filterBadge = h('span.study-filter-badge');
  const extra = h('div.study-topic-filters');
  // сегмент-табы статуса (порт «карточного» кода): Все / Нерешённые / Ошибки / Отложенные
  const statusTabs = h('div.bank-ctabs.cx-tabs', { role: 'tablist', 'aria-label': 'Статус заданий' },
    [['', 'Все'], ['new', 'Нерешённые'], ['wrong', 'С ошибками'], ['saved', 'Отложенные']].map(([v, label]) =>
      h('button', { type: 'button', role: 'tab', 'data-st': v, onclick: () => { state.status = v; reload(); } }, label)));
  const reveals = new Map();
  const solutions = new Map();
  let inline = null;
  let disposed = false;
  function closeSolution() {
    if (!inline) return;
    inline.destroy?.();
    inline.panel.hidden = true;
    inline.panel.replaceChildren();
    inline.button.setAttribute('aria-expanded', 'false');
    inline.button.textContent = 'Решать';
    inline = null;
  }
  // В режиме «Карточки» ←/→ листают колоду (scroll-snap на .study-list.is-cards).
  const onDeckKey = (event) => {
    if (viewMode !== 'cards' || event.altKey || event.ctrlKey || event.metaKey) return;
    const t = event.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (!list.children.length) return;
    event.preventDefault();
    const width = (list.children[0].offsetWidth || 640) + 18;
    list.scrollBy({ left: (event.key === 'ArrowRight' ? 1 : -1) * width * 0.92, behavior: 'smooth' });
  };
  document.addEventListener('keydown', onDeckKey);
  onCleanup(() => { disposed = true; version++; closeSolution(); document.removeEventListener('keydown', onDeckKey); mounted.forEach((v) => v.destroy()); mounted.clear(); });

  async function toggleSolution(task, panel, button, status) {
    if (inline?.button === button) { closeSolution(); return; }
    closeSolution();
    const opened = { panel, button };
    inline = opened;
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.textContent = 'Свернуть решение';
    panel.replaceChildren(h('p.small.muted', { role: 'status' }, 'Открываем задание…'));
    if (!solutions.has(task._id)) {
      solutions.set(task._id, api('/attempts', { method: 'POST', body: { task: task._id }, silent: true })
        .then(({ attempt }) => ({ id: attempt._id, item: attempt.items[0] }))
        .catch((error) => { solutions.delete(task._id); throw error; }));
    }
    try {
      const [{ mountSolution }, session] = await Promise.all([import('./bank-solution.js'), solutions.get(task._id)]);
      if (session.checking) await session.checking;
      if (disposed || inline !== opened) return;
      opened.destroy = mountSolution(panel, session, (item) => {
        task.progress.tried = true;
        if (!item.pending) {
          if (item.correct) task.progress.right = true;
          else task.progress.wrong = true;
        }
        paintStatus(status, task, item.pending ? 'Ответ сохранён' : '');
        if (item.pending) return;
        if (report?.facets?.status) {
          const counts = report.facets.status;
          counts.right = Math.max(0, (counts.right || 0) + (item.correct ? 1 : 0));
          filters();
        }
        if (hideSolved && !selected(state.status).length && item.correct) {
          localHidden++;
          count.textContent = pluralN((report?.total || 0) - localHidden, 'задание', 'задания', 'заданий');
          const article = status.closest('article.study-item');
          if (article) {
            article.classList.add('collapsing', 'is-hiding');
            setTimeout(() => article.remove(), 280);
          }
          if (inline?.button === button) closeSolution();
        }
      });
    } catch (error) {
      if (inline !== opened) return;
      panel.replaceChildren(h('p', { role: 'alert' }, error.message),
        h('button.btn.btn-ghost', { type: 'button', onclick: () => { closeSolution(); toggleSolution(task, panel, button, status); } }, 'Повторить'));
    }
  }
  let page = Math.max(0, Math.trunc(Number(query.page) || 0)), version = 0, report, localHidden = 0;
  const VIEWS = ['comfortable', 'compact', 'cards'];
  let viewMode = VIEWS.includes(query.view) ? query.view : '';
  if (!viewMode) {
    try { viewMode = localStorage.getItem('ruege:bank-view') || 'cards'; } catch { viewMode = 'cards'; }
    if (!VIEWS.includes(viewMode)) viewMode = 'cards';
  }
  const mounted = new Set();
  const main = h('div.study-main');
  const quantity = select([[3, '3 задания'], [5, '5 заданий'], [10, '10 заданий'], [15, '15 заданий']], 5, { 'aria-label': 'Длина подборки' });
  const start = h('button.btn.btn-primary.btn-sm', {
    type: 'button', disabled: true, onclick: (event) => btnLoading(event.currentTarget, () =>
      startStudy({ subject: curSubject, training: { ...state, count: Number(quantity.value), bank: true } })),
  }, 'Решать подборку');
  const random = h('button.btn.btn-ghost.btn-sm', {
    type: 'button', disabled: true, title: 'Открыть одно случайное задание из результатов',
    onclick: (event) => btnLoading(event.currentTarget, async () => {
      if (!report?.items.length) return;
      page = Math.floor(Math.random() * Math.ceil(report.total / report.limit));
      updateURL();
      const requested = version + 1;
      await load();
      if (disposed || version !== requested) return;
      const buttons = list.querySelectorAll('button[data-bank-solve]');
      const button = buttons[Math.floor(Math.random() * buttons.length)];
      if (button) {
        button.scrollIntoView({ block: 'center' });
        button.click();
      }
    }),
  }, icon('repeat', 15), 'Случайное');
  const deferred = debounce(() => { if (input.isConnected) reload(); }, 230);
  const input = h('input.input', {
    type: 'search', value: state.q, placeholder: 'Тема, код или фрагмент условия', 'aria-label': 'Поиск в банке',
    oninput: (event) => { state.q = event.target.value.trim(); state.task = ''; deferred(); },
  });
  const reset = h('button.link-btn', { type: 'button', onclick: () => {
    keys.filter((key) => key !== 'sort').forEach((key) => { state[key] = ''; });
    input.value = '';
    reload();
  } }, 'Сбросить');
  const panel = h('details.study-filter-panel', { open: matchMedia('(min-width: 861px)').matches },
    h('summary', h('strong', 'Фильтры'), filterBadge, icon('chevronD', 15)),
    h('div.study-filter-body', h('div.row-between.study-filter-top', count, reset), railGroups, extra,
      h('label.study-hide-solved', { for: 'bank-hide-solved' },
        h('input', { id: 'bank-hide-solved', type: 'checkbox', checked: hideSolved, onchange: (e) => setHideSolved(e.target.checked) }),
        'Скрывать решённые'),
      h('button.btn.btn-primary.btn-sm.study-apply', { type: 'button', onclick: () => {
        panel.open = false;
        main.scrollIntoView({ block: 'start' });
      } }, 'К результатам')));
  const sections = [
    ['topic', 'Тема'], ['n', 'Номер задания'], ['difficulty', 'Сложность'], ['format', 'Тип ответа'],
    ['material', 'Что приложено'], ['status', 'Мой прогресс'],
  ];
  const sectionState = new Map();
  const valuesFor = (key) => key === 'n' ? numbersFor().map(({ n }) => [String(n), '№ ' + n])
    : key === 'topic' ? (report?.topics || []).map((topic) => [topic, topic]) : Object.entries(labels[key] || {});

  const subjectSelect = select((store.meta?.subjects || []).map((s) => [s.slug, s.title]), curSubject, {
    class: 'input study-subject', 'aria-label': 'Предмет банка',
    onchange: (event) => {
      curSubject = event.target.value;
      try { localStorage.setItem(subjectKey, curSubject); } catch { /* storage unavailable */ }
      bankEl.dataset.subject = curSubject;
      bankEl.className = 'study-bank subj-' + curSubject;
      const sub = head.querySelector('.page-sub');
      if (sub) sub.textContent = 'ЕГЭ · ' + (subject(curSubject)?.title || '');
      // Номера, типы, правила и темы у предметов разные — сбрасываем их.
      ['n', 'type', 'rule', 'topic', 'task'].forEach((key) => { state[key] = ''; });
      input.value = '';
      state.q = '';
      reload();
    },
  });
  const sort = select([['', 'По номеру'], ['easy', 'Сначала полегче'], ['hard', 'Сначала посложнее'],
    ['recent', 'Недавно добавленные'], ['fresh', 'Сначала нерешённые']], state.sort,
  { 'aria-label': 'Сортировка заданий', onchange: (event) => { state.sort = event.target.value; reload(); } });
  const viewButtons = h('div.study-view-controls', { 'aria-label': 'Вид списка' },
    ...[['comfortable', 'Просторно'], ['compact', 'Компактно'], ['cards', 'Колода']].map(([value, name]) =>
      h('button', { type: 'button', title: value === 'cards' ? 'Карточки колодой: листайте свайпом или стрелками ← →' : '', onclick: () => {
        viewMode = value;
        try { localStorage.setItem('ruege:bank-view', value); } catch { /* local storage unavailable */ }
        drawView();
        updateURL();
        if (report) renderItems(report.items).catch(() => {});
      } }, name)));
  function drawView() {
    list.classList.toggle('is-compact', viewMode === 'compact');
    list.classList.toggle('is-cards', viewMode === 'cards');
    [...viewButtons.children].forEach((button, i) => button.setAttribute('aria-pressed', String(VIEWS[i] === viewMode)));
  }

  function toggle(key, value) {
    const current = new Set(selected(state[key]));
    if (current.has(value)) current.delete(value); else current.add(value);
    state[key] = [...current].join(',');
    if (key === 'n') {
      state.rule = '';
      state.type = '';
    }
    reload();
  }

  function filters() {
    const container = panel.parentElement;
    const scrollTop = container?.scrollTop || 0;
    const previous = railGroups.contains(document.activeElement) ? document.activeElement.id : '';
    railGroups.replaceChildren(...sections.map(([key, title]) => {
      const current = new Set(selected(state[key]));
      const options = valuesFor(key);
      const data = report?.facets[key] || {};
      const content = h('div', { class: 'study-checks' + (key === 'n' ? ' study-number-checks' : '') },
        options.map(([value, label], index) => {
          const id = 'filter-' + key + '-' + index;
          return h('label.study-check', { for: id },
            h('input', { id, type: 'checkbox', checked: current.has(value), onchange: () => toggle(key, value) }),
            h('span', label), h('small', (data[value] || 0).toLocaleString('ru-RU')));
        }));
      return h('details.study-filter-group', {
        open: sectionState.get(key) ?? true,
        ontoggle: (event) => { if (event.currentTarget.isConnected) sectionState.set(key, event.currentTarget.open); },
      }, h('summary', title, current.size ? h('span', current.size) : null, icon('chevronD', 13)), content);
    }));
    if (container) container.scrollTop = scrollTop;
    if (previous) document.getElementById(previous)?.focus({ preventScroll: true });

    const picked = selected(state.n);
    const meta = picked.length === 1 ? taskMeta(picked[0], curSubject) : null;
    const rules = Object.values(store.ruleMap).filter((rule) => meta && rule.n === meta.n);
    extra.replaceChildren(
      meta?.types.length > 1 ? h('label.field', 'Тип задания', select([['', 'Все типы'], ...meta.types], state.type, {
        'aria-label': 'Тип задания', onchange: (event) => { state.type = event.target.value; reload(); },
      })) : null,
      rules.length ? h('label.field', 'Правило', select([['', 'Все правила'], ...rules.map((r) => [r.key, r.title])], state.rule, {
        'aria-label': 'Правило', onchange: (event) => { state.rule = event.target.value; reload(); },
      })) : null);
    const chips = sections.flatMap(([key]) => selected(state[key]).map((value) =>
      [key, value, valuesFor(key).find(([id]) => id === value)?.[1] || value]));
    if (state.rule) chips.push(['rule', state.rule, store.ruleMap[state.rule]?.title || state.rule]);
    if (state.type) chips.push(['type', state.type, meta?.types.find(([id]) => id === state.type)?.[1] || state.type]);
    if (state.task) chips.push(['task', state.task, 'Отдельное задание']);
    filterBadge.textContent = chips.length || '';
    const st = selected(state.status);
    [...statusTabs.children].forEach((b) => b.classList.toggle('on', st.length === 0 ? b.dataset.st === '' : st.length === 1 && b.dataset.st === st[0]));
    active.replaceChildren(...chips.map(([key, value, label]) => h('button.chip', {
      type: 'button', 'aria-label': 'Убрать фильтр «' + label + '»', onclick: () => toggle(key, value),
    }, label, icon('x', 12))));
    reset.disabled = !chips.length && !state.q;
  }

  function drawPresets() {
    const stored = presets();
    savedBar.replaceChildren(...stored.map(({ name, values }, i) => h('div.study-preset',
      h('a.chip', { href: url(Object.fromEntries(keys.map((key) => [key, values[key] || '']))) }, name),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить фильтр «' + name + '»', onclick: () => {
        localStorage.setItem(storageKey, JSON.stringify(presets().filter((_, j) => j !== i)));
        drawPresets();
      } }, icon('x', 14)))),
      h('button.link-btn', { type: 'button', onclick: async () => {
        const name = (await promptDialog({ title: 'Сохранить фильтры', label: 'Название подборки', placeholder: 'Например, сложная пунктуация' }))?.trim().slice(0, 60);
        if (!name) return;
        const old = presets().filter((item) => item.name !== name);
        localStorage.setItem(storageKey, JSON.stringify([...old.slice(-9), { name, values: { ...state } }]));
        drawPresets();
      } }, icon('plus', 15), 'Сохранить фильтры'));
  }

  function paintStatus(el, task, pendingText) {
    const p = task.progress;
    const stateName = pendingText || (p.wrong ? 'Была ошибка' : p.right ? 'Решено верно' : p.tried ? 'Начато' : '');
    el.hidden = !stateName;
    el.textContent = stateName;
    el.className = 'study-chip' + (p.right ? ' is-right' : p.wrong ? ' is-wrong' : p.tried ? ' is-tried' : '');
  }
  const ACC_RULE = ['#2B6AD9', '#B08432', '#35C48A', '#7A63A8', '#8FB6FF'];
  function ruleGraph(task) {
    const rules = (task.rules || []).map((k) => store.ruleMap[k]).filter(Boolean).slice(0, 4);
    if (!rules.length) return null;
    const W = 540, rowH = 78, H = 30 + rules.length * rowH;
    const y = (i) => 20 + i * rowH + rowH / 2;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Связь задания с правилами">`;
    rules.forEach((r, i) => {
      const ry = y(i), exY = ry + 22;
      const d1 = `M158 ${H / 2} C 180 ${H / 2}, 175 ${ry}, 196 ${ry}`;
      const d2 = `M340 ${ry} C 360 ${ry}, 355 ${exY}, 376 ${exY}`;
      s += `<path class="rg-edge" pathLength="300" d="${d1}"/><path class="rg-edge" pathLength="300" style="animation-delay:.25s" d="${d2}"/>`;
    });
    s += `<g class="rg-node acc-0" data-act="task" style="--acc:#a78bfa"><rect x="8" y="${H / 2 - 17}" width="150" height="34" rx="10"/><text x="20" y="${H / 2 + 4}">Задание №${task.n}</text></g>`;
    rules.forEach((r, i) => {
      s += `<g class="rg-node acc-${i % 5}" data-act="rule" data-key="${r.key}" style="--acc:${ACC_RULE[i % 5]}"><rect x="196" y="${y(i) - 17}" width="144" height="34" rx="10"/><text x="208" y="${y(i) + 4}">${esc(r.title.length > 20 ? r.title.slice(0, 19) + '…' : r.title)}</text></g>`;
      s += `<g class="rg-node acc-${(i + 2) % 5}" data-act="theory" data-theory="${r.theory}" data-anchor="${r.anchor}" style="--acc:${ACC_RULE[(i + 2) % 5]}"><rect x="376" y="${y(i) + 5}" width="156" height="34" rx="10"/><text x="388" y="${y(i) + 26}">Теория: ${esc(r.anchor)}</text></g>`;
    });
    return h('div.study-rule-graph', { html: s + '</svg>' });
  }
  function esc(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function bindGraph(graph, task) {
    graph.querySelectorAll('.rg-node').forEach((node) => {
      node.addEventListener('click', () => {
        const act = node.dataset.act;
        if (act === 'rule') showRule(node.dataset.key);
        else if (act === 'theory') window.open(`/theory/${node.dataset.theory}#${node.dataset.anchor}`, '_blank', 'noopener');
      });
    });
  }
  function card(task) {
    const bookmark = h('button.icon-btn.study-bookmark', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, async () => {
      const result = await api('/tasks/' + task._id + '/saved', { method: 'PUT', body: { saved: !task.progress.saved } });
      task.progress.saved = result.saved;
      if (selected(state.status).includes('saved')) { await load(); return; }
      markBookmark();
      if (report) {
        const counts = report.facets.status;
        counts.saved = Math.max(0, (counts.saved || 0) + (result.saved ? 1 : -1));
        filters();
      }
    }) }, icon('bookmark', 16));
    function markBookmark() {
      const title = task.progress.saved ? 'Убрать из отложенных' : 'Отложить';
      bookmark.setAttribute('title', title);
      bookmark.setAttribute('aria-label', title);
      bookmark.setAttribute('aria-pressed', String(task.progress.saved));
    }
    markBookmark();
    const snippet = previewBody(task.body || '').replace(/\s+/g, ' ').trim();
    const show = h('button.btn.btn-ghost.btn-sm', { type: 'button', 'aria-expanded': 'false',
      onclick: (event) => btnLoading(event.currentTarget, async () => {
        if (!response.hidden) { response.hidden = true; show.textContent = 'Показать ответ'; show.setAttribute('aria-expanded', 'false'); return; }
        if (!reveals.has(task._id)) reveals.set(task._id, await api('/tasks/' + task._id + '/bank-answer'));
        const result = reveals.get(task._id);
        response.replaceChildren(h('strong', 'Ответ — ' + String(result.answer).split('|').join(' / ')),
          result.explanation ? h('div.prose', { html: md(result.explanation) }) : null,
          result.task ? revealSolution(result.task) : null);
        response.hidden = false;
        show.firstChild.textContent = 'Скрыть ответ';
        show.setAttribute('aria-expanded', 'true');
      }),
    }, 'Показать ответ');
    const response = h('div.study-answer', { hidden: true });
    const status = h('span.study-chip');
    paintStatus(status, task);
    const panel = h('div.study-inline-solution', { id: 'bank-solution-' + task._id, hidden: true });
    const solve = h('button.btn.btn-primary.btn-sm', { type: 'button', 'aria-expanded': 'false',
      'aria-controls': panel.id, 'data-bank-solve': '', onclick: () => toggleSolution(task, panel, solve, status) }, 'Решать');
    const graph = ruleGraph(task);
    const graphBtn = graph ? h('button.btn.btn-ghost.btn-sm', { type: 'button', 'aria-expanded': 'false',
      title: 'Показать связь задания с правилами', 'aria-label': 'Граф правил для задания',
      onclick: (event) => {
        const wrap = event.currentTarget.closest('article').querySelector('.study-rule-graph');
        const open = wrap.hidden;
        wrap.hidden = !open;
        event.currentTarget.setAttribute('aria-expanded', String(open));
        event.currentTarget.classList.toggle('is-on', open);
        if (open) bindGraph(wrap, task);
      } }, icon('branch', 15), 'Правило') : null;
    if (graph) { graph.hidden = true; bindGraph(graph, task); }
    return h('article.card.study-item',
      h('div.row-between.study-card-head',
        h('div.study-item-meta', task.sourceId ? h('code', task.sourceId) : null,
          h('strong.study-number', '№ ' + task.n), h('span', { class: 'study-difficulty level-' + task.difficulty }, labels.difficulty[task.difficulty]),
          task.topic ? h('span.study-chip', task.topic) : null, status),
        h('div.row.study-card-tools', bookmark, h('button.icon-btn', { type: 'button', title: 'Скопировать ссылку', 'aria-label': 'Скопировать ссылку',
          onclick: () => copyText(location.origin + url({ task: task._id })) }, icon('link', 16)))),
      h('h2.study-item-title', cardTitle(task)),
      h('p.study-instruction', String(task.instruction || '').slice(0, 700) + (String(task.instruction || '').length > 700 ? '…' : '')),
      snippet ? h('p.muted.small.study-snippet', snippet.slice(0, 280) + (snippet.length > 280 ? '…' : '')) : null,
      h('div.row.study-material',
        task.hasPassage ? h('span', icon('book', 14), 'К общему тексту') : null,
        task.hasAnswer ? h('span.study-checked', icon('check', 14), 'Есть ответ') : task.answerStatus !== 'ok' ? h('span', 'Ключ проверяется') : null,
        h('span', formats[task.format] || formats.short)),
      h('div.row.study-card-actions', solve, graphBtn, task.canReveal ? show : null), task.canReveal ? response : null, panel, graph);
  }

  // вид «Карточки»: каждое задание — терминальная карточка, как на экране решения
  function railBtn(ic, label, fn, pressed) {
    return h('button.tool-btn.rail-btn' + (pressed ? ' on' : ''), { type: 'button', title: label, 'aria-label': label, 'aria-pressed': pressed ? 'true' : 'false', onclick: fn }, icon(ic, 15));
  }
  function stageCard(task) {
    const view = createTaskView({ task, readonly: true, onChange() {}, openRule: (key) => showRule(key), onReport: () => {} });
    mounted.add(view);
    const status = h('span.study-chip');
    paintStatus(status, task);
    const panel = h('div.study-inline-solution', { id: 'bank-card-' + task._id, hidden: true });
    const solve = h('button.btn.btn-primary.btn-sm', { type: 'button', 'aria-expanded': 'false',
      'aria-controls': panel.id, 'data-bank-solve': '', onclick: () => toggleSolution(task, panel, solve, status) }, 'Решать');
    const response = h('div.study-answer', { hidden: true });
    const show = h('button.btn.btn-ghost.btn-sm', { type: 'button', 'aria-expanded': 'false',
      onclick: (event) => btnLoading(event.currentTarget, async () => {
        if (!response.hidden) { response.hidden = true; show.textContent = 'Показать ответ'; show.setAttribute('aria-expanded', 'false'); return; }
        if (!reveals.has(task._id)) reveals.set(task._id, await api('/tasks/' + task._id + '/bank-answer'));
        const result = reveals.get(task._id);
        response.replaceChildren(h('strong', 'Ответ — ' + String(result.answer).split('|').join(' / ')),
          result.explanation ? h('div.prose', { html: md(result.explanation) }) : null,
          result.task ? revealSolution(result.task) : null);
        response.hidden = false;
        show.firstChild.textContent = 'Скрыть ответ';
        show.setAttribute('aria-expanded', 'true');
      }),
    }, 'Показать ответ');
    const graph = ruleGraph(task);
    const graphRail = graph ? railBtn('branch', 'Связь с правилами', (event) => {
      const wrap = event.currentTarget.closest('.card-stage').querySelector('.study-rule-graph');
      const open = wrap.hidden;
      wrap.hidden = !open;
      event.currentTarget.setAttribute('aria-expanded', String(open));
      event.currentTarget.classList.toggle('is-on', open);
      if (open) bindGraph(wrap, task);
    }) : null;
    if (graph) { graph.hidden = true; bindGraph(graph, task); }
    const p = task.progress;
    const statusText = p.wrong ? 'Была ошибка' : p.right ? 'Решено верно' : p.tried ? 'Начато' : 'Не решалось';
    const row = (k, v) => h('div.row-between', h('span.muted.small', k), h('span.small', v));
    const stage = cardStage({
      num: 'Задание №' + task.n,
      sub: cardTitle(task),
      indicators: [
        h('span.term-ind', labels.difficulty[task.difficulty]),
        h('span.term-ind' + (p.right ? ' ok' : p.wrong ? ' bad' : ''), statusText),
        task.topic ? h('span.term-ind', task.topic) : null,
      ],
      body: [task.instruction ? h('div.task-instr', { html: md(task.instruction) }) : null, view.el, panel, task.canReveal ? response : null, graph].filter(Boolean),
      aside: h('aside.ege-aside', null,
        h('div', h('p.pop-sub', 'О задании'),
          task.sourceId ? row('Код', task.sourceId) : null,
          row('Сложность', labels.difficulty[task.difficulty]),
          row('Формат', formats[task.format] || formats.short),
          row('Материал', [task.hasPassage ? 'исходный текст' : '', task.hasAnswer ? 'готовый ответ' : ''].filter(Boolean).join(' + ') || '—'),
          h('p.muted.small', statusText))),
      rail: [
        railBtn('bookmark', task.progress.saved ? 'Убрать из отложенных' : 'Отложить', (event) => btnLoading(event.currentTarget, async () => {
          const result = await api('/tasks/' + task._id + '/saved', { method: 'PUT', body: { saved: !task.progress.saved } });
          task.progress.saved = result.saved;
          event.currentTarget.classList.toggle('on', result.saved);
          if (selected(state.status).includes('saved')) { await load(); return; }
          if (report?.facets?.status) {
            const counts = report.facets.status;
            counts.saved = Math.max(0, (counts.saved || 0) + (result.saved ? 1 : -1));
            filters();
          }
        }), task.progress.saved),
        graphRail,
        railBtn('link', 'Скопировать ссылку', () => copyText(location.origin + url({ task: task._id }))),
        railBtn('arrowU', 'Наверх', (event) => event.currentTarget.closest('.card-stage').querySelector('.ege-exercise-body')?.scrollTo({ top: 0, behavior: 'smooth' })),
      ],
      foot: [solve, task.canReveal ? show : null],
      bot: 'Банк заданий · ' + cardTitle(task),
    });
    return stage;
  }

  // В списке /study у задания нет текста условия и общего текста —
  // для карточек догружаем полную версию (body без ответов + passage).
  async function cardTask(task) {
    if (!task.hasPassage && task.body) return task;
    try {
      const { task: full } = await api('/tasks/' + task._id, { silent: true });
      return full ? { ...task, body: full.body, passage: full.passage, matching: full.matching } : task;
    } catch { return task; }
  }

  async function renderItems(items) {
    mounted.forEach((v) => v.destroy());
    mounted.clear();
    const emptyNode = () => empty('Заданий нет', 'Попробуйте убрать один из фильтров.',
      h('button.btn.btn-ghost', { type: 'button', onclick: () => reset.click() }, 'Сбросить фильтры'));
    if (!items.length) { list.replaceChildren(emptyNode()); return; }
    if (viewMode === 'cards') {
      const cards = await Promise.all(items.map(async (task) => {
        try { return await stageCard(await cardTask(task)); } catch { return card(task); }
      }));
      if (disposed) return;
      list.replaceChildren(...cards);
      return;
    }
    list.replaceChildren(...items.map(card));
  }

  function updateURL() {
    if (!input.isConnected) return;
    history.replaceState({}, '', url({ ...state, subject: curSubject, page, view: viewMode === 'comfortable' ? '' : viewMode, hide: hideSolved ? '' : '0' }));
  }
  function reload() { page = 0; updateURL(); filters(); load(); }
  function step(delta) {
    page += delta;
    updateURL();
    load().then(() => main.scrollIntoView({ block: 'start' }));
  }
  async function load() {
    const current = ++version;
    start.disabled = true;
    list.setAttribute('aria-busy', 'true');
    try {
      const params = new URLSearchParams(Object.entries({ ...state, subject: curSubject, page }).filter(([, value]) => value));
      if (hideSolved && !selected(state.status).length) params.set('status', 'new,wrong,saved');
      const data = await api('/tasks/study?' + params, { silent: true });
      localHidden = 0;
      if (current !== version) return;
      if (!data.items.length && page > 0) { page = Math.max(0, Math.ceil(data.total / data.limit) - 1); updateURL(); await load(); return; }
      report = data;
      filters();
      count.textContent = pluralN(data.total - localHidden, 'задание', 'задания', 'заданий');
      closeSolution();
      await renderItems(data.items);
      start.disabled = !data.items.length;
      random.disabled = !data.items.length;
      const pages = Math.ceil(data.total / data.limit);
      pager.replaceChildren(...(pages > 1 ? [
        h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: !page, onclick: () => step(-1) }, 'Назад'),
        h('span.muted', `${page + 1} из ${pages}`),
        h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: page + 1 >= pages, onclick: () => step(1) }, 'Далее'),
      ] : []));
    } catch (error) {
      if (current === version) {
        closeSolution();
        list.replaceChildren(empty(error.message, '', h('button.btn.btn-ghost', { type: 'button', onclick: load }, 'Повторить')));
      }
    } finally { if (current === version) list.setAttribute('aria-busy', 'false'); }
  }

  drawView();
  drawPresets();
  main.append(statusTabs, h('div.study-controls', h('div.row', subjectSelect, sort, viewButtons), h('div.row', random, quantity, start)), active, list, pager);
  await load();
  const head = pageHead('Банк заданий', 'ЕГЭ · ' + (subj()?.title || ''), h('a.btn.btn-ghost', { href: '/train' }, 'Тренировка по номерам'));
  const bankEl = h('div.study-bank', { 'data-subject': curSubject, class: 'subj-' + curSubject },
    head,
    h('div.study-search', input, savedBar),
    h('div.study-columns', h('aside.study-rail', { 'aria-label': 'Фильтры банка' }, panel), main));
  return bankEl;
}
