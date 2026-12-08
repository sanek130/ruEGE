import { event } from '../telemetry.js';
import { api, btnLoading, h, navigate, pageHead, store, subject } from '../core.js';
import { readLocal, writeLocal } from '../bookmarks.js';
import { examCards } from './exam-prep.js';
import { startStudy } from './bank.js';

const key = 'ruege:search-history';
const labels = { tasks: 'Задания', topics: 'Темы', theory: 'Теория', tests: 'Тесты', variants: 'Варианты', cards: 'Памятки' };
const normalize = (value) => String(value || '').toLowerCase().replace(/ё/g, 'е').trim();
const matches = (query, ...values) => query.split(/\s+/).every((part) => normalize(values.join(' ')).includes(part));

export async function page({ query }) {
  const raw = String(query.q || '').slice(0, 100).trim();
  const normalized = normalize(raw).replace(/^№\s*/, '');
  const category = Object.hasOwn(labels, query.type) ? query.type : '';
  const search = h('input.input', { type: 'search', value: raw, required: true, maxlength: 100, placeholder: 'Тема, правило или код задания' });
  const href = (value, type = '') => '/search?' + new URLSearchParams({ q: value, ...(type ? { type } : {}) });
  const history = readLocal(key, []);
  if (raw) event('search.use');
  if (raw) writeLocal(key, [raw, ...history.filter((term) => term !== raw)].slice(0, 8));
  let rows = [];
  let unavailable = false;
  if (normalized) {
    const byNumber = /^\d{1,2}$/.test(normalized);
    const taskParams = new URLSearchParams({ limit: 12, ...(byNumber ? { n: normalized } : { q: raw }) });
    const [taskResult, variantResult, theoryResult] = await Promise.allSettled([
      api('/tasks/study?' + taskParams, { silent: true }),
      api('/variants?' + new URLSearchParams({ q: raw, limit: 8 }), { silent: true }),
      api('/theory', { silent: true }),
    ]);
    const result = (response) => response.status === 'fulfilled' ? response.value.items : [];
    unavailable = [taskResult, variantResult, theoryResult].some((response) => response.status === 'rejected');
    const topics = subject().tasks.filter((topic) => byNumber ? String(topic.n) === normalized :
      matches(normalized, topic.title, ...topic.types.map(([, label]) => label)));
    rows = [
      ...result(taskResult).map((task) => ({ type: 'tasks', id: task._id, title: `№${task.n}. ${task.instruction?.slice(0, 150) || task.sourceId || 'Задание'}` })),
      ...topics.flatMap((topic) => [
        { type: 'topics', title: topic.title, href: '/train/' + topic.n },
        { type: 'tests', title: 'Проверь теорию · ' + topic.title, href: '/theory-test?n=' + topic.n },
      ]),
      ...result(theoryResult).filter((entry) => matches(normalized, entry.title, entry.summary, ...(entry.n || []))).slice(0, 10)
        .map((entry) => ({ type: 'theory', title: entry.title, href: '/theory/' + entry.slug })),
      ...Object.values(store.ruleMap).filter((rule) => byNumber ? String(rule.n) === normalized : matches(normalized, rule.title, rule.text))
        .slice(0, 10).map((rule) => ({ type: 'theory', title: rule.title, href: '/theory/' + rule.theory + '#' + rule.anchor })),
      ...result(variantResult).map((entry) => ({ type: 'variants', title: entry.title, href: '/v/' + entry.code })),
      ...examCards.flatMap(([title, text], index) => matches(normalized, title, text) ?
        [{ type: 'cards', title, href: '/exam-prep?card=' + index }] : []),
    ];
  }
  const visible = category ? rows.filter((entry) => entry.type === category) : rows;
  return h('div.study-flow.stack', pageHead('Поиск по ruEGE', 'Задания, правила, варианты и памятки'),
    h('form.row', { onsubmit: (event) => { event.preventDefault(); navigate(href(search.value, category)); } },
      h('label.field', h('span.label', 'Запрос'), search), h('button.btn.btn-primary', { type: 'submit' }, 'Найти')),
    raw ? h('div.chips', [['', 'Все'], ...Object.entries(labels)].map(([value, name]) =>
      h('a.chip', { href: href(raw, value), 'aria-current': value === category ? 'page' : undefined }, name))) : null,
    unavailable ? h('p.muted', 'Часть источников сейчас недоступна.') : null,
    raw ? h('div.stack', visible.length ? visible.map((entry) => h('article.card.row-between',
      h('div', h('small.muted', labels[entry.type]), h('h3', entry.title)),
      entry.id ? h('button.btn.btn-primary', { type: 'button', onclick: (event) =>
        btnLoading(event.currentTarget, () => startStudy({ task: entry.id })) }, 'Решить') :
        h('a.btn.btn-ghost', { href: entry.href }, 'Открыть'))) : h('p.muted', 'Ничего не найдено. Попробуйте другой запрос или выберите тему.')) :
      history.length ? h('div.chips', history.map((term) => h('a.chip', { href: href(term) }, term))) : null);
}
