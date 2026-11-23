import { h, icon, api, store, subject, taskMeta, navigate, pageHead, DIFF, pluralN, empty } from '../core.js';
import { variantCard } from './variants.js';

export async function index() {
  const s = subject();
  const [counts, stats, trainings] = await Promise.all([
    api('/tasks/counts'),
    store.user ? api('/stats/me', { silent: true }).catch(() => null) : null,
    api('/variants?kind=training&limit=6'),
  ]);
  const byN = {};
  for (const r of counts.rows) byN[r.n] = (byN[r.n] || 0) + r.count;
  const st = Object.fromEntries((stats?.byN || []).map((b) => [b.n, b]));
  return h('div',
    pageHead('Тренировки', 'Выберите номер задания: решайте по типам и уровню, проверяйте каждое задание сразу и читайте разбор.',
      store.user ? h('a.btn.btn-ghost', { href: '/mistakes' }, icon('repeat', 16), 'Работа над ошибками') : null),
    h('div.num-grid', s.tasks.map((t) => {
      const b = st[t.n];
      const pct = b ? b.percent : null;
      return h('a.num-tile', { href: '/train/' + t.n },
        h('div.row-between', h('span.n', t.n), b?.mistakes?.open ? h('span.tag.tag-bad', { title: 'Открытые ошибки' }, b.mistakes.open) : null),
        h('span.t', t.title),
        pct != null ? h('div', { class: 'bar ' + (pct < 50 ? 'bad' : pct < 80 ? 'warn' : '') }, h('span', { style: { width: pct + '%' } })) : null,
        h('div.meta', h('span', pluralN(byN[t.n] || 0, 'задание', 'задания', 'заданий')), h('span', pct != null ? pct + '%' : t.max + ' б.')));
    })),
    h('section.section',
      h('h2.section-title', 'Готовые тренировки', h('a.small', { href: '/variants?kind=training' }, 'Все тренировки')),
      trainings.items.length ? h('div.grid.grid-auto', trainings.items.map(variantCard)) : empty('Тренировок пока нет', 'Учителя могут собрать свои в кабинете.')),
  );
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
  function draw() {
    typeChips.replaceChildren(...[['', 'Все типы'], ...meta.types].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (type === k ? ' on' : ''), onclick: () => { type = k; draw(); } }, l, h('span.muted.small', ' ' + countBy(k, diff)))));
    diffSeg.replaceChildren(...[[0, 'Любой'], [1, DIFF[1]], [2, DIFF[2]], [3, DIFF[3]]].map(([k, l]) => h('button', { type: 'button', class: diff === k ? 'on' : '', onclick: () => { diff = k; draw(); } }, l)));
    const a = countBy(type, diff);
    avail.textContent = a ? `Доступно ${pluralN(a, 'задание', 'задания', 'заданий')}` : 'С такими параметрами заданий пока нет';
    countSel.replaceChildren(...[3, 5, 10, 15, 20, 30].map((c) => h('option', { value: c, selected: c === count }, pluralN(c, 'задание', 'задания', 'заданий'))));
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
      h('a.btn.btn-ghost', { href: `/theory/zadanie-${n}` }, icon('book', 16), 'Теория')),
    h('div.grid', { style: { gridTemplateColumns: 'minmax(0,1fr) 320px', alignItems: 'start' }, class: 'grid train-layout' },
      h('div.card.stack',
        h('h2', 'Собрать тренировку'),
        h('div.field', h('span.label', 'Тип задания'), typeChips),
        h('div.field', h('span.label', 'Уровень'), diffSeg),
        h('div.field', h('span.label', 'Количество'), h('div.row', countSel, avail)),
        h('div.row.mt', h('button.btn.btn-primary.btn-lg', { type: 'button', onclick: start }, icon('play', 16), 'Решать'),
          mistakes.items.length ? h('button.btn.btn-ghost.btn-lg', { type: 'button', onclick: async () => { const r = await api('/attempts', { method: 'POST', body: { mistakes: { n } } }); navigate('/solve/' + r.attempt._id); } }, icon('repeat', 16), `Мои ошибки (${mistakes.items.length})`) : null),
        h('p.small.muted', 'В тренировке каждое задание проверяется сразу, а после проверки открывается разбор по каждому пропуску и правила.'),
      ),
      h('div.stack',
        b ? h('div.card.card-sm', h('div.kpi-label', 'Ваш результат по номеру'), h('div.kpi-value', b.percent + '%'), h('div.kpi-sub', `решено ${b.solved}, верно ${b.correct}`)) : null,
        h('div.card.card-sm', h('h3', 'Правила к заданию'), h('div.stack', { style: { gap: '4px' } }, (allRules.length ? allRules : rules).map((r) => h('a.small', { href: `/theory/${r.theory}#${r.anchor}` }, r.title)))),
      ),
    ),
    h('section.section',
      h('h2.section-title', 'Тренировки по заданию ' + n),
      trainings.items.length ? h('div.grid.grid-auto', trainings.items.map(variantCard)) : h('p.muted', 'Готовых тренировок по этому номеру пока нет — соберите свою выше.')),
  );
}
