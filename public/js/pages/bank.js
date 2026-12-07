import { h, icon, api, navigate, taskMeta, subject, store, select, pageHead, btnLoading, empty, DIFF, debounce, pluralN, promptDialog } from '../core.js';
import { previewBody } from '/shared/dsl.js';

const statuses = [
  ['', 'Все'], ['new', 'Не решал'], ['wrong', 'Ошибался'], ['right', 'Решал верно'], ['saved', 'Отложил'],
];
const storageKey = 'ruege:study-filters';
const keys = ['n', 'type', 'difficulty', 'rule', 'status', 'q', 'sort'];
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
    const path = /^\/(?:bank|train)(?:\?|$)/.test(from) ? '?from=' + encodeURIComponent(from) : '';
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
  if (!taskMeta(state.n)) state.n = '';
  if (!statuses.some(([key]) => key === state.status)) state.status = '';
  const count = h('span.muted', { role: 'status' });
  const list = h('div.study-list');
  const pager = h('div.row.study-pager');
  const actions = h('div.row');
  const savedBar = h('div.row.study-presets');
  let page = 0, version = 0, report;
  const quantity = select([[3, '3 задания'], [5, '5 заданий'], [10, '10 заданий'], [15, '15 заданий']], 5, { 'aria-label': 'Длина подборки' });
  const start = h('button.btn.btn-primary', {
    type: 'button', onclick: (e) => btnLoading(e.currentTarget, async () => {
      const { n, type, difficulty, rule, status, q } = state;
      await startStudy({ training: { n, type, difficulty, rule, status, q, count: Number(quantity.value), bank: true } });
    }),
  }, 'Решать подборку');
  actions.append(quantity, start);
  const number = select([['', 'Все номера'], ...numbers.map((t) => [t.n, `№ ${t.n}. ${t.title}`])], state.n, {
    'aria-label': 'Номер задания',
    onchange: (e) => { state.n = e.target.value; state.type = ''; state.rule = ''; drawDependent(); reload(); },
  });
  const topicFilters = h('div.study-topic-filters');
  const delayedReload = debounce(() => { if (input.isConnected) reload(); }, 230);
  const input = h('input.input', {
    type: 'search', value: state.q, placeholder: 'Код или фрагмент условия', 'aria-label': 'Поиск в банке',
    oninput: (e) => { state.q = e.target.value.trim(); delayedReload(); },
  });
  const diff = select([['', 'Любая сложность'], ...Object.entries(DIFF)], state.difficulty, {
    'aria-label': 'Сложность', onchange: (e) => { state.difficulty = e.target.value; reload(); },
  });
  const statusBar = h('div.workspace-filters', { 'aria-label': 'Прогресс' });
  function drawDependent() {
    const meta = taskMeta(state.n);
    const rules = Object.values(store.ruleMap).filter((rule) => rule.n === Number(state.n));
    if (state.rule && !rules.some((r) => r.key === state.rule)) state.rule = '';
    if (state.type && !meta?.types.some(([key]) => key === state.type)) state.type = '';
    topicFilters.replaceChildren(
      meta && meta.types.length > 1 ? select([['', 'Все типы'], ...meta.types], state.type, {
        'aria-label': 'Тип задания', onchange: (e) => { state.type = e.target.value; reload(); },
      }) : null,
      meta && rules.length ? select([['', 'Все правила'], ...rules.map((r) => [r.key, r.title])], state.rule, {
        'aria-label': 'Правило', onchange: (e) => { state.rule = e.target.value; reload(); },
      }) : null,
    );
  }
  function drawStatuses(counts = {}) {
    statusBar.replaceChildren(...statuses.map(([id, label]) => h('button', {
      type: 'button', 'aria-pressed': String(id === state.status), onclick: () => { state.status = id; drawStatuses(counts); reload(); },
    }, label, counts[id] != null ? h('span', ' ' + counts[id]) : null)));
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
    const status = h('span.study-chip', task.progress.wrong ? 'Была ошибка' : task.progress.right ? 'Решено верно' : task.progress.tried ? 'Начато' : 'Новое');
    const bookmark = h('button.btn.btn-ghost.btn-sm', { type: 'button', 'aria-pressed': String(task.progress.saved), onclick: (e) => btnLoading(e.currentTarget, async () => {
      const result = await api('/tasks/' + task._id + '/saved', { method: 'PUT', body: { saved: !task.progress.saved } });
      task.progress.saved = result.saved;
      if (state.status === 'saved') { await load(); return; }
      bookmark.setAttribute('aria-pressed', String(result.saved));
      bookmarkLabel.textContent = result.saved ? 'Отложено' : 'Отложить';
      report.counts.saved += result.saved ? 1 : -1;
      drawStatuses(report.counts);
    }) }, icon('bookmark', 16));
    const bookmarkLabel = h('span', task.progress.saved ? 'Отложено' : 'Отложить');
    bookmark.append(bookmarkLabel);
    const snippet = previewBody(task.body || '').replace(/\s+/g, ' ').trim();
    return h('article.card.study-item',
      h('div.study-item-meta', h('strong', '№ ' + task.n), h('span', taskMeta(task.n)?.title), task.sourceId ? h('code', task.sourceId) : null, status),
      h('p.study-instruction', task.instruction.slice(0, 240) + (task.instruction.length > 240 ? '…' : '')),
      snippet ? h('p.muted.small', snippet.slice(0, 155) + (snippet.length > 155 ? '…' : '')) : null,
      h('div.row-between', h('div.row.small.muted', DIFF[task.difficulty], task.hasPassage ? '· С исходным текстом' : null,
        task.answerStatus !== 'ok' ? '· Ключ проверяется' : null),
        h('div.row', bookmark, h('button.btn.btn-primary.btn-sm', { type: 'button',
          onclick: (e) => btnLoading(e.currentTarget, () => startStudy({ task: task._id })) }, 'Решать'))));
  }

  async function load() {
    const current = ++version;
    start.disabled = true;
    list.setAttribute('aria-busy', 'true');
    try {
      const params = new URLSearchParams(Object.entries({ ...state, page }).filter(([, value]) => value));
      const data = await api('/tasks/study?' + params, { silent: true });
      if (current !== version) return;
      if (!data.items.length && page > 0) { page--; await load(); return; }
      report = data;
      drawStatuses(data.counts);
      count.textContent = pluralN(data.total, 'задание', 'задания', 'заданий');
      list.replaceChildren(...(data.items.length ? data.items.map(card) : [empty('Заданий нет', 'Попробуйте изменить фильтры.')]));
      start.disabled = !data.items.length;
      const pages = Math.ceil(data.total / data.limit);
      pager.replaceChildren(...(pages > 1 ? [
        h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: !page, onclick: () => step(-1) }, 'Назад'),
        h('span.muted', `${page + 1} из ${pages}`),
        h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: page + 1 >= pages, onclick: () => step(1) }, 'Далее'),
      ] : []));
    } catch (error) {
      if (current === version) list.replaceChildren(empty(error.message, '', h('button.btn.btn-ghost', { type: 'button', onclick: load }, 'Повторить')));
    } finally { if (current === version) list.setAttribute('aria-busy', 'false'); }
  }
  function reload() { page = 0; history.replaceState({}, '', url(state)); load(); }
  function step(delta) { page += delta; load().then(() => count.scrollIntoView({ block: 'center' })); }

  drawDependent(); drawStatuses(); drawPresets();
  start.disabled = true;
  await load();
  return h('div',
    pageHead('Банк заданий', 'Русский язык', h('a.btn.btn-ghost', { href: '/train' }, 'По номерам')),
    h('div.card.study-filters', h('div.study-basic-filters', input, number, diff), topicFilters,
      statusBar, savedBar),
    h('div.row-between.study-results', h('div.row', count,
      select([['', 'По номеру'], ['easy', 'Сначала полегче'], ['hard', 'Сначала посложнее'], ['fresh', 'Сначала нерешённые']], state.sort,
        { 'aria-label': 'Сортировка заданий', onchange: (e) => { state.sort = e.target.value; reload(); } })), actions),
    list, pager);
}
