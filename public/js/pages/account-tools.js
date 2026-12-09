import { analyticsAllowed, setAnalyticsConsent } from '../telemetry.js';
import { api, btnLoading, copyText, fmtDate, h, pageHead, store, promptDialog, confirmDialog, setUser, navigate } from '../core.js';
import { contentBookmarks, readLocal, writeLocal } from '../bookmarks.js';
import { reportReasons, reportStatuses } from '/shared/reports.js';
import { toCsv } from '/shared/export-data.js';

const login = (next, heading) => h('div.study-flow.stack', pageHead(heading),
  h('a.btn.btn-primary', { href: '/login?' + new URLSearchParams({ next }) }, 'Войти'));

export async function invites() {
  if (!store.user) return login('/invite', 'Пригласить друга');
  const data = await api('/account-tools/invites');
  const url = location.origin + '/register?' + new URLSearchParams({ invite: data.code });
  return h('div.study-flow.stack', pageHead('Пригласить друга', 'Учитесь вместе'),
    h('section.card.stack', h('h2', 'Ссылка-приглашение'),
      h('label.field', h('span.label', 'Ссылка'), h('input.input', { value: url, readOnly: true })),
      h('div.row', h('button.btn.btn-primary', { type: 'button', onclick: () => copyText(url) }, 'Скопировать ссылку'),
        navigator.share ? h('button.btn.btn-ghost', { type: 'button', onclick: () => navigator.share({ title: 'ruEGE', url }).catch(() => {}) }, 'Поделиться') : null),
      h('p', 'После первой завершённой работы друга подборка появится у вас обоих.')),
    h('section.card.stack', h('h2', 'Подборка материалов'),
      data.unlocked ? h('div.row', h('a.btn.btn-primary', { href: '/variants?kind=training' }, 'Тренировочные варианты'),
        h('a.btn.btn-ghost', { href: '/quick-notes' }, 'Конспекты'), h('a.btn.btn-ghost', { href: '/theory-test' }, 'Короткие тесты')) :
        h('p.muted', 'Подборка пока закрыта.')),
    h('section.card.stack', h('h2', 'Приглашённые'),
      data.invites.length ? h('ul', data.invites.map((row) => h('li',
        `${row.name || 'Ученик'} · ${fmtDate(row.createdAt)} · ${row.qualified ? 'Подборка открыта' : 'Ждём первую работу'}`))) :
        h('p.muted', 'Приглашений пока нет.')));
}

export async function achievements() {
  if (!store.user) return login('/achievements', 'Достижения');
  const stats = await api('/stats/me');
  const key = 'ruege:achievements:' + store.user._id;
  const closed = Object.values(stats.mistakesByN).reduce((sum, item) => sum + item.resolved, 0);
  const completed = stats.byN.filter((row) => row.solved >= 5 && (row.accuracy ?? row.percent) >= 80 && !row.mistakes.open).length;
  const milestones = [
    ['Первая сотня заданий', stats.totals.solved, 100],
    ['Неделя без пропусков', stats.user.streak?.best || 0, 7],
    ['Побеждённая тема', completed, 1],
    ['Разобрал 50 ошибок', closed, 50],
    ['Полный вариант без паники', stats.totals.exams, 1],
  ];
  const details = h('div.stack', milestones.map(([label, value, max]) =>
    h('article.card.stack', h('h2', label), h('p', `${value} из ${max}${value >= max ? ' · выполнено' : ''}`),
      h('progress', { max, value: Math.min(max, value), 'aria-label': label }))));
  const visible = h('input', { type: 'checkbox', checked: readLocal(key, true), onchange: (event) => {
    writeLocal(key, event.target.checked);
    details.hidden = !event.target.checked;
  } });
  details.hidden = !visible.checked;
  return h('div.study-flow.stack', pageHead('Достижения', 'Отмечайте учебные результаты в своём темпе'),
    h('label.row', visible, 'Показывать достижения'), details);
}

function download(name, mime, text) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = h('a', { href: url, download: name });
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function dataExport() {
  if (!store.user) return login('/data-export', 'Мои данные');
  const local = () => ({
    contentBookmarks: contentBookmarks(),
    shortNotes: readLocal('ruege:notes:saved', []),
    examCards: readLocal('ruege:exam-prep:saved', []),
    essayWorkspace: readLocal('ruege:essay-workspace', null),
    preparation: readLocal('ruege:preparation:' + store.user._id, null),
    plan: readLocal('ruege:study-plan:' + store.user._id, null),
    notifications: readLocal('ruege:notifications:' + store.user._id + ':settings', null),
  });
  const exportAs = (format, label) => h('button.btn.btn-primary', { type: 'button', onclick: (event) =>
    btnLoading(event.currentTarget, async () => {
      const account = await api('/account-tools/export');
      if (format === 'json') {
        const progress = await api('/stats/me');
        download('ruege-export.json', 'application/json', JSON.stringify({ ...account, topics: progress.byN, browser: local() }, null, 2));
      } else {
        const rows = account.attempts.map((row) => [row.title, row.status, row.startedAt, row.finishedAt, row.primary, row.maxPrimary, row.secondary]);
        download('ruege-history.csv', 'text/csv;charset=utf-8', toCsv([
          ['Тренировка', 'Статус', 'Начало', 'Окончание', 'Первичные', 'Максимум', 'Тестовые'], ...rows,
        ]));
      }
    }) }, label);
  const remove = async () => {
    if (!(await confirmDialog('Удалить аккаунт ученика и его серверный прогресс?', { ok: 'Продолжить', danger: true }))) return;
    const password = await promptDialog({ title: 'Удалить аккаунт', label: 'Введите текущий пароль', ok: 'Удалить', type: 'password' });
    if (!password) return;
    await api('/account-tools/me', { method: 'DELETE', body: { password } });
    setUser(null);
    navigate('/');
  };
  return h('div.study-flow.stack', pageHead('Мои данные', 'Выгрузка истории, прогресса и сохранённых материалов'),
    h('section.card.stack', h('h2', 'Аналитика'), h('label.row',
      h('input', { type: 'checkbox', checked: analyticsAllowed(), onchange: (event) => {
        if (!setAnalyticsConsent(event.target.checked)) event.target.checked = analyticsAllowed();
      } }), 'Разрешить анонимную аналитику и тестирование интерфейса'),
      h('p.small.muted', 'Записываются категории действий без текста ответов, запросов и email.')),
    h('section.card.stack', h('p', 'Полная выгрузка содержит ответы, ошибки, историю, закладки и черновик сочинения из этого браузера. CSV подходит для просмотра истории в таблице.'),
      h('div.row', exportAs('json', 'Скачать JSON'), exportAs('csv', 'Скачать историю CSV'))),
    store.user.role === 'student' ? h('section.card.stack', h('h2', 'Аккаунт'),
      h('p.small.muted', 'Удаление очищает серверный прогресс. Черновики и настройки, сохранённые только в этом браузере, остаются в браузере.'),
      h('div.row', h('button.btn.btn-danger', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, remove) }, 'Удалить аккаунт'))) : null);
}

export async function reports() {
  if (!store.user) return login('/my-reports', 'Мои жалобы');
  const { items } = await api('/reports/mine');
  return h('div.study-flow.stack', pageHead('Мои жалобы', 'Статусы и ответы по вашим сообщениям'),
    items.length ? items.map((item) => h('article.card.stack',
      h('h2', (reportReasons[item.reason] || 'Сообщение') + ' · ' + (reportStatuses[item.status] || item.status)),
      h('p.small.muted', fmtDate(item.updatedAt)), h('p', item.message),
      item.reply ? h('p', 'Ответ: ' + item.reply) : null)) : h('p.muted', 'Жалоб пока нет.'));
}
