import { reportReasons, reportStatuses } from '/shared/reports.js';
import { h, icon, api, store, navigate, pageHead, empty, tag, VIS, DIFF, fmtDateTime, pluralN, toast, isTeacher, copyText, confirmDialog, requireLogin, taskMeta, subject, select, promptDialog, pageLoading, animateIn } from '../core.js';
import { stripBody } from '/shared/dsl.js';

const preview = (t) => (stripBody(t.body || '').replace(/\{[^}]*\}/g, '..').replace(/\n/g, ' ').slice(0, 120) || t.instruction?.slice(0, 120) || (t.matching ? 'Соответствие' : ''));

export async function cabinet({ query }) {
  if (!requireLogin()) return h('div');
  if (!isTeacher()) {
    return h('div.empty', h('h2', 'Кабинет учителя'), h('p.muted', 'Переключите аккаунт в режим учителя в профиле, чтобы создавать задания, варианты, теорию и классы.'), h('a.btn.btn-primary', { href: '/me' }, 'Открыть профиль'));
  }
  let tab = query.tab || 'tasks';
  const body = h('div');
  const tabs = h('div.tabs');
  const T = [['tasks', 'Мои задания'], ['bank', 'Банк заданий'], ['variants', 'Мои варианты'], ['works', 'Работы'], ['theory', 'Моя теория'], ['reports', 'Сообщения об ошибках']];
  const drawTabs = () => tabs.replaceChildren(...T.map(([k, l]) => h('button', { type: 'button', class: tab === k ? 'on' : '', onclick: () => { tab = k; history.replaceState({}, '', '/teacher?tab=' + k); drawTabs(); load(); } }, l)));
  drawTabs();
  async function load() {
    body.replaceChildren(pageLoading());
    if (tab === 'tasks' || tab === 'bank') body.replaceChildren(await tasksTab(tab === 'tasks'));
    if (tab === 'variants') body.replaceChildren(await variantsTab());
    if (tab === 'works') body.replaceChildren(await worksTab());
    if (tab === 'theory') body.replaceChildren(await theoryTab());
    if (tab === 'reports') body.replaceChildren(await reportsTab());
    animateIn(body);
  }
  load();
  const cls = await api('/classes');
  return h('div',
    pageHead('Кабинет учителя', 'Задания, варианты, тренировки и теория. Выдавайте работы классам и смотрите результаты.',
      h('div.row', h('a.btn.btn-ghost', { href: '/teacher/tasks/new' }, icon('plus', 16), 'Задание'), h('a.btn.btn-primary', { href: '/teacher/variants/new' }, icon('plus', 16), 'Вариант'))),
    h('div.kpis.mb',
      h('a.kpi', { href: '/classes', style: { color: 'var(--text)' } }, h('div.kpi-label', 'Классы'), h('div.kpi-value', cls.teaching.length), h('div.kpi-sub', pluralN(cls.teaching.reduce((s, k) => s + k.students, 0), 'ученик', 'ученика', 'учеников'))),
      h('div.kpi', h('div.kpi-label', 'Как устроены задания'), h('div.kpi-sub', 'Текст пишется почти как в КИМ: «..» — пропуск, «(1)» — место запятой или Н/НН, «1)» — строка ответа.'), h('a.small', { href: '/teacher/tasks/new' }, 'Открыть редактор')),
    ),
    tabs, body,
  );
}

async function tasksTab(mine) {
  let n = '';
  const box = h('div');
  const s = subject();
  const load = async () => {
    const p = new URLSearchParams({ limit: 100 });
    if (mine) p.set('mine', '1');
    if (n) p.set('n', n);
    const { items, total } = await api('/tasks?' + p);
    box.replaceChildren(items.length ? h('div.stack',
      h('div.muted.small', `Найдено: ${total}`),
      ...items.map((t) => h('div.pick-row',
        h('div.pick-n', t.n),
        h('div', { style: { minWidth: 0 } }, h('div.pick-text', preview(t)), h('div.tags.mt', tag(DIFF[t.difficulty]), tag(taskMeta(t.n)?.types.find((x) => x[0] === t.type)?.[1] || t.type || '—'), tag(VIS[t.visibility], t.visibility === 'private' ? 'warn' : ''), !mine && t.author ? tag(t.author.name) : !mine ? tag('ruEGE', 'ok') : null)),
        h('div.row',
          t.canEdit ? h('a.btn.btn-ghost.btn-sm', { href: '/teacher/tasks/' + t._id }, icon('edit', 14), 'Изменить') : null,
          h('button.btn.btn-ghost.btn-sm', { type: 'button', title: 'Скопировать к себе и изменить', onclick: async () => { const r = await api(`/tasks/${t._id}/copy`, { method: 'POST' }); toast('Копия создана', 'ok'); navigate('/teacher/tasks/' + r.task._id); } }, icon('copy', 14), 'Копия'),
          t.canEdit && mine ? h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить', onclick: async () => { if (await confirmDialog('Удалить задание? Оно пропадёт из вариантов.', { ok: 'Удалить', danger: true })) { await api('/tasks/' + t._id, { method: 'DELETE' }); load(); } } }, icon('trash', 16)) : null),
      ))) : empty(mine ? 'Вы ещё не создали заданий' : 'Заданий нет', mine ? 'Создайте задание или скопируйте из банка.' : '', mine ? h('a.btn.btn-primary', { href: '/teacher/tasks/new' }, 'Создать задание') : null));
  };
  const nSel = select([['', 'Все номера'], ...s.tasks.map((t) => [t.n, `${t.n}. ${t.short}`])], '', { style: { maxWidth: '260px' }, onchange: (e) => { n = e.target.value; load(); } });
  await load();
  return h('div', h('div.row.mb', nSel), box);
}

async function variantsTab() {
  const { items } = await api('/variants/mine');
  if (!items.length) return empty('Вариантов пока нет', 'Соберите пробник или тренировку из банка и своих заданий.', h('a.btn.btn-primary', { href: '/teacher/variants/new' }, 'Создать вариант'));
  return h('div.stack', items.map((v) => h('div.card.card-sm.row-between',
    h('div', h('b', v.title), h('div.tags.mt', tag(v.kind === 'training' ? 'Тренировка' : 'Пробник', 'accent'), tag(pluralN(v.tasksCount, 'задание', 'задания', 'заданий')), tag(VIS[v.visibility], v.visibility === 'private' ? 'warn' : ''), tag('код ' + v.code), v.attemptsCount ? tag(`решали ${v.attemptsCount}`) : null)),
    h('div.row',
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => copyText(location.origin + '/v/' + v.code) }, icon('link', 14), 'Ссылка'),
      h('a.btn.btn-ghost.btn-sm', { href: '/results/variant/' + v._id }, icon('chart', 14), 'Результаты'),
      h('a.btn.btn-ghost.btn-sm', { href: '/teacher/variants/' + v._id }, icon('edit', 14), 'Изменить'),
      h('a.btn.btn-primary.btn-sm', { href: '/classes' }, 'Выдать классу')))));
}

async function worksTab() {
  const { teaching } = await api('/classes/assignments/mine');
  const mk = async () => {
    const [mine, pub] = await Promise.all([api('/variants/mine'), api('/variants?limit=48')]);
    const all = [...mine.items, ...pub.items.filter((v) => !mine.items.some((m) => m._id === v._id))];
    if (!all.length) { toast('Сначала создайте вариант или выберите готовый из каталога'); return; }
    const vSel = select(all.map((v) => [v._id, `${v.title} · ${v.tasksCount} зад.`]), all[0]._id);
    const title = h('input.input', { placeholder: 'По умолчанию — название варианта' });
    const deadline = h('input.input', { type: 'datetime-local' });
    const hints = h('input', { type: 'checkbox', checked: true });
    const rules = h('input', { type: 'checkbox', checked: true });
    const anon = h('input', { type: 'checkbox' });
    const table = select([['scores', 'Ученики видят баллы'], ['full', 'Видят полную таблицу по заданиям'], ['none', 'Таблица скрыта']], 'scores');
    const answers = select([['after_finish', 'После завершения'], ['after_deadline', 'После дедлайна'], ['never', 'Не показывать']], 'after_finish');
    modal({
      title: 'Новая работа по ссылке', wide: true,
      body: h('div.stack',
        h('label.field', h('span.label', 'Вариант или тренировка'), vSel, h('span.hint-text', 'Отправьте ученикам ссылку — класс не нужен, достаточно регистрации.')),
        h('div.grid.grid-2', h('label.field', h('span.label', 'Название работы'), title), h('label.field', h('span.label', 'Срок сдачи'), deadline)),
        h('div.grid.grid-2', h('label.field', h('span.label', 'Таблица результатов'), table), h('label.field', h('span.label', 'Ответы и разбор'), answers)),
        h('label.check', hints, 'Разрешить подсказки'),
        h('label.check', rules, 'Разрешить открывать правила'),
        h('label.check', anon, 'Скрыть имена в таблице для учеников')),
      actions: [{ label: 'Отмена' }, {
        label: 'Создать и скопировать ссылку', primary: true, onClick: async (e) => {
          const r = await api('/classes/assignments', { method: 'POST', body: { variant: vSel.value, title: title.value, deadline: deadline.value || undefined, settings: { allowHints: hints.checked, allowRules: rules.checked, anonymize: anon.checked, showTable: table.value, showAnswers: answers.value } } });
          const link = location.origin + '/work/' + r.assignment.link;
          await copyText(link);
          toast('Работа создана, ссылка скопирована', 'ok');
          history.replaceState({}, '', '/teacher?tab=works');
          location.reload();
        },
      }],
    });
  };
  return h('div',
    h('div.row-between.mb', h('p.muted.small', { style: { margin: 0 } }, 'Работы по ссылке не требуют класса: отправьте ссылку, ученики выполнят, а вы увидите таблицу результатов здесь и в «Результаты».'), h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: mk }, icon('plus', 14), 'Создать работу')),
    teaching.length ? h('div.card', { style: { padding: '4px 16px' } }, h('div.list', teaching.map((a) => {
      const late = a.deadline && new Date(a.deadline) < new Date();
      return h('div.list-item',
        h('div', h('b', a.title), h('div.muted.small', [a.class || 'по ссылке', pluralN(a.tasks || 0, 'задание', 'задания', 'заданий'), a.deadline ? 'до ' + fmtDateTime(a.deadline) : 'без срока'].filter(Boolean).join(' · ')),
          h('div.tags.mt', a.settings?.allowHints === false ? tag('без подсказок', 'warn') : null, a.settings?.allowRules === false ? tag('без правил', 'warn') : null, late ? tag('срок прошёл', 'bad') : null)),
        h('div.row',
          h('a.btn.btn-ghost.btn-sm', { href: '/results/assignment/' + a._id }, icon('chart', 14), 'Результаты'),
          a.link ? h('button.btn.btn-ghost.btn-sm', { type: 'button', title: 'Скопировать ссылку для учеников', onclick: () => copyText(location.origin + '/work/' + a.link) }, icon('link', 14), 'Ссылка') : null,
          h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить работу', title: 'Удалить работу', onclick: async () => { if (await confirmDialog(`Удалить работу «${a.title}»?`, { ok: 'Удалить', danger: true })) { await api('/classes/assignments/' + a._id, { method: 'DELETE' }); location.reload(); } } }, icon('trash', 16))));
    }))) : empty('Работ пока нет', 'Создайте работу по ссылке или выдайте вариант классу на странице «Классы».'),
  );
}

async function theoryTab() {
  const { items } = await api('/theory');
  const mine = items.filter((t) => t.author?._id === store.user._id);
  return h('div',
    h('div.row.mb', h('a.btn.btn-primary.btn-sm', { href: '/theory/new' }, icon('plus', 14), 'Новая статья'), h('span.muted.small', 'Или откройте любую статью ruEGE и нажмите «Создать свою версию».')),
    mine.length ? h('div.stack', mine.map((t) => h('div.card.card-sm.row-between', h('div', h('a', { href: '/theory/' + t.slug }, h('b', t.title)), h('div.tags.mt', tag(VIS[t.visibility]), t.n?.length ? tag('задание ' + t.n.join(', ')) : null)), h('a.btn.btn-ghost.btn-sm', { href: `/theory/${t.slug}/edit` }, icon('edit', 14), 'Изменить')))) : empty('Своей теории пока нет'));
}

export async function reportsTab(all = false) {
  const { items } = await api('/reports' + (all ? '?all=1' : ''));
  const st = { open: ['новое', 'warn'], working: ['в работе', 'warn'], resolved: ['исправлено', 'ok'], rejected: ['отклонено', ''] };
  if (!items.length) return empty('Сообщений нет', 'Сюда приходят сообщения учеников об ошибках в ваших заданиях.');
  return h('div.stack', items.map((r) => h('div.card.card-sm',
    h('div.row-between', h('div.row', tag(...st[r.status]), r.task ? h('a', { href: '/teacher/tasks/' + (r.task._id || r.task) }, `Задание ${r.task.n || ''}`) : r.theory ? h('a', { href: '/theory/' + r.theory }, 'Теория') : 'Общее'), h('span.muted.small', `${r.user?.name || r.user?.email || 'Гость'} · ${fmtDateTime(r.createdAt)}`)),
    r.reason ? h('p.small.muted', reportReasons[r.reason]) : null,
    h('p.mt', r.message),
    r.updates?.length ? h('details', h('summary', 'История статусов'),
      h('ul', r.updates.map((update) => h('li', fmtDateTime(update.at) + ' · ' + (reportStatuses[update.status] || update.status))))) : null,
    r.reply ? h('p.small.muted', 'Ответ: ' + r.reply) : null,
    h('div.row',
      r.status === 'open' ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async (event) => {
        const card = event.currentTarget.closest('.card');
        await api('/reports/' + r._id, { method: 'PATCH', body: { status: 'working' } });
        card.replaceWith(h('div.card.card-sm', 'Взято в работу'));
      } }, 'В работу') : null,
      h('button.btn.btn-ok.btn-sm', { type: 'button', onclick: async (e) => { await api('/reports/' + r._id, { method: 'PATCH', body: { status: 'resolved' } }); e.target.closest('.card').replaceWith(h('div.card.card-sm.muted', 'Отмечено как исправленное')); } }, 'Исправлено'),
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { const reply = await promptDialog({ title: 'Ответ', label: 'Комментарий', multiline: true, value: r.reply || '' }); if (reply != null) { await api('/reports/' + r._id, { method: 'PATCH', body: { reply } }); toast('Сохранено', 'ok'); } } }, 'Ответить'),
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async (e) => { await api('/reports/' + r._id, { method: 'PATCH', body: { status: 'rejected' } }); e.target.closest('.card').remove(); } }, 'Отклонить')),
  )));
}
