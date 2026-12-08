import { api, btnLoading, confirmDialog, h, pageHead, taskMeta, toast } from '../core.js';
import { clearContent, contentBookmarks, readLocal, removeContent, writeLocal } from '../bookmarks.js';
import { examCards } from './exam-prep.js';
import { startStudy } from './bank.js';

const notesKey = 'ruege:notes:saved';
const examKey = 'ruege:exam-prep:saved';
const labels = { task: 'Задания', note: 'Конспекты', topic: 'Темы', test: 'Тесты', variant: 'Варианты', card: 'Памятки' };

export async function page() {
  const filter = h('select.input', null, h('option', { value: '' }, 'Все типы'),
    Object.entries(labels).map(([value, name]) => h('option', { value }, name)));
  const search = h('input.input', { type: 'search', placeholder: 'Название или код' });
  const list = h('div.stack');
  const train = h('button.btn.btn-primary', { type: 'button', onclick: (event) =>
    btnLoading(event.currentTarget, () => startStudy({ training: { bank: true, gradedOnly: true, status: 'saved', count: 15 } })) },
  'Решать избранные задания');
  let tasks = [];
  let total = 0;
  async function load() {
    const found = [];
    let page = 0;
    do {
      const result = await api('/tasks/study?' + new URLSearchParams({ status: 'saved', page: page++, limit: 50 }));
      found.push(...result.items);
      total = result.total;
      if (!result.items.length) break;
    } while (found.length < total);
    tasks = found;
    train.disabled = !tasks.some((task) => task.hasAnswer);
    draw();
  }
  function draw() {
    const localEntries = [
      ...contentBookmarks(),
      ...readLocal(notesKey, []).map((n) => ({ type: 'note', title: 'Краткий конспект · ' + taskMeta(n)?.title, href: '/quick-notes?n=' + n, storage: notesKey, id: n })),
      ...readLocal(examKey, []).filter((id) => examCards[id]).map((id) => ({ type: 'card', title: examCards[id][0], href: '/exam-prep?card=' + id, storage: examKey, id })),
    ];
    const entries = [...tasks.map((task) => ({ type: 'task', id: task._id,
      title: [task.sourceId || '№' + task.n, task.instruction || taskMeta(task.n)?.title].join(' · ') })), ...localEntries];
    const query = search.value.toLowerCase().trim();
    const shown = entries.filter((entry) => (!filter.value || filter.value === entry.type) &&
      (!query || entry.title?.toLowerCase().includes(query)));
    list.replaceChildren(...(shown.length ? shown.map((entry) => h('article.card.stack',
      h('small.muted', labels[entry.type]),
      h('h3', entry.title),
      h('div.row', entry.type === 'task' ? h('button.btn.btn-primary', { type: 'button', onclick: (event) =>
        btnLoading(event.currentTarget, () => startStudy({ task: entry.id })) }, 'Решить') :
        h('a.btn.btn-ghost', { href: entry.href }, 'Открыть'),
      h('button.btn.btn-ghost', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, async () => {
        if (entry.type === 'task') {
          await api('/tasks/' + entry.id + '/saved', { method: 'PUT', body: { saved: false } });
          await load();
        } else {
          const saved = entry.storage ? writeLocal(entry.storage, readLocal(entry.storage, []).filter((id) => id !== entry.id)) : removeContent(entry.href);
          if (!saved) toast('Не удалось удалить закладку', 'warn');
          draw();
        }
      }) }, 'Убрать')))) : [h('p.muted', 'Закладок по этим фильтрам нет')]));
  }
  search.addEventListener('input', draw);
  filter.addEventListener('change', draw);
  await load();
  return h('div.study-flow.stack', pageHead('Закладки', 'Сохранённые задания и материалы'),
    h('div.row',
      train,
      h('button.btn.btn-ghost', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, async () => {
        if (!(await confirmDialog('Удалить все сохранённые задания и материалы?', { ok: 'Очистить' }))) return;
        await api('/tasks/saved', { method: 'DELETE' });
        if (![clearContent(), writeLocal(notesKey, []), writeLocal(examKey, [])].every(Boolean)) toast('Часть локальных закладок удалить не удалось', 'warn');
        await load();
      }) }, 'Очистить все закладки')),
    h('div.row', h('label.field', h('span.label', 'Поиск'), search), h('label.field', h('span.label', 'Тип'), filter)), list);
}
