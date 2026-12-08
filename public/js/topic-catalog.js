import { h, icon, subject, pluralN } from './core.js';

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

