import { h, icon, api, store, navigate, pageHead, empty, tag, fmtDate, fmtDateTime, pluralN, toast, isTeacher, copyText, modal, confirmDialog, requireLogin, select, promptDialog } from '../core.js';
import { resultsTable } from './variants.js';

export async function list() {
  if (!requireLogin('Классы доступны после входа')) return h('div');
  const [data, as, ann] = await Promise.all([api('/classes'), api('/classes/assignments/mine'), api('/classes/announcements/mine', { silent: true }).catch(() => ({ items: [] }))]);
  const code = h('input.input', { placeholder: 'Код класса, например DEMO11', style: { textTransform: 'uppercase', maxWidth: '260px' } });
  const join = async () => { if (!code.value.trim()) return; const r = await api('/classes/join', { method: 'POST', body: { code: code.value } }); toast('Вы в классе «' + r.class.name + '»', 'ok'); navigate('/classes/' + r.class._id); };
  const create = async () => {
    const name = await promptDialog({ title: 'Новый класс', label: 'Название', placeholder: '11 «Б» · русский', ok: 'Создать' });
    if (!name) return;
    const r = await api('/classes', { method: 'POST', body: { name } });
    navigate('/classes/' + r.class._id);
  };
  const pending = as.assigned.filter((a) => !a.my || a.my.status !== 'finished');
  return h('div',
    pageHead('Классы', 'Учитель выдаёт работы, ученики выполняют их и видят таблицу класса.', isTeacher() ? h('button.btn.btn-primary', { type: 'button', onclick: create }, icon('plus', 16), 'Создать класс') : null),
    h('div.card.mb', h('b', 'Вступить в класс'), h('p.small.muted', 'Код выдаёт учитель.'), h('form.row', { onsubmit: (e) => { e.preventDefault(); join(); } }, code, h('button.btn.btn-primary', { type: 'submit' }, 'Вступить'))),
    ann.items.length ? h('div.section', h('h2.section-title', 'От классного руководителя'), announcementsList(ann.items)) : null,
    pending.length ? h('div.section', h('h2.section-title', 'Нужно выполнить'), assignmentsList(pending)) : null,
    data.teaching.length ? h('div.section', h('h2.section-title', 'Мои классы'), h('div.grid.grid-auto', data.teaching.map((k) => h('a.card.card-sm', { href: '/classes/' + k._id, style: { color: 'var(--text)' } }, h('div.card-title', k.name), h('div.muted.small', pluralN(k.students, 'ученик', 'ученика', 'учеников') + ' · код ' + k.code))))) : null,
    data.joined.length ? h('div.section', h('h2.section-title', 'Я учусь'), h('div.grid.grid-auto', data.joined.map((k) => h('a.card.card-sm', { href: '/classes/' + k._id, style: { color: 'var(--text)' } }, h('div.card-title', k.name), h('div.muted.small', 'Учитель: ' + k.teacher))))) : null,
    !data.teaching.length && !data.joined.length ? empty('Вы пока не в классе', isTeacher() ? 'Создайте класс и отправьте ученикам код.' : 'Попросите у учителя код класса.') : null,
    as.assigned.filter((a) => a.my?.status === 'finished').length ? h('div.section', h('h2.section-title', 'Выполненные работы'), assignmentsList(as.assigned.filter((a) => a.my?.status === 'finished'))) : null,
  );
}

function announcementsList(items) {
  return h('div.card', { style: { padding: '4px 16px' } }, h('div.list', items.map((a) => h('div.list-item',
    h('div', h('b', a.title || 'Объявление'), h('p.small.muted', { style: { margin: '2px 0 0', whiteSpace: 'pre-wrap' } }, a.text),
      h('div.muted.small.mt', [a.teacher ? 'Учитель: ' + a.teacher : null, a.className ? 'Класс: ' + a.className : null, fmtDateTime(a.createdAt)].filter(Boolean).join(' · '))),
    null))));
}

function daysLeft(deadline) {
  if (!deadline) return null;
  const ms = new Date(deadline) - Date.now();
  const d = Math.ceil(ms / 86400000);
  return d;
}

function assignmentsList(items, { teacher = false, onDelete } = {}) {
  return h('div.card', { style: { padding: '4px 16px' } }, h('div.list', items.map((a) => {
    const late = a.deadline && new Date(a.deadline) < new Date();
    const dl = daysLeft(a.deadline);
    const soon = !late && dl != null && dl <= 3;
    return h('div.list-item',
      h('div', h('b', a.title), h('div.muted.small', [a.class, pluralN(a.tasks || 0, 'задание', 'задания', 'заданий'), a.deadline ? 'до ' + fmtDateTime(a.deadline) : 'без срока'].filter(Boolean).join(' · ')),
        h('div.tags.mt', a.settings?.allowHints === false ? tag('без подсказок', 'warn') : null, a.settings?.allowRules === false ? tag('без правил', 'warn') : null, late ? tag('срок прошёл', 'bad') : soon ? tag(dl <= 0 ? 'сдать сегодня' : `осталось ${pluralN(dl, 'день', 'дня', 'дней')}`, 'warn') : null)),
      h('div.row',
        a.my?.status === 'finished' ? h('span.score-badge', a.my.fullExam ? a.my.secondary : `${a.my.primary}/${a.my.maxPrimary}`) : null,
        teacher || a.settings?.showTable !== 'none' ? h('a.btn.btn-ghost.btn-sm', { href: '/results/assignment/' + a._id }, icon('chart', 14), 'Таблица') : null,
        teacher && a.link ? h('button.btn.btn-ghost.btn-sm', { type: 'button', title: 'Скопировать ссылку для учеников', onclick: () => copyText(location.origin + '/work/' + a.link) }, icon('link', 14), 'Ссылка') : null,
        !teacher ? h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => { const r = await api('/attempts', { method: 'POST', body: { assignment: a._id } }); navigate('/solve/' + r.attempt._id); } }, a.my?.status === 'active' ? 'Продолжить' : a.my?.status === 'finished' ? 'Ещё раз' : 'Выполнить') : null,
        teacher ? h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить работу', title: 'Удалить работу', onclick: () => onDelete?.(a) }, icon('trash', 16)) : null),
    );
  })));
}

async function announcementsSection(k, reload) {
  const { items } = await api(`/classes/${k._id}/announcements`);
  const title = h('input.input', { placeholder: 'Заголовок (необязательно)', maxlength: 140 });
  const text = h('textarea.input', { rows: 3, placeholder: 'Например: завтра контрольная по заданию 15, принести тетради', maxlength: 2000 });
  const publish = async (e) => {
    if (!text.value.trim()) { toast('Напишите текст объявления'); return; }
    await api(`/classes/${k._id}/announcements`, { method: 'POST', body: { title: title.value, text: text.value } });
    toast('Объявление опубликовано', 'ok'); reload();
  };
  return h('div',
    items.length ? h('div.card.mb', { style: { padding: '4px 16px' } }, h('div.list', items.map((a) => h('div.list-item',
      h('div', h('b', a.title || 'Объявление'), h('p.small.muted', { style: { margin: '2px 0 0', whiteSpace: 'pre-wrap' } }, a.text),
        h('div.muted.small.mt', [a.teacher, fmtDateTime(a.createdAt)].filter(Boolean).join(' · '))),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Удалить объявление', title: 'Удалить', onclick: async () => { if (await confirmDialog('Удалить объявление?', { ok: 'Удалить', danger: true })) { await api(`/classes/${k._id}/announcements/${a._id}`, { method: 'DELETE' }); reload(); } } }, icon('trash', 16)))))) : null,
    h('div.card.card-sm', h('div.stack',
      h('label.field', h('span.label', 'Заголовок (необязательно)'), title),
      h('label.field', h('span.label', 'Текст объявления — увидят все ученики класса'), text),
      h('div.row', h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: publish }, icon('send', 14), 'Опубликовать')))),
  );
}

export async function detail({ params }) {
  if (!requireLogin()) return h('div');
  const data = await api('/classes/' + params.id);
  const k = data.class;
  if (!data.isTeacher) {
    const [mine, ann] = await Promise.all([api('/classes/assignments/mine'), api(`/classes/${k._id}/announcements`)]);
    const items = mine.assigned.filter((a) => String(a.classId) === String(k._id));
    return h('div',
      pageHead(k.name, `Учитель: ${k.teacher} · ${pluralN(k.studentsCount, 'ученик', 'ученика', 'учеников')}`,
        h('button.btn.btn-ghost', { type: 'button', onclick: async () => { if (await confirmDialog('Выйти из класса?', { ok: 'Выйти', danger: true })) { await api(`/classes/${k._id}/leave`, { method: 'POST' }); navigate('/classes'); } } }, 'Выйти из класса')),
      ann.items.length ? announcementsList(ann.items) : null,
      items.length ? assignmentsList(items) : empty('Работ пока нет', 'Когда учитель выдаст вариант, он появится здесь.'),
    );
  }
  const link = location.origin + '/join/' + k.code;
  const reload = () => navigate('/classes/' + k._id, { replace: true });
  const annSection = await announcementsSection(k, reload);
  return h('div',
    h('a.link-btn.mb', { href: '/classes' }, icon('chevronL', 15), 'Все классы'),
    pageHead(k.name, pluralN(k.studentsCount, 'ученик', 'ученика', 'учеников'),
      h('div.row',
        h('button.btn.btn-primary', { type: 'button', onclick: () => assignDialog(k, reload) }, icon('send', 16), 'Выдать работу'),
        h('button.btn.btn-ghost', { type: 'button', onclick: async () => { const name = await promptDialog({ title: 'Переименовать', label: 'Название', value: k.name }); if (name) { await api('/classes/' + k._id, { method: 'PATCH', body: { name } }); reload(); } } }, 'Переименовать'),
        h('button.btn.btn-danger', { type: 'button', onclick: async () => { if (await confirmDialog('Удалить класс и все выданные в нём работы? Попытки учеников сохранятся в их истории.', { ok: 'Удалить', danger: true })) { await api('/classes/' + k._id, { method: 'DELETE' }); navigate('/classes'); } } }, 'Удалить'))),
    h('div.card.mb', h('div.row-between',
      h('div', h('b', 'Пригласить учеников'), h('div.muted.small', 'Ученик вводит код в разделе «Классы» или открывает ссылку. Нужна регистрация.')),
      h('div.row', h('span.code-box', k.code), h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => copyText(link) }, icon('link', 14), 'Ссылка'),
        h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { if (await confirmDialog('Создать новый код? Старый перестанет работать.')) { await api('/classes/' + k._id, { method: 'PATCH', body: { newCode: true } }); reload(); } } }, 'Новый код')))),
    h('div.section', h('h2.section-title', 'Объявления'), annSection),
    h('div.section', h('h2.section-title', 'Работы'), data.assignments.length ? assignmentsList(data.assignments, { teacher: true, onDelete: async (a) => { if (await confirmDialog(`Удалить работу «${a.title}»?`, { ok: 'Удалить', danger: true })) { await api('/classes/assignments/' + a._id, { method: 'DELETE' }); reload(); } } }) : empty('Работ пока нет', 'Выдайте вариант или тренировку классу.')),
    h('div.section', h('h2.section-title', 'Ученики'), data.students.length ? h('div.table-wrap', h('table.table',
      h('thead', h('tr', h('th', 'Ученик'), h('th.num', 'Попыток'), h('th.num', 'Завершено'), h('th.num', 'Средний %'), h('th.num', 'Стрик'), h('th', 'Активность'), h('th'))),
      h('tbody', data.students.map((s) => h('tr',
        h('td', h('a', { href: '/students/' + s._id }, s.name), h('div.muted.small', s.email)),
        h('td.num', s.attempts), h('td.num', s.finished),
        h('td.num', s.percent == null ? '—' : h('span', { class: 'cell ' + (s.percent >= 80 ? 'cell-ok' : s.percent >= 50 ? 'cell-part' : 'cell-bad'), style: { padding: '0 8px' } }, s.percent + '%')),
        h('td.num', s.streak ? h('span.streak-pill', icon('fire', 13), s.streak) : '0'),
        h('td.muted', fmtDateTime(s.last) || '—'),
        h('td', h('button.icon-btn', { type: 'button', title: 'Исключить из класса', 'aria-label': 'Исключить', onclick: async () => { if (await confirmDialog(`Исключить ${s.name} из класса?`, { ok: 'Исключить', danger: true })) { await api(`/classes/${k._id}/students/${s._id}`, { method: 'DELETE' }); reload(); } } }, icon('x', 16)))))))) : empty('Учеников пока нет', 'Отправьте им код класса.')),
  );
}

async function assignDialog(k, done) {
  const [mine, pub] = await Promise.all([api('/variants/mine'), api('/variants?limit=48')]);
  const all = [...mine.items, ...pub.items.filter((v) => !mine.items.some((m) => m._id === v._id))];
  if (!all.length) { toast('Сначала создайте вариант'); return; }
  const vSel = select(all.map((v) => [v._id, `${v.title} · ${v.tasksCount} зад.${mine.items.includes(v) ? ' · мой' : ''}`]), all[0]._id);
  const title = h('input.input', { placeholder: 'По умолчанию — название варианта' });
  const deadline = h('input.input', { type: 'datetime-local' });
  const hints = h('input', { type: 'checkbox', checked: true });
  const rules = h('input', { type: 'checkbox', checked: true });
  const anon = h('input', { type: 'checkbox' });
  const table = select([['scores', 'Ученики видят баллы класса'], ['full', 'Видят полную таблицу по заданиям'], ['none', 'Таблица скрыта']], 'scores');
  const answers = select([['after_finish', 'После завершения'], ['after_deadline', 'После дедлайна'], ['never', 'Не показывать']], 'after_finish');
  modal({
    title: 'Выдать работу классу «' + k.name + '»', wide: true,
    body: h('div.stack',
      h('label.field', h('span.label', 'Вариант или тренировка'), vSel, h('span.hint-text', h('a', { href: '/teacher/variants/new' }, 'Собрать новый вариант'))),
      h('div.grid.grid-2', h('label.field', h('span.label', 'Название работы'), title), h('label.field', h('span.label', 'Срок сдачи'), deadline)),
      h('div.grid.grid-2', h('label.field', h('span.label', 'Таблица результатов'), table), h('label.field', h('span.label', 'Ответы и разбор'), answers)),
      h('label.check', hints, 'Разрешить подсказки (вы увидите, кто их открыл)'),
      h('label.check', rules, 'Разрешить открывать правила (с предупреждением ученику)'),
      h('label.check', anon, 'Скрыть имена одноклассников в таблице'),
    ),
    actions: [{ label: 'Отмена' }, {
      label: 'Выдать', primary: true, onClick: async () => {
        await api(`/classes/${k._id}/assignments`, { method: 'POST', body: { variant: vSel.value, title: title.value, deadline: deadline.value || undefined, settings: { allowHints: hints.checked, allowRules: rules.checked, anonymize: anon.checked, showTable: table.value, showAnswers: answers.value } } });
        toast('Работа выдана', 'ok'); done();
      },
    }],
  });
}

export async function join({ params }) {
  if (!requireLogin('Войдите, чтобы вступить в класс')) return h('div');
  const r = await api('/classes/join', { method: 'POST', body: { code: params.code } });
  toast('Вы в классе «' + r.class.name + '»', 'ok');
  setTimeout(() => navigate('/classes/' + r.class._id, { replace: true }));
  return h('div');
}

export async function assignmentResults({ params, query }) {
  if (!requireLogin()) return h('div');
  const data = await api(`/classes/assignments/${params.id}/results` + (query.link ? '?link=' + encodeURIComponent(query.link) : ''));
  const done = data.rows.filter((r) => r.status === 'finished').length;
  return h('div',
    pageHead(data.title, `${data.className || 'Работа по ссылке'} · сдали ${done} из ${data.rows.length}` + (data.deadline ? ' · срок ' + fmtDateTime(data.deadline) : '')),
    data.canManage ? h('p.small.muted.mb', 'Нажмите на имя, чтобы открыть статистику ученика. Оранжевая точка — ученик открывал подсказку или правило к заданию.') : null,
    data.rows.length ? resultsTable(data, { teacher: data.canManage }) : empty('В классе пока нет учеников'),
    data.canManage ? h('div.section', h('h3', 'Попытки'), h('div.list', data.rows.filter((r) => r.attempt).map((r) => h('a.list-item', { href: '/solve/' + r.attempt }, r.name, h('span.muted.small', r.status === 'finished' ? 'открыть работу с пометками ученика' : 'в процессе'))))) : null,
  );
}
