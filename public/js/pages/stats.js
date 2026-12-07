import { h, icon, api, store, setUser, navigate, pageHead, empty, tag, fmtDate, fmtDateTime, pluralN, toast, subject, taskMeta, requireLogin, confirmDialog, md, countUp } from '../core.js';
import { logout } from '../app.js';

function kpi(label, value, sub) {
  const v = h('div.kpi-value', value ?? '—');
  if (Number.isInteger(value)) { v.dataset.count = value; v.textContent = '0'; }
  return h('div.kpi', h('div.kpi-label', label), v, sub ? h('div.kpi-sub', sub) : null);
}

function activity(days) {
  const cells = [];
  const today = new Date(Date.now() + 3 * 3600e3);
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400e3).toISOString().slice(0, 10);
    const v = days[d] || 0;
    const lv = v === 0 ? 0 : v < 5 ? 1 : v < 15 ? 2 : 3;
    cells.push(h('span', { class: 'cal-cell lv' + lv, title: `${d}: ${pluralN(v, 'задание', 'задания', 'заданий')}` }));
  }
  return h('div.cal', cells);
}

function statsView(st, { self }) {
  const t = st.totals;
  const s = subject();
  const byN = Object.fromEntries(st.byN.map((b) => [b.n, b]));
  const kindName = { exam: 'Пробник', training: 'Тренировка', mistakes: 'Ошибки' };
  const weakest = st.byN.filter((row) => row.solved > 0).sort((a, b) => a.percent - b.percent || b.solved - a.solved).slice(0, 3);
  const trainerSummary = (rows, label, href) => {
    const total = rows.reduce((acc, row) => acc + row.answered, 0);
    const correct = rows.reduce((acc, row) => acc + row.correct, 0);
    return h('div', h('strong', label), h('p.muted.small', total ? `Верно ${correct} из ${total} · ${Math.round(100 * correct / total)}%` : 'Пока нет ответов'),
      self ? h('a.link-btn', { href }, 'Открыть') : null);
  };
  const root = h('div',
    h('div.kpis',
      kpi('Решено заданий', t.solved, `верно ${t.right} · ${t.percent}%`),
      kpi('Средний балл за пробник', t.avgSecondary, t.exams ? `${pluralN(t.exams, 'полный вариант', 'полных варианта', 'полных вариантов')}, лучший — ${t.bestSecondary}` : 'полных вариантов ещё нет'),
      kpi('Стрик', st.user.streak?.current || 0, `дней подряд · рекорд ${st.user.streak?.best || 0}`),
      kpi('Ошибок на разбор', t.openMistakes, `подсказок открыто: ${t.hints}, правил: ${t.rules}`),
    ),
    h('div.section.grid.grid-2',
      h('div.card', h('h3', 'Активность за 12 недель'), activity(st.days), h('p.small.muted.mt', 'Чем ярче клетка, тем больше заданий решено в этот день.')),
      h('div.card', h('h3', 'Пороги ЕГЭ'), h('p.small.muted', `Аттестат — ${s.thresholds.attestat} тестовых баллов, поступление в вуз — ${s.thresholds.vuz}. Максимум ${s.maxPrimary} первичных = 100 тестовых.`),
        t.avgSecondary != null ? h('div', { class: 'bar ' + (t.avgSecondary < s.thresholds.attestat ? 'bad' : t.avgSecondary < 70 ? 'warn' : '') }, h('span', { style: { width: t.avgSecondary + '%' } })) : h('p.muted.small', 'Решите полный пробный вариант, чтобы увидеть прогноз.')),
    ),
    h('div.section.grid.grid-2',
      h('div.card.stack', h('h3', 'Результаты коротких упражнений'),
        trainerSummary(st.drill || [], 'Тренинг теории', '/drill'), trainerSummary(st.practice || [], 'Нарешка теории', '/practice')),
      h('div.card.stack', h('h3', 'Темы для повторения'),
        weakest.length ? weakest.map((row) => h('div.row-between', h(self ? 'a' : 'span', { href: self ? '/train/' + row.n : undefined },
          `№ ${row.n}. ${taskMeta(row.n)?.title || ''}`), h('span.muted', `${row.percent}% · ${row.solved} решено`))) : h('p.muted', 'Здесь появятся темы после первых решений.'))),
    h('div.section', h('h2.section-title', 'По номерам заданий'),
      h('div.heat', s.tasks.map((tm) => {
        const b = byN[tm.n];
        const lv = !b ? 0 : b.percent < 50 ? 1 : b.percent < 80 ? 2 : 3;
        return h(self ? 'a' : 'div', { class: 'heat-cell lv' + lv, href: self ? '/train/' + tm.n : undefined, title: `${tm.title}${b ? `: решено ${b.solved}, верно ${b.correct}` : ''}` },
          h('div.n', tm.n), h('div.p', b ? b.percent + '%' : '—'), b?.mistakes?.open ? h('div.p', { style: { color: 'var(--bad)' } }, 'ошибок ' + b.mistakes.open) : null);
      }))),
    h('div.section', h('h2.section-title', 'История'),
      st.history.length ? h('div.table-wrap', h('table.table',
        h('thead', h('tr', h('th', 'Работа'), h('th', 'Тип'), h('th.num', 'Баллы'), h('th.num', 'Подск./правила'), h('th', 'Дата'))),
        h('tbody', st.history.map((a) => h('tr',
          h('td', h('a', { href: '/solve/' + a._id }, a.title || 'Без названия'), a.assignment ? h('span.tag.tag-accent', { style: { marginLeft: '6px' } }, 'от учителя') : null),
          h('td', kindName[a.kind] || a.kind, a.status === 'active' ? h('span.muted', ' · в процессе') : null),
          h('td.num', a.fullExam && a.status === 'finished' ? h('b', a.secondary) : `${a.primary}/${a.maxPrimary}`),
          h('td.num', `${a.hints} / ${a.rules}`),
          h('td.muted', fmtDateTime(a.finishedAt || a.startedAt))))))) : empty('Пока пусто', 'Решите тренировку или вариант.', h('a.btn.btn-primary', { href: '/train' }, 'К тренировкам'))),
  );
  root.querySelectorAll('[data-count]').forEach((el) => countUp(el));
  return root;
}

export async function me() {
  if (!requireLogin()) return h('div');
  const st = await api('/stats/me');
  const u = store.user;
  const name = h('input.input', { value: u.name || '', placeholder: 'ФИО' });
  const oldP = h('input.input', { type: 'password', placeholder: 'Текущий пароль', autocomplete: 'current-password' });
  const newP = h('input.input', { type: 'password', placeholder: 'Новый пароль', autocomplete: 'new-password' });
  const roleNames = { student: 'Ученик', teacher: 'Учитель', admin: 'Администратор' };
  const settings = h('div.card.stack',
    h('h3', 'Профиль'),
    h('label.field', h('span.label', 'ФИО (видно учителю)'), name),
    h('div.row', h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: async () => { const r = await api('/auth/me', { method: 'PATCH', body: { name: name.value } }); setUser(r.user); toast('Сохранено', 'ok'); } }, 'Сохранить имя'),
      u.role === 'student' ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { if (!(await confirmDialog('Переключить аккаунт в режим учителя? Появится кабинет для создания заданий, вариантов и классов.', { ok: 'Стать учителем' }))) return; const r = await api('/auth/me', { method: 'PATCH', body: { role: 'teacher' } }); setUser(r.user); toast('Теперь вам доступен кабинет учителя', 'ok'); navigate('/teacher'); } }, 'Я учитель') : null),
    h('details', h('summary.small', { style: { cursor: 'pointer' } }, 'Сменить пароль'), h('div.stack.mt', oldP, newP, h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => { await api('/auth/me', { method: 'PATCH', body: { password: oldP.value, newPassword: newP.value } }); oldP.value = newP.value = ''; toast('Пароль изменён', 'ok'); } }, 'Сменить пароль'))),
    h('button.btn.btn-danger.btn-sm', { type: 'button', onclick: logout }, icon('logout', 14), 'Выйти'),
  );
  return h('div',
    pageHead(u.name || u.email, `${roleNames[u.role]} · ${u.email} · с нами с ${fmtDate(u.createdAt)}`,
      h('div.row', h('a.btn.btn-ghost', { href: '/bank?status=saved' }, icon('bookmark', 16), 'Отложенные'),
        h('a.btn.btn-ghost', { href: '/bank?status=wrong' }, icon('repeat', 16), 'Задания с ошибками'))),
    statsView(st, { self: true }),
    h('div.section.grid.grid-2', settings),
  );
}

export async function student({ params }) {
  if (!requireLogin()) return h('div');
  const [st, ms] = await Promise.all([api('/stats/user/' + params.id), api('/stats/mistakes/user/' + params.id + '?status=open')]);
  return h('div',
    h('button.link-btn.mb', { type: 'button', onclick: () => history.back() }, icon('chevronL', 15), 'Назад'),
    pageHead(st.user.name || st.user.email, `${st.user.email} · последний визит ${fmtDateTime(st.user.lastSeen) || '—'}`),
    statsView(st, { self: false }),
    h('div.section', h('h2.section-title', 'Открытые ошибки ученика'), ms.items.length ? mistakesList(ms.items, { readonly: true }) : h('p.muted', 'Открытых ошибок нет.')),
  );
}

function mistakesList(items, { readonly = false, onRemove } = {}) {
  return h('div.table-wrap', h('table.table',
    h('thead', h('tr', h('th.num', '№'), h('th', 'Задание'), h('th', 'Последний ответ'), h('th', 'Верный'), h('th.num', 'Ошибок'), h('th.num', 'Прогресс'), readonly ? null : h('th'))),
    h('tbody', items.map((m) => h('tr',
      h('td.num', h('b', m.n)),
      h('td', { style: { whiteSpace: 'normal', minWidth: '240px' } }, (m.task.instruction || '').slice(0, 110) + ((m.task.instruction || '').length > 110 ? '…' : '')),
      h('td', h('span.cell.cell-bad', { style: { padding: '0 8px' } }, m.lastAnswer || 'пусто')),
      h('td', h('span.cell.cell-ok', { style: { padding: '0 8px' } }, String(m.task.answer || '').split('|')[0] || '—')),
      h('td.num', m.wrongCount),
      h('td.num', m.resolved ? tag('разобрано', 'ok') : tag(`${m.streak}/2 верно`, m.streak ? 'warn' : '')),
      readonly ? null : h('td', h('button.icon-btn', { type: 'button', 'aria-label': 'Убрать из списка', title: 'Убрать из списка', onclick: () => onRemove?.(m) }, icon('trash', 16))),
    )))));
}

export async function mistakes() {
  if (!requireLogin('Работа над ошибками доступна после входа')) return h('div');
  let status = 'open';
  const box = h('div');
  const head = h('div');
  async function load() {
    const { items } = await api('/stats/mistakes?status=' + status);
    const byN = {};
    for (const m of items) if (!m.resolved) byN[m.n] = (byN[m.n] || 0) + 1;
    head.replaceChildren(
      Object.keys(byN).length ? h('div.card.mb',
        h('div.row-between', h('div', h('b', 'Разобрать ошибки'), h('div.muted.small', 'Задание уходит из списка после двух верных решений подряд.')),
          h('button.btn.btn-primary', { type: 'button', onclick: () => startM() }, icon('repeat', 16), 'Решать все')),
        h('div.chips.mt', Object.entries(byN).sort((a, b) => a[0] - b[0]).map(([n, c]) => h('button.chip', { type: 'button', title: taskMeta(n)?.title, onclick: () => startM(Number(n)) }, `№${n}`, h('span.tag.tag-bad', c))))) : null,
    );
    box.replaceChildren(items.length ? mistakesList(items, { onRemove: async (m) => { await api('/stats/mistakes/' + m._id, { method: 'DELETE' }); load(); } }) :
      empty(status === 'open' ? 'Ошибок нет' : 'Список пуст', status === 'open' ? 'Ошибки из тренировок и вариантов появятся здесь автоматически.' : '', h('a.btn.btn-primary', { href: '/train' }, 'К тренировкам')));
  }
  async function startM(n) {
    const r = await api('/attempts', { method: 'POST', body: { mistakes: { n } } });
    navigate('/solve/' + r.attempt._id);
  }
  const seg = h('div.seg', [['open', 'На разбор'], ['resolved', 'Разобранные'], ['', 'Все']].map(([k, l]) => h('button', { type: 'button', class: status === k ? 'on' : '', onclick: (e) => { status = k; seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); load(); } }, l)));
  await load();
  return h('div', pageHead('Работа над ошибками', 'Все задания, где вы ошиблись, собраны по номерам.', seg), head, box);
}
