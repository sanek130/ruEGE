import { api, btnLoading, confirmDialog, fmtDateTime, h, taskMeta } from '../core.js';

export function inventory() {
  const list = h('div.stack', h('p', 'Загрузка…'));
  const filter = h('select.input', null, [['', 'Все задания'], ['key', 'Проблема с ключом'], ['explanation', 'Без объяснения'], ['hidden', 'Скрытые']].map(([value, name]) =>
    h('option', { value }, name)));
  const number = h('input.input', { type: 'number', min: 1, max: 27 });
  let page = 0, revision = 0;
  async function load() {
    const current = ++revision;
    const { items, total } = await api('/admin-tools/tasks?' + new URLSearchParams({ problem: filter.value, n: number.value, page }));
    if (current !== revision) return;
    list.replaceChildren(h('p', `Найдено: ${total}`),
      items.map((task) => h('details.card', h('summary', `№${task.n}. ${task.sourceId || taskMeta(task.n)?.title || task.type}`),
        h('div.stack.mt', h('p', task.instruction), h('p.admin-task-body', task.body), h('p', 'Ключ: ' + (task.answer || 'нет')),
          task.explanation ? h('p', task.explanation) : h('p.muted', 'Нет объяснения'),
          h('p.small.muted', task.official ? 'Каталог репозитория' : 'Авторское задание · ' + task.visibility),
          task.visibility !== 'private' && !task.official ? h('div.row', h('button.btn.btn-ghost', { type: 'button', onclick: (event) =>
            btnLoading(event.currentTarget, async () => {
              if (!(await confirmDialog('Скрыть задание из публичного банка?', { ok: 'Скрыть' }))) return;
              await api('/admin-tools/tasks/' + task._id + '/visibility', { method: 'PATCH', body: { visibility: 'private' } });
              await load();
            }) }, 'Скрыть')) : null))),
      h('div.row',
        h('button.btn.btn-ghost', { type: 'button', disabled: page <= 0, onclick: () => { page--; load(); } }, 'Назад'),
        h('button.btn.btn-ghost', { type: 'button', disabled: (page + 1) * 20 >= total, onclick: () => { page++; load(); } }, 'Далее')));
  }
  for (const control of [filter, number]) control.addEventListener('change', () => { page = 0; load(); });
  load();
  return h('div.stack', h('div.row',
    h('label.field', h('span.label', 'Состояние'), filter), h('label.field', h('span.label', 'Номер ЕГЭ'), number)), list);
}

export function importTasks() {
  const input = h('textarea.input', { rows: 10, placeholder: '[{ "n": 4, "type": "mix", "difficulty": 1, "answerType": "digits", "instruction": "…", "body": "…", "answer": "1", "explanation": "…" }]' });
  const output = h('div.stack', { 'aria-live': 'polite' });
  const importButton = h('button.btn.btn-primary', { type: 'button', disabled: true });
  let snapshot = null;
  const preview = h('button.btn.btn-ghost', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, async () => {
    importButton.disabled = true;
    const value = input.value;
    let tasks;
    try { tasks = JSON.parse(value); } catch { output.textContent = 'Проверьте синтаксис JSON.'; return; }
    const { rows } = await api('/admin-tools/import/tasks', { method: 'POST', body: { tasks } });
    if (value !== input.value) return;
    snapshot = tasks;
    importButton.disabled = !rows.some((row) => row.status === 'ready') || rows.some((row) => row.status === 'invalid');
    output.replaceChildren(h('ol', rows.map((row) => h('li',
      `Строка ${row.row}. ${row.status === 'ready' ? 'Готово: ' + row.task.instruction : row.message}`))));
  }) }, 'Предпросмотр');
  importButton.textContent = 'Импортировать';
  importButton.addEventListener('click', (event) => btnLoading(event.currentTarget, async () => {
    if (!snapshot) return;
    const { created, skipped } = await api('/admin-tools/import/tasks', { method: 'POST', body: { tasks: snapshot, commit: true } });
    output.textContent = `Добавлено: ${created}. Пропущено: ${skipped}.`;
    importButton.disabled = true;
    snapshot = null;
  }));
  input.addEventListener('input', () => { importButton.disabled = true; snapshot = null; });
  return h('section.card.stack', h('h2', 'Импорт заданий'), h('p', 'Вставьте массив JSON. Новые задания сохраняются скрытыми для проверки.'),
    h('label.field', h('span.label', 'JSON заданий'), input), h('div.row', preview, importButton), output);
}

export async function log() {
  const { items } = await api('/admin-tools/log');
  return h('section.card.stack', h('h2', 'Журнал действий'), items.length ? h('ul', items.map((entry) => h('li',
    fmtDateTime(entry.createdAt) + ' · ' + entry.action + ' · ' + JSON.stringify(entry.details || {})))) : h('p.muted', 'Записей пока нет.'));
}

export async function analytics() {
  const result = await api('/admin-tools/analytics');
  return h('section.card.stack', h('h2', 'За последние семь дней'), h('dl',
    h('dt', 'Активные пользователи'), h('dd', result.active),
    h('dt', 'Новые аккаунты'), h('dd', result.created),
    h('dt', 'Начато тренировок и вариантов'), h('dd', result.attempts),
    h('dt', 'Из них завершено'), h('dd', result.finished)));
}

export function productAnalytics() {
  const options = (values) => h('select.input', null, values.map(([value, text]) => h('option', { value }, text)));
  const period = options([[7, '7 дней'], [14, '14 дней'], [30, '30 дней']]);
  const segment = options([['', 'Все'], ['registered', 'С аккаунтом'], ['guest', 'Гости']]);
  const n = h('input.input', { type: 'number', min: 1, max: 27 });
  const view = h('div.stack', h('p', 'Загрузка…'));
  let current = 0;
  async function load() {
    const id = ++current;
    const { days, attempts, usage, traffic, repeatCards, experiment } = await api('/analytics/dashboard?' +
      new URLSearchParams({ days: period.value, segment: segment.value, n: n.value }));
    if (id !== current) return;
    const stay = h('input', { type: 'checkbox', checked: experiment.active, onchange: async (change) => {
      const control = change.currentTarget;
      const active = control.checked;
      control.disabled = true;
      try {
        await api('/analytics/experiment', { method: 'PUT', body: { active } });
        await load();
      } catch {
        control.checked = !active;
        control.disabled = false;
      }
    } });
    const display = (row) => row.seen ? `${row.converted} из ${row.seen} (${Math.round(100 * row.converted / row.seen)}%)` : 'нет показов';
    const summary = traffic.reduce((acc, entry) => {
      acc[entry._id.event] = (acc[entry._id.event] || 0) + entry.count;
      return acc;
    }, {});
    const names = { 'home.view': 'Просмотры главной', 'home.cta': 'Нажатия кнопки тренировки', 'trainer.filters': 'Запуски с фильтрами',
      'search.use': 'Использование поиска', 'onboarding.finish': 'Завершение онбординга', 'essay.save': 'Сохранение сочинения' };
    view.replaceChildren(
      h('section.card.stack', h('h2', 'Попытки за ' + days + ' дн.'),
        attempts.length ? h('ul', attempts.map((entry) => h('li',
          `${entry._id.mode || entry._id.kind}: завершено ${entry.completed} из ${entry.started} · в среднем ${Math.round(entry.count / entry.started)} заданий`))) : h('p.muted', 'Попыток за период нет'),
        usage.length ? h('details', h('summary', 'Точность по номерам'), h('ul', usage.map((row) => h('li', `№${row._id} · ${row.correct} из ${row.checked}`)))) : null),
      h('section.card.stack', h('h2', 'События с согласия пользователя'),
        h('p.small.muted', 'Уникальные действия в браузере за день. Фильтры номера и сегмента применяются к попыткам.'),
        Object.keys(summary).length ? h('ul', Object.entries(summary).map(([name, count]) => h('li', `${names[name] || name}: ${count}`))) : h('p.muted', 'Событий за период нет'),
        h('p.small.muted', `Карточек с повторной ошибкой за период: ${repeatCards}. Метрика не разбита по сегментам.`)),
      h('section.card.stack', h('h2', 'Эксперимент с кнопкой на главной'),
        h('label.row', stay, 'Показывать два текста кнопки пользователям, которые дали согласие'),
        h('p', 'Начать тренировку: ' + display(experiment.a)),
        h('p', 'Выбрать задания: ' + display(experiment.b)),
        h('p.small.muted', experiment.result ? (experiment.result.significant95 ? 'В текущей выборке разница значима на уровне 95%.' :
          'В текущей выборке разница незначима на уровне 95%.') : 'Для расчёта значимости пока недостаточно данных.')));
  }
  for (const control of [period, segment, n]) control.addEventListener('change', load);
  load();
  return h('div.stack', h('div.row', h('label.field', h('span.label', 'Период'), period),
    h('label.field', h('span.label', 'Сегмент'), segment), h('label.field', h('span.label', 'Номер ЕГЭ'), n)), view);
}
