import { event } from '../telemetry.js';
import { api, btnLoading, h, navigate, pageHead, store, subject, taskMeta } from '../core.js';

export async function page({ query = {} } = {}) {
  const { topics } = await api('/tasks/study?limit=1');
  const number = h('select.input', null, h('option', { value: '' }, 'Все темы'),
    subject().tasks.filter((task) => task.answer !== 'essay').map((task) =>
      h('option', { value: task.n }, `№${task.n}. ${task.title}`)));
  number.value = String(query.n || '');
  const select = (options) => h('select.input', null, options.map(([value, label]) => h('option', { value }, label)));
  const topic = select([['', 'Все темы банка'], ...topics.map((value) => [value, value])]);
  const difficulty = select([['', 'Любая'], [1, 'Лёгкая'], [2, 'Средняя'], [3, 'Сложная']]);
  const format = select([['', 'Любой'], ['single', 'Один вариант'], ['multiple', 'Несколько вариантов'], ['short', 'Краткий ответ'], ['matching', 'Соответствие']]);
  const type = select([['', 'Любой']]);
  const refreshTypes = () => type.replaceChildren(h('option', { value: '' }, 'Любой'),
    ...(taskMeta(Number(number.value))?.types || []).map(([value, label]) => h('option', { value }, label)));
  refreshTypes();
  number.addEventListener('change', refreshTypes);
  const mode = h('select.input', null,
    h('option', { value: 'mixed' }, 'Все задания'),
    h('option', { value: 'new' }, 'Только новые'),
    h('option', { value: 'wrong' }, 'Мои ошибки'), h('option', { value: 'saved' }, 'Избранное'));
  const count = h('select.input', null, [5, 10, 15, 20, 30].map((value) =>
    h('option', { value, selected: value === 10 }, value)));
  const timer = h('select.input', null, [0, 5, 10, 15, 20, 25, 30].map((value) =>
    h('option', { value }, value ? `${value} мин` : 'Без таймера')));
  const start = h('button.btn.btn-primary', { type: 'submit' }, 'Собрать тренировку');
  const error = h('p.small', { role: 'status' });
  const total = h('p.small', { role: 'status' });
  const filters = () => ({ n: number.value, topic: topic.value, type: type.value,
    difficulty: difficulty.value, format: format.value, status: mode.value === 'mixed' ? '' : mode.value });
  let revision = 0;
  async function preview() {
    const current = ++revision;
    start.disabled = true;
    total.textContent = 'Считаем задания…';
    try {
      const selection = await api('/tasks/study?' + new URLSearchParams({ ...filters(), material: 'key', limit: '1' }), { silent: true });
      if (current !== revision) return;
      total.textContent = selection.total ? `Найдено заданий: ${selection.total}` : 'По этим фильтрам заданий пока нет. Попробуйте убрать часть фильтров.';
      start.disabled = !selection.total;
    } catch {
      if (current === revision) total.textContent = 'Не удалось посчитать задания. Измените фильтр, чтобы повторить запрос.';
    }
  }
  const form = h('form.card.stack', { onchange: preview, onreset: () => setTimeout(() => { refreshTypes(); preview(); }, 0), onsubmit: (event) => {
    event.preventDefault();
    if (start.disabled) return;
    btnLoading(start, async () => {
      event('trainer.filters');
      error.textContent = '';
      try {
        const { attempt } = await api('/attempts', { method: 'POST', silent: true, body: {
          training: { bank: true, gradedOnly: true, ...filters(), count: Number(count.value), timeLimit: Number(timer.value) },
        } });
        try { localStorage.setItem('ruege:trainer:last', attempt._id); } catch { /* browser storage unavailable */ }
        navigate('/solve/' + attempt._id + '?from=/trainer');
      } catch (failure) {
        error.textContent = failure.message;
      }
    });
  } },
  h('div.grid.grid-2',
    h('label.field', h('span.label', 'Номер ЕГЭ'), number),
    h('label.field', h('span.label', 'Тема банка'), topic),
    h('label.field', h('span.label', 'Подтип'), type),
    h('label.field', h('span.label', 'Сложность'), difficulty),
    h('label.field', h('span.label', 'Формат'), format)),
  h('label.field', h('span.label', 'Режим'), mode),
  h('label.field', h('span.label', 'Количество заданий'), count),
  h('label.field', h('span.label', 'Таймер'), timer),
  h('div.row', start, h('button.btn.btn-ghost', { type: 'reset' }, 'Сбросить фильтры')), total, error);
  preview();
  let last = '', position = '0';
  try {
    last = localStorage.getItem('ruege:trainer:last') || '';
    position = localStorage.getItem('ruege:trainer:position:' + last) || '0';
  } catch { /* browser storage unavailable */ }
  return h('div.study-flow', pageHead('Тренажёр', 'Выберите тему и решайте задания подряд',
    /^[\da-f]{24}$/i.test(last) ? h('a.btn.btn-ghost', { href: '/solve/' + last + '?' + new URLSearchParams({ from: '/trainer', i: position }) }, 'Открыть последнюю тренировку') : null),
  form, store.user ? null : h('p.muted.mt', 'Войдите, чтобы видеть статистику в своём профиле.'));
}
