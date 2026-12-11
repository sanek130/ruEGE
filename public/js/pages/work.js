import { h, icon, api, navigate, pageHead, tag, fmtDate, fmtDateTime, pluralN, copyText, requireLogin } from '../core.js';

// Работы по прямой ссылке: /work/:token — без класса, доступ по секретному токену
export async function link({ params }) {
  if (!requireLogin('Войдите, чтобы выполнить работу')) return h('div');
  const data = await api('/classes/assignments/link/' + params.token);
  const as = data.assignment;
  const v = as.variant || {};
  const tasksCount = Array.isArray(v.tasks) ? v.tasks.length : (v.tasksCount || 0);
  const active = (data.attempts || []).find((a) => a.status === 'active');
  const done = (data.attempts || []).filter((a) => a.status === 'finished');
  const best = done.length ? Math.max(...done.map((a) => a.primary || 0)) : null;
  const late = as.deadline && new Date(as.deadline) < new Date();
  const s = as.settings || {};

  const start = async (e) => {
    const r = await api('/attempts', { method: 'POST', body: { assignment: as._id, assignmentLink: params.token } });
    navigate('/solve/' + r.attempt._id);
  };
  const resultsHref = '/results/assignment/' + as._id + '?link=' + encodeURIComponent(params.token);
  const canSeeTable = data.isTeacher || s.showTable !== 'none';

  return h('div',
    pageHead(as.title || 'Работа', [as.teacher ? 'Учитель: ' + as.teacher : null, as.class?.name ? 'Класс: ' + as.class.name : null, as.deadline ? (late ? 'срок прошёл ' : 'срок ') + fmtDateTime(as.deadline) : null].filter(Boolean).join(' · ')),
    h('div.card.mb.stack',
      h('div.row-between',
        h('div.tags',
          tag(v.kind === 'training' ? 'Тренировка' : 'Пробник'),
          pluralN(tasksCount, 'задание', 'задания', 'заданий'),
          s.allowHints === false ? tag('без подсказок', 'warn') : null,
          s.allowRules === false ? tag('без правил', 'warn') : null,
          late ? tag('срок прошёл', 'bad') : null),
        h('div.row',
          data.isTeacher ? h('a.btn.btn-ghost.btn-sm', { href: '/results/assignment/' + as._id }, icon('chart', 14), 'Результаты') : canSeeTable ? h('a.btn.btn-ghost.btn-sm', { href: resultsHref }, icon('chart', 14), 'Таблица') : null,
          data.isTeacher ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => copyText(location.origin + '/work/' + params.token) }, icon('link', 14), 'Ссылка') : null)),
      h('p.small.muted', 'Работа по ссылке: класс не нужен. Каждое задание проверяется сразу, разбор и ответы — по настройкам учителя.'),
      h('div.row.mt',
        active ? h('a.btn.btn-primary.btn-lg', { href: '/solve/' + active._id }, icon('play', 16), 'Продолжить') : h('button.btn.btn-primary.btn-lg', { type: 'button', onclick: start }, icon('play', 16), done.length ? 'Решить ещё раз' : 'Выполнить работу'),
        best != null ? h('span.score-badge', `лучший результат ${best}`) : null,
        data.isTeacher ? h('a.btn.btn-ghost.btn-lg', { href: '/teacher?tab=works' }, icon('users', 16), 'Кабинет') : null),
    ),
    (data.attempts || []).length ? h('div.section', h('h2.section-title', 'Мои попытки'),
      h('div.list', (data.attempts || []).map((a) => h('a.list-item', { href: '/solve/' + a._id },
        a.status === 'finished' ? h('span.score-badge', `${a.primary}/${a.maxPrimary}`) : tag('в процессе', 'warn'),
        h('span.muted.small', fmtDate(a.startedAt) + (a.finishedAt ? ' · ' + Math.round((new Date(a.finishedAt) - new Date(a.startedAt)) / 60000) + ' мин' : '')),
        a.status === 'active' ? icon('chevronR', 15) : null)))) : null,
    !data.isTeacher && !canSeeTable ? h('p.small.muted', 'Учитель скрыл таблицу результатов для этой работы.') : null,
  );
}
