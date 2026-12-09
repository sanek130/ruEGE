import { event, homeVariation } from '../telemetry.js';
import { h, icon, api, store, subject, subjectKey, navigate, btnLoading, pluralN, fmtDate } from '../core.js';
import { startStudy } from './bank.js';
import { reminder } from './study-notifications.js';

export async function page() {
  const s = subject();
  const logged = Boolean(store.user);
  const [counts, mine, variation, stats, assignments] = await Promise.all([
    api('/tasks/counts'),
    api('/attempts/mine?limit=8', { silent: true }).catch(() => ({ items: [] })),
    homeVariation(),
    logged ? api('/stats/me', { silent: true }).catch(() => null) : null,
    logged ? api('/classes/assignments/mine', { silent: true }).catch(() => null) : null,
  ]);
  const rows = counts.rows;
  const total = rows.reduce((acc, r) => acc + r.count, 0);
  const recent = (mine.items || []).find((a) => a.status === 'active');
  const remind = stats ? reminder(stats) : null;
  const pendingWorks = (assignments?.assigned || []).filter((a) => !a.my || a.my.status !== 'finished');
  event('home.view', Boolean(variation && !recent));

  const subjects = store.meta?.subjects || [];
  const subjectPick = subjects.length > 1 ? h('select.input.hero-subject', {
    'aria-label': 'Предмет ЕГЭ',
    onchange: (e) => {
      try { localStorage.setItem(subjectKey, e.target.value); } catch { /* local storage unavailable */ }
      navigate('/', { replace: true });
    },
  }, subjects.map((item) => h('option', { value: item.slug, selected: item.slug === s.slug }, item.title))) : null;

  const openAssignment = async (a, btn) => {
    btn.disabled = true;
    try {
      const r = await api('/attempts', { method: 'POST', body: { assignment: a._id } });
      navigate('/solve/' + r.attempt._id);
    } catch (e) { btn.disabled = false; throw e; }
  };

  // Бесконечное решение по типу задания: карточки в ряд, тянем мышью/пальцем
  const endlessRow = h('div.endless-row', { role: 'list' });
  const taskTypes = s?.tasks || [];
  if (taskTypes.length) {
    taskTypes.forEach((t) => {
      endlessRow.append(h('button.endless-card.cx-card', { type: 'button', role: 'listitem', onclick: (e) => btnLoading(e.currentTarget, () => startStudy({ endless: t.n })) },
        h('i.cx-ring', h('b')),
        h('span.endless-num', String(t.n).padStart(2, '0')),
        h('span.endless-title', t.title || 'Задание ' + t.n),
        h('span.endless-go', icon('play', 14), 'Решать')));
    });
    let drag = null, justDragged = false;
    const stopDrag = () => {
      justDragged = Boolean(drag?.moved);
      drag = null;
      window.removeEventListener('pointermove', onDragMove);
    };
    endlessRow.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { x: e.clientX, left: endlessRow.scrollLeft, moved: false };
      window.addEventListener('pointermove', onDragMove);
      window.addEventListener('pointerup', stopDrag, { once: true });
      window.addEventListener('pointercancel', stopDrag, { once: true });
    });
    const onDragMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      if (drag.moved) endlessRow.scrollLeft = drag.left - dx;
    };
    endlessRow.addEventListener('click', (e) => {
      if (justDragged) { e.preventDefault(); e.stopPropagation(); justDragged = false; }
    }, true);
  }

  const root = h('div.home-v2',
    h('section.home-top',
      h('div.home-top-row',
        subjectPick,
        h('span.home-total', total.toLocaleString('ru-RU'), ' заданий ФИПИ в банке'))),

    remind,

    pendingWorks.length ? h('section.home-block',
      h('h2.home-h', icon('edit', 18), 'Домашнее задание от учителя'),
      h('div.list', pendingWorks.slice(0, 5).map((a) => {
        const late = a.deadline && new Date(a.deadline) < new Date();
        return h('div.list-item',
          h('div', h('b', a.title),
            h('div.muted.small', [pluralN(a.tasks || 0, 'задание', 'задания', 'заданий'), a.deadline ? 'до ' + fmtDate(a.deadline) : 'без срока', late ? 'срок прошёл' : ''].filter(Boolean).join(' · '))),
          h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: (e) => openAssignment(a, e.currentTarget) },
            a.my?.status === 'active' ? 'Продолжить' : 'Выполнить'));
      })),
      pendingWorks.length > 5 ? h('a.link-btn', { href: '/classes' }, 'Все работы ', icon('chevronR', 14)) : null) : null,

    h('section.home-block',
      h('h2.home-h', icon('play', 18), 'Тренировка'),
      h('div.home-actions',
        h('a.btn.btn-primary.btn-lg', { href: recent ? '/solve/' + recent._id : '/trainer', onclick: () => event('home.cta', Boolean(variation && !recent)) },
          icon('play', 18), recent ? 'Продолжить решение' : 'Тренажёр'),
        ...[5, 15].map((minutes) => h('button.btn.btn-ghost.btn-lg', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, () => startStudy({ quick: minutes })) },
          icon('clock', 16), minutes + ' минут')),
        h('a.btn.btn-ghost.btn-lg', { href: '/train' }, 'По номерам')),
      h('p.muted.small', 'Короткие подборки с проверкой и разбором каждого ответа.')),

    h('section.home-block',
      h('h2.home-h', icon('book', 18), 'ФИПИ · банк заданий'),
      h('div.home-actions',
        h('a.btn.btn-ghost.btn-lg', { href: '/bank' }, icon('target', 16), 'Открыть банк'),
        h('a.btn.btn-ghost.btn-lg', { href: '/variants' }, icon('chart', 16), 'Пробные варианты'),
        h('a.btn.btn-ghost.btn-lg', { href: '/mistakes' }, icon('repeat', 16), 'Ошибки'))),

    taskTypes.length ? h('section.home-block',
      h('h2.home-h', icon('layers', 18), 'Бесконечное решение', h('span.home-hint', 'по типу задания · тяните ряд вбок')),
      endlessRow) : null);

  return root;
}
