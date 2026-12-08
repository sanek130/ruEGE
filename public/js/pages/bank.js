import { h, icon, api, navigate, taskMeta, subject, store, select, pageHead, btnLoading, empty, debounce, pluralN, promptDialog, copyText, md, onCleanup } from '../core.js';
import { previewBody } from '/shared/dsl.js';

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
  if (task.n === 1) {
    const categories = [
      [/противительн[а-яё]+ союз/i, 'Противительный союз в тексте'],
      [/разделительн[а-яё]+ союз/i, 'Разделительный союз в тексте'],
      [/указательн[а-яё]+ местоимени/i, 'Указательное местоимение'],
      [/определительн[а-яё]+ местоимени/i, 'Определительное местоимение'],
      [/вводн[а-яё]+ слов/i, 'Вводное слово в предложении'],
      [/подчинительн[а-яё]+ союз/i, 'Подчинительный союз в тексте'],
    ];
    const hit = categories.find(([pattern]) => pattern.test(task.instruction));
    if (hit) return hit[1];
  }
  return taskMeta(task.n)?.short || 'Задание ' + task.n;
}
const url = (values) => {
  const part = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  return '/bank' + (part.size ? '?' + part : '');
};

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
      ...[5, 15].map((minutes) => h('button.btn.btn-ghost', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, () => startStudy({ quick: minutes })) }, icon('clock', 16), minutes + ' минут')),
      h('a.btn.btn-ghost', { href: '/variants?kind=exam' }, 'Полный пробник')));
}

export async function page({ query }) {
  const state = Object.fromEntries(keys.map((key) => [key, String(query[key] || '')]));
  const numbers = subject().tasks;
  const count = h('span.study-total', { role: 'status' });
  const list = h('div.study-list');
  const pager = h('div.row.study-pager');
  const savedBar = h('div.row.study-presets');
  const railGroups = h('div.study-groups');
  const active = h('div.row.study-active');
  const filterBadge = h('span.study-filter-badge');
  const extra = h('div.study-topic-filters');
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
  onCleanup(() => { disposed = true; version++; closeSolution(); });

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
        status.hidden = false;
        status.textContent = item.pending ? 'Ответ сохранён' : item.correct ? 'Решено верно' : 'Была ошибка';
      });
    } catch (error) {
      if (inline !== opened) return;
      panel.replaceChildren(h('p', { role: 'alert' }, error.message),
        h('button.btn.btn-ghost', { type: 'button', onclick: () => { closeSolution(); toggleSolution(task, panel, button, status); } }, 'Повторить'));
    }
  }
  let page = Math.max(0, Math.trunc(Number(query.page) || 0)), version = 0, report;
  let compact = query.view === 'compact';
  if (!query.view) {
    try { compact = localStorage.getItem('ruege:bank-view') === 'compact'; } catch { /* local storage unavailable */ }
  }
  const main = h('div.study-main');
  const quantity = select([[3, '3 задания'], [5, '5 заданий'], [10, '10 заданий'], [15, '15 заданий']], 5, { 'aria-label': 'Длина подборки' });
  const start = h('button.btn.btn-primary.btn-sm', {
    type: 'button', disabled: true, onclick: (event) => btnLoading(event.currentTarget, () =>
      startStudy({ training: { ...state, count: Number(quantity.value), bank: true } })),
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
      h('button.btn.btn-primary.btn-sm.study-apply', { type: 'button', onclick: () => {
        panel.open = false;
        main.scrollIntoView({ block: 'start' });
      } }, 'К результатам')));
  const sections = [
    ['topic', 'Тема'], ['n', 'Номер задания'], ['difficulty', 'Сложность'], ['format', 'Тип ответа'],
    ['material', 'Что приложено'], ['status', 'Мой прогресс'],
  ];
  const sectionState = new Map();
  const valuesFor = (key) => key === 'n' ? numbers.map(({ n }) => [String(n), '№ ' + n])
    : key === 'topic' ? (report?.topics || []).map((topic) => [topic, topic]) : Object.entries(labels[key] || {});

  const sort = select([['', 'По номеру'], ['easy', 'Сначала полегче'], ['hard', 'Сначала посложнее'],
    ['recent', 'Недавно добавленные'], ['fresh', 'Сначала нерешённые']], state.sort,
  { 'aria-label': 'Сортировка заданий', onchange: (event) => { state.sort = event.target.value; reload(); } });
  const viewButtons = h('div.study-view-controls', { 'aria-label': 'Вид списка' },
    ...[[false, 'Просторно'], [true, 'Компактно']].map(([value, name]) =>
      h('button', { type: 'button', onclick: () => {
        compact = value;
        try { localStorage.setItem('ruege:bank-view', compact ? 'compact' : 'comfortable'); } catch { /* local storage unavailable */ }
        drawView();
        updateURL();
      } }, name)));
  function drawView() {
    list.classList.toggle('is-compact', compact);
    [...viewButtons.children].forEach((button, i) => button.setAttribute('aria-pressed', String(compact === Boolean(i))));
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
    const meta = picked.length === 1 ? taskMeta(picked[0]) : null;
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
          result.explanation ? h('div.prose', { html: md(result.explanation) }) : null);
        response.hidden = false;
        show.firstChild.textContent = 'Скрыть ответ';
        show.setAttribute('aria-expanded', 'true');
      }),
    }, 'Показать ответ');
    const response = h('div.study-answer', { hidden: true });
    const newState = task.progress.wrong ? 'Была ошибка' : task.progress.right ? 'Решено верно' : task.progress.tried ? 'Начато' : '';
    const status = h('span.study-chip', { hidden: !newState }, newState);
    const panel = h('div.study-inline-solution', { id: 'bank-solution-' + task._id, hidden: true });
    const solve = h('button.btn.btn-primary.btn-sm', { type: 'button', 'aria-expanded': 'false',
      'aria-controls': panel.id, 'data-bank-solve': '', onclick: () => toggleSolution(task, panel, solve, status) }, 'Решать');
    return h('article.card.study-item',
      h('div.row-between.study-card-head',
        h('div.study-item-meta', task.sourceId ? h('code', task.sourceId) : null,
          h('strong.study-number', '№ ' + task.n), h('span', { class: 'study-difficulty level-' + task.difficulty }, labels.difficulty[task.difficulty]),
          task.topic ? h('span.study-chip', task.topic) : null, status),
        h('div.row.study-card-tools', bookmark, h('button.icon-btn', { type: 'button', title: 'Скопировать ссылку', 'aria-label': 'Скопировать ссылку',
          onclick: () => copyText(location.origin + url({ task: task._id })) }, icon('link', 16)))),
      h('h2.study-item-title', cardTitle(task)),
      h('p.study-instruction', task.instruction.slice(0, 245) + (task.instruction.length > 245 ? '…' : '')),
      snippet ? h('p.muted.small.study-snippet', snippet.slice(0, 155) + (snippet.length > 155 ? '…' : '')) : null,
      h('div.row.study-material',
        task.hasPassage ? h('span', icon('book', 14), 'К общему тексту') : null,
        task.hasAnswer ? h('span.study-checked', icon('check', 14), 'Есть ответ') : task.answerStatus !== 'ok' ? h('span', 'Ключ проверяется') : null,
        h('span', formats[task.format] || formats.short)),
      h('div.row.study-card-actions', solve, task.canReveal ? show : null), task.canReveal ? response : null, panel);
  }

  function updateURL() {
    if (!input.isConnected) return;
    history.replaceState({}, '', url({ ...state, page, view: compact ? 'compact' : '' }));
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
      const params = new URLSearchParams(Object.entries({ ...state, page }).filter(([, value]) => value));
      const data = await api('/tasks/study?' + params, { silent: true });
      if (current !== version) return;
      if (!data.items.length && page > 0) { page = Math.max(0, Math.ceil(data.total / data.limit) - 1); updateURL(); await load(); return; }
      report = data;
      filters();
      count.textContent = pluralN(data.total, 'задание', 'задания', 'заданий');
      closeSolution();
      list.replaceChildren(...(data.items.length ? data.items.map(card) : [empty('Заданий нет', 'Попробуйте убрать один из фильтров.',
        h('button.btn.btn-ghost', { type: 'button', onclick: () => reset.click() }, 'Сбросить фильтры'))]));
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
  main.append(h('div.study-controls', h('div.row', sort, viewButtons), h('div.row', random, quantity, start)), active, list, pager);
  await load();
  return h('div.study-bank',
    pageHead('Банк заданий', 'ЕГЭ · Русский язык', h('a.btn.btn-ghost', { href: '/train' }, 'Тренировка по номерам')),
    h('div.study-search', input, savedBar),
    h('div.study-columns', h('aside.study-rail', { 'aria-label': 'Фильтры банка' }, panel), main));
}
