import { bookmarkButton } from '../bookmarks.js';
import { h, icon, api, store, navigate, pageHead, empty, tag, VIS, subject, copyText, modal, isTeacher, fmtDateTime, pluralN, select, toast, pageLoading, flipSwap, animateIn, btnLoading } from '../core.js';

export function scoreText(my) {
  if (!my) return '';
  return my.fullExam ? `${my.secondary}` : `${my.primary}/${my.maxPrimary}`;
}

export function variantCard(v) {
  const my = v.my;
  const startUrl = '/v/' + v.code;
  const action = my?.active ? h('a.btn.btn-primary.btn-sm', { href: '/solve/' + my.active }, 'Продолжить')
    : h('a.btn.btn-primary.btn-sm', { href: startUrl }, 'Выполнить');
  return h('article.v-card', { 'data-flip': v._id },
    h('div.tags',
      tag(v.kind === 'training' ? 'Тренировка' : 'Пробник', v.kind === 'training' ? '' : 'accent'),
      v.official ? tag('ruEGE', 'ok') : v.author ? tag(v.author.name || 'Учитель') : null,
      tag(pluralN(v.tasksCount, 'задание', 'задания', 'заданий')),
      v.settings?.timeLimit ? tag(`${Math.floor(v.settings.timeLimit / 60)} ч ${v.settings.timeLimit % 60} мин`) : null,
      v.visibility !== 'public' ? tag(VIS[v.visibility], 'warn') : null),
    h('h3', h('a', { href: startUrl, style: { color: 'var(--text)' } }, v.title)),
    v.description ? h('p.desc', v.description) : null,
    h('div.foot',
      my?.best ? h('a', { href: '/solve/' + my.best._id, class: 'score-badge', title: 'Лучший результат' }, scoreText(my.best), h('small', my.best.fullExam ? 'баллов' : 'первичных')) : h('span.muted.small', v.attemptsCount ? `решали ${v.attemptsCount} раз` : 'ещё не решали'),
      h('div.row', my?.best ? h('a.btn.btn-ghost.btn-sm', { href: '/results/variant/' + v._id }, 'Результаты') : null, action)),
  );
}

export async function catalog({ query }) {
  let kind = query.kind || (query.kind === '' ? '' : 'exam');
  let src = '';
  let q = '';
  let page = 0;
  let tab = query.tab === 'mine' ? 'mine' : 'all';
  const list = h('div');
  const pager = h('div.pager');
  let request = 0;
  async function load() {
    const version = ++request;
    list.replaceChildren(pageLoading());
    let data;
    if (tab === 'mine') data = await api('/variants/mine');
    else {
      const p = new URLSearchParams({ page, limit: 12 });
      if (kind) p.set('kind', kind);
      if (src) p.set('official', src);
      if (q) p.set('q', q);
      data = await api('/variants?' + p);
    }
    if (version !== request) return;
    flipSwap(list, data.items.length ? h('div.grid.grid-auto', data.items.map(variantCard)) :
      empty(tab === 'mine' ? 'Вы ещё не создавали варианты' : 'Ничего не нашлось', tab === 'mine' ? 'Сгенерируйте вариант из банка или соберите свой в кабинете учителя.' : 'Попробуйте изменить фильтры.'),
      (el) => el.dataset.flip);
    animateIn(list);
    pager.replaceChildren();
    if (data.total > data.limit) {
      const pages = Math.ceil(data.total / data.limit);
      for (let i = 0; i < pages; i++) pager.append(h('button', { type: 'button', class: 'chip chip-xs' + (i === page ? ' on' : ''), onclick: () => { page = i; load(); } }, i + 1));
    }
  }
  const group = (title, opts, cur, set) => {
    const box = h('div.chips');
    const draw = (val) => box.replaceChildren(...opts.map(([k, l]) => h('button', { type: 'button', class: 'chip' + (val === k ? ' on' : ''), onclick: () => { set(k); draw(k); page = 0; load(); } }, l)));
    draw(cur);
    return h('div.filter-group', h('h4', title), box);
  };
  const tabs = h('div.tabs', [['all', 'Каталог'], ['mine', 'Мои варианты']].map(([k, l]) => h('button', { type: 'button', class: tab === k ? 'on' : '', onclick: (e) => { tab = k; tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); filters.style.display = k === 'mine' ? 'none' : ''; load(); } }, l)));
  const filters = h('aside.filters',
    h('input.input', { type: 'search', placeholder: 'Поиск по названию', oninput: (e) => { q = e.target.value; clearTimeout(filters.t); filters.t = setTimeout(() => { page = 0; load(); }, 350); } }),
    group('Тип', [['', 'Все'], ['exam', 'Пробные варианты'], ['training', 'Тренировки']], kind, (v) => { kind = v; }),
    group('Источник', [['', 'Все'], ['1', 'ruEGE'], ['0', 'От учителей']], src, (v) => { src = v; }),
  );
  if (tab === 'mine') filters.style.display = 'none';
  load();
  const short = (label, mode) => h('button.btn.btn-ghost', { type: 'button', onclick: (event) =>
    btnLoading(event.currentTarget, async () => {
      const { attempt } = await api('/attempts', { method: 'POST', body: { shortExam: mode } });
      navigate('/solve/' + attempt._id);
    }) }, label);
  return h('div.study-flow',
    pageHead('Варианты', 'Пробные варианты в формате ЕГЭ и тренировки от ruEGE и учителей.',
      h('div.row', isTeacher() ? h('a.btn.btn-ghost', { href: '/teacher/variants/new' }, icon('plus', 16), 'Создать вариант') : null, h('button.btn.btn-primary', { type: 'button', onclick: generateDialog }, 'Сгенерировать свой'))),
    h('div.row.mb', short('Мини-вариант · 20 минут', 'mini'), short('На скорость · 10 минут', 'speed'),
      h('a.btn.btn-ghost', { href: '/study-plan' }, 'Работа над слабыми темами')),
    tabs,
    h('div.catalog', filters, h('div', list, pager)),
  );
}

export function generateDialog() {
  const s = subject();
  let mode = 'full';
  const picked = new Set();
  const nums = h('div.chips', s.tasks.map((t) => h('button', { type: 'button', class: 'chip chip-xs', title: t.title, onclick: (e) => { picked.has(t.n) ? picked.delete(t.n) : picked.add(t.n); e.target.classList.toggle('on'); } }, t.n)));
  const numsBox = h('div.field', { style: { display: 'none' } }, h('span.label', 'Номера'), nums);
  const per = select([[1, 'по 1 заданию'], [2, 'по 2 задания'], [3, 'по 3 задания'], [5, 'по 5 заданий']], 1);
  const diff = select([['', 'любой уровень'], [1, 'лёгкий'], [2, 'средний'], [3, 'сложный']], '');
  const options = h('div.grid.grid-2', { hidden: true }, h('label.field', h('span.label', 'Сколько на номер'), per), h('label.field', h('span.label', 'Сложность'), diff));
  const seg = h('div.seg', [['full', 'Полный ЕГЭ'], ['pick', 'Выбрать номера']].map(([k, l]) => h('button', { type: 'button', class: mode === k ? 'on' : '', onclick: (e) => { mode = k; seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); numsBox.style.display = k === 'pick' ? '' : 'none'; options.hidden = k !== 'pick'; } }, l)));
  modal({
    title: 'Сгенерировать вариант',
    body: h('div.stack', seg, numsBox, options),
    actions: [{ label: 'Отмена' }, {
      label: 'Создать', primary: true, onClick: async () => {
        if (mode === 'pick' && !picked.size) { toast('Выберите хотя бы один номер'); return false; }
        const r = await api('/variants/generate', { method: 'POST', body: { numbers: mode === 'pick' ? [...picked].sort((a, b) => a - b) : null, perNumber: Number(per.value), difficulty: diff.value || undefined, kind: mode === 'pick' ? 'training' : 'exam' } });
        navigate('/v/' + r.variant.code);
      },
    }],
  });
}

export async function landing({ params }) {
  const { variant: v } = await api('/variants/' + encodeURIComponent(params.code));
  const start = async (restart = false, variantPractice = false) => {
    const r = await api('/attempts', { method: 'POST', body: { variant: v._id, restart, variantPractice } });
    navigate('/solve/' + r.attempt._id);
  };
  const link = location.origin + '/v/' + v.code;
  const nums = v.tasks.map((t) => t.n);
  return h('div', { style: { maxWidth: '860px' } },
    h('a.link-btn.mb', { href: '/variants' }, icon('chevronL', 15), 'Каталог'),
    h('div.card',
      h('div.tags', tag(v.kind === 'training' ? 'Тренировка' : 'Пробный вариант', 'accent'), v.official ? tag('ruEGE', 'ok') : v.author ? tag('Автор: ' + v.author.name) : null, tag(VIS[v.visibility])),
      h('h1.page-title.mt', v.title),
      v.visibility === 'public' ? h('div.row.mt', bookmarkButton('variant', v.title, '/v/' + v.code)) : null,
      v.description ? h('p.muted.mt', v.description) : null,
      h('div.row.mt', tag(pluralN(v.tasks.length, 'задание', 'задания', 'заданий')), v.settings?.timeLimit ? tag(`время: ${Math.floor(v.settings.timeLimit / 60)} ч ${v.settings.timeLimit % 60} мин`) : tag('без ограничения по времени'),
        v.settings?.allowHints === false ? tag('без подсказок', 'warn') : null),
      h('div.chips.mt', [...new Set(nums)].map((n) => h('span.chip.chip-xs', n))),
      h('p.small.muted.mt', v.kind === 'exam' ? 'Ответы и разбор откроются после завершения варианта. Прогресс сохраняется автоматически.' : 'Каждое задание можно проверить сразу и посмотреть разбор.'),
      h('div.row.mt-lg',
        v.my?.active ? h('button.btn.btn-primary.btn-lg', { type: 'button', onclick: () => start() }, icon('play', 16), 'Продолжить') :
          h('button.btn.btn-primary.btn-lg', { type: 'button', onclick: () => start(!!v.my?.best) }, icon('play', 16), v.my?.best ? 'Решить ещё раз' : 'Начать'),
        v.kind === 'exam' && v.visibility === 'public' ? h('button.btn.btn-ghost.btn-lg', { type: 'button', onclick: (event) =>
          btnLoading(event.currentTarget, () => start(false, true)) }, 'Пройти как тренировку') : null,
        v.my?.best ? h('a.btn.btn-ghost.btn-lg', { href: '/solve/' + v.my.best._id }, `Мой результат: ${scoreText(v.my.best)}`) : null,
        v.settings?.showTable || v.canEdit ? h('a.btn.btn-ghost.btn-lg', { href: '/results/variant/' + v._id }, icon('chart', 16), 'Таблица') : null),
      !store.user ? h('div.notice.mt', icon('user', 16), h('span', 'Без входа результат сохранится только в этом браузере. ', h('a', { href: '/login?next=' + encodeURIComponent(location.pathname) }, 'Войдите'), ', чтобы видеть статистику.')) : null,
    ),
    h('div.card.mt',
      h('div.row-between', h('div', h('b', 'Поделиться вариантом'), h('div.muted.small', 'Код: ' + v.code)), h('div.row',
        h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => copyText(link) }, icon('copy', 14), 'Скопировать ссылку'),
        v.canEdit ? h('a.btn.btn-ghost.btn-sm', { href: '/teacher/variants/' + v._id }, icon('edit', 14), 'Редактировать') : null))),
  );
}

export function cellClass(c) {
  if (c?.pending) return 'cell cell-none';   // эталон ещё проверяется — клетка нейтральна
  if (!c || c.score == null) return c?.answered ? 'cell cell-none' : 'cell cell-none';
  if (c.score >= c.max) return 'cell cell-ok';
  if (c.score > 0) return 'cell cell-part';
  return 'cell cell-bad';
}

export function resultsTable(data, { teacher = false } = {}) {
  const full = data.mode !== 'scores' && data.columns.length && data.rows.some((r) => r.cells);
  const head = h('tr', h('th.sticky-col', '#'), h('th.sticky-col', { style: { left: '36px' } }, 'Ученик'), h('th.num', 'Баллы'), h('th.num', 'Статус'),
    teacher ? h('th.num', { title: 'Подсказки / правила' }, 'Подск.') : null, teacher ? h('th.num', 'Время') : null,
    full ? data.columns.map((c) => h('th.num', c.n ?? c.i + 1)) : null);
  const body = data.rows.map((r, i) => h('tr', { style: r.self ? { outline: '1px solid var(--accent)' } : null },
    h('td.sticky-col.muted', i + 1),
    h('td.sticky-col', { style: { left: '36px' } }, teacher && r.user ? h('a', { href: '/students/' + r.user }, r.name) : r.self && r.attempt ? h('a', { href: '/solve/' + r.attempt }, r.name + ' (вы)') : r.name),
    h('td.num', r.status === 'none' ? '—' : h('b', r.fullExam ? `${r.secondary}` : `${r.primary}/${r.maxPrimary}`), r.fullExam ? h('div.muted.small', `${r.primary} перв.`) : null),
    h('td.num', r.status === 'finished' ? tag('сдано', 'ok') : r.status === 'active' ? tag('решает', 'warn') : tag('не начато')),
    teacher ? h('td.num', r.hints || r.rules ? `${r.hints || 0} / ${r.rules || 0}` : '—') : null,
    teacher ? h('td.num', r.duration != null ? `${r.duration} мин` : '—') : null,
    full ? data.columns.map((c, j) => { const cell = r.cells?.[j]; return h('td.num', cell ? h('span', { class: cellClass(cell), title: cell.hints || cell.rules ? `подсказок: ${cell.hints}, правил: ${cell.rules}` : '' }, cell.pending ? '?' : (cell.score == null ? (cell.answered ? '·' : '') : cell.score), cell.hints || cell.rules ? h('sup', { style: { color: 'var(--warn)' } }, '•') : null) : ''); }) : null,
  ));
  const avg = full ? h('tr', h('td.sticky-col'), h('td.sticky-col.muted', { style: { left: '36px' } }, 'Средний % по заданию'), h('td'), h('td'), teacher ? h('td') : null, teacher ? h('td') : null, data.avg.map((a) => h('td.num.muted', a == null ? '' : a + '%'))) : null;
  return h('div.table-wrap', h('table.table', h('thead', head), h('tbody', body, avg)));
}

export async function results({ params }) {
  const data = await api(`/variants/${params.id}/results`);
  return h('div',
    pageHead('Результаты: ' + data.title, `${pluralN(data.rows.length, 'участник', 'участника', 'участников')} · учитывается лучшая попытка` + (data.canManage ? '' : ' · имена других участников скрыты')),
    data.rows.length ? resultsTable(data, { teacher: data.canManage }) : empty('Пока никто не решал', 'Поделитесь ссылкой на вариант.'),
  );
}
