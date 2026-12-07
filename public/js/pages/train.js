import { h, icon, api, store, subject, taskMeta, navigate, pageHead, DIFF, pluralN, empty } from '../core.js';
import { quickStudy } from './bank.js';
import { variantCard } from './variants.js';

const groups = [
  ['Все', 1, 27], ['Текст и речь', 1, 3], ['Нормы языка', 4, 8],
  ['Орфография', 9, 15], ['Пунктуация', 16, 21], ['Анализ текста', 22, 27],
];

export function topicCatalog(rows, stats = []) {
  const counts = {};
  for (const r of rows) counts[r.n] = (counts[r.n] || 0) + r.count;
  const byN = Object.fromEntries(stats.map((b) => [b.n, b]));
  const grid = h('div.workspace-topic-grid');
  let group = 0;
  const input = h('input.input', { type: 'search', placeholder: 'Тема или номер', 'aria-label': 'Поиск по номерам и темам', oninput: () => draw() });
  const filters = h('div.workspace-filters', { 'aria-label': 'Темы' }, groups.map(([label], i) => h('button', {
    type: 'button', 'aria-pressed': String(i === 0),
    onclick: () => { group = i; [...filters.children].forEach((el, j) => el.setAttribute('aria-pressed', String(j === i))); draw(); },
  }, label)));
  function draw() {
    const [, from, to] = groups[group];
    const search = input.value.toLowerCase().trim().replace(/^№\s*/, '');
    const found = subject().tasks.filter((t) => t.n >= from && t.n <= to
      && (!search || (/^\d+$/.test(search) ? String(t.n) === search : t.title.toLowerCase().includes(search))));
    grid.replaceChildren(...(found.length ? found.map((t) => h('a.workspace-topic', { href: '/train/' + t.n },
      h('div.workspace-topic-top', h('span', String(t.n).padStart(2, '0')), icon('chevronR', 14)),
      h('strong', t.title), h('small', pluralN(counts[t.n] || 0, 'задание', 'задания', 'заданий'),
        byN[t.n] ? h('span', byN[t.n].percent + '%') : null))) : [h('p.muted', 'По этому запросу тем нет.')]));
  }
  draw();
  return h('div', h('div.workspace-filterbar', filters, input), grid);
}

export async function index() {
  const [counts, stats] = await Promise.all([
    api('/tasks/counts'),
    store.user ? api('/stats/me', { silent: true }).catch(() => null) : null,
  ]);
  return h('div', pageHead('Тренировка', 'Все задания по русскому языку',
    h('div.row', h('a.btn.btn-ghost', { href: '/mistakes' }, icon('repeat', 16), 'Работа над ошибками'),
      h('a.btn.btn-primary', { href: '/bank' }, 'Банк заданий'))),
    quickStudy(), topicCatalog(counts.rows, stats?.byN));
}

export async function byNumber({ params }) {
  const n = Number(params.n);
  const meta = taskMeta(n);
  if (!meta) throw Object.assign(new Error('Такого номера нет'), { status: 404 });
  const [counts, trainings, stats, mistakes] = await Promise.all([
    api('/tasks/counts'),
    api(`/variants?kind=training&n=${n}&limit=12`),
    store.user ? api('/stats/me', { silent: true }).catch(() => null) : null,
    store.user ? api(`/stats/mistakes?n=${n}&status=open`, { silent: true }).catch(() => ({ items: [] })) : { items: [] },
  ]);
  const rows = counts.rows.filter((r) => r.n === n);
  const total = rows.reduce((s, r) => s + r.count, 0);
  let type = '', diff = 0, count = Math.min(10, Math.max(1, total));
  const countBy = (t, d) => rows.filter((r) => (!t || r.type === t) && (!d || r.difficulty === d)).reduce((s, r) => s + r.count, 0);

  const typeChips = h('div.chips');
  const diffSeg = h('div.seg');
  const countSel = h('select.input', { style: { maxWidth: '140px' }, onchange: (e) => { count = Number(e.target.value); } });
  const avail = h('span.muted.small');
  const startButton = h('button.btn.btn-primary.btn-lg', { type: 'button', onclick: () => start() }, icon('play', 16), 'Решать');
  function draw() {
    typeChips.replaceChildren(...[['', 'Все типы'], ...meta.types].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (type === k ? ' on' : ''), onclick: () => { type = k; draw(); } }, l, h('span.muted.small', ' ' + countBy(k, diff)))));
    diffSeg.replaceChildren(...[[0, 'Любой'], [1, DIFF[1]], [2, DIFF[2]], [3, DIFF[3]]].map(([k, l]) => h('button', { type: 'button', class: diff === k ? 'on' : '', onclick: () => { diff = k; draw(); } }, l)));
    const a = countBy(type, diff);
    startButton.disabled = !a;
    const quantities = [...new Set([1, 3, 5, 10, 15, 20, 30, Math.min(30, a)].filter((quantity) => quantity > 0 && quantity <= a))].sort((a, b) => a - b);
    if (!quantities.includes(count)) count = quantities.at(-1) || 1;
    avail.textContent = a ? `Доступно ${pluralN(a, 'задание', 'задания', 'заданий')}` : 'С такими параметрами заданий пока нет';
    countSel.replaceChildren(...quantities.map((c) => h('option', { value: c, selected: c === count }, pluralN(c, 'задание', 'задания', 'заданий'))));
  }
  draw();
  const start = async () => {
    const r = await api('/attempts', { method: 'POST', body: { training: { n, type: type || undefined, difficulty: diff || undefined, count } } });
    navigate('/solve/' + r.attempt._id);
  };
  const b = stats?.byN?.find((x) => x.n === n);
  const rules = (meta.rules || []).map((k) => store.ruleMap[k]).filter(Boolean);
  const allRules = Object.values(store.ruleMap).filter((r) => r.n === n);

  return h('div',
    h('a.link-btn.mb', { href: '/train' }, icon('chevronL', 15), 'Все номера'),
    pageHead(`Задание ${n}. ${meta.title}`, `${meta.max} ${meta.max === 1 ? 'балл' : meta.max < 5 ? 'балла' : 'баллов'} на экзамене · ${pluralN(total, 'задание', 'задания', 'заданий')} в банке`,
      h('div.row', h('a.btn.btn-ghost', { href: `/theory/zadanie-${n}` }, icon('book', 16), 'Теория'),
        h('a.btn.btn-primary', { href: '/bank?n=' + n }, 'Фильтры банка'))),
    h('div.grid', { style: { gridTemplateColumns: 'minmax(0,1fr) 320px', alignItems: 'start' }, class: 'grid train-layout' },
      h('div.card.stack',
        h('h2', 'Собрать тренировку'),
        h('div.field', h('span.label', 'Тип задания'), typeChips),
        h('div.field', h('span.label', 'Уровень'), diffSeg),
        h('div.field', h('span.label', 'Количество'), h('div.row', countSel, avail)),
        h('div.row.mt', startButton,
          mistakes.items.length ? h('button.btn.btn-ghost.btn-lg', { type: 'button', onclick: async () => { const r = await api('/attempts', { method: 'POST', body: { mistakes: { n } } }); navigate('/solve/' + r.attempt._id); } }, icon('repeat', 16), `Мои ошибки (${mistakes.items.length})`) : null),
        h('p.small.muted', 'В тренировке каждое задание проверяется сразу, а после проверки открывается разбор по каждому пропуску и правила.'),
      ),
      h('div.stack',
        b ? h('div.card.card-sm', h('div.kpi-label', 'Ваш результат по номеру'), h('div.kpi-value', b.percent + '%'), h('div.kpi-sub', `решено ${b.solved}, верно ${b.correct}`)) : null,
        h('div.card.card-sm', h('h3', 'Правила к заданию'), h('div.row.mb', h('a.chip', { href: '/drill/' + n }, 'Проверить правила'), h('a.chip', { href: '/practice/' + n }, 'Короткая практика')), h('div.stack', { style: { gap: '4px' } }, (allRules.length ? allRules : rules).map((r) => h('a.small', { href: `/theory/${r.theory}#${r.anchor}` }, r.title)))),
      ),
    ),
    h('section.section',
      h('h2.section-title', 'Тренировки по заданию ' + n),
      trainings.items.length ? h('div.grid.grid-auto', trainings.items.map(variantCard)) : h('p.muted', 'Готовых тренировок по этому номеру пока нет — соберите свою выше.')),
  );
}
