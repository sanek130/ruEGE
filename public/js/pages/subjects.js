import { h, icon, pageHead, store } from '../core.js';

export function subjectCatalog() {
  const active = store.meta.subjects;
  const planned = store.meta.upcoming;
  return h('div',
    h('section.subject-group', h('h2', 'Доступные предметы'),
      h('div.subject-catalog', active.map((item) => h('a.subject-entry.subject-entry-active', { href: item.slug === 'russian' ? '/train' : '/subjects/' + item.slug },
        h('span.subject-initial', item.slug === 'russian' ? 'Аа' : item.title.slice(0, 1)),
        h('span.subject-entry-name', h('strong', item.title), h('small', item.tasks.length + ' номеров в банке')),
        icon('chevronR', 16))))),
    h('section.subject-group', h('h2', 'В планах'),
      h('div.subject-catalog', planned.map((item) => h('article.subject-entry',
        h('span.subject-initial', item.icon),
        h('span.subject-entry-name', h('strong', item.title), item.detail ? h('small', item.detail) : null),
        h('span.subject-later', 'Позже'))))));
}

export function page() {
  return h('div', pageHead('Предметы ЕГЭ', 'Выберите предмет для подготовки'), subjectCatalog());
}
