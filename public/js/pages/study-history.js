import { api, btnLoading, fmtDate, fmtDateTime, h, navigate, pageHead, pluralN, subject, taskMeta } from '../core.js';
import { formatDuration } from '/shared/study-clock.js';

const PAGE = 50;
// Активная сессия без единого ответа старше суток считается «не начатой»
const STALE_MS = 24 * 3600e3;
const NOT_STARTED = 'не начата';
const kindNames = { exam: 'Пробник', training: 'Тренировка', mistakes: 'Ошибки' };
// У старых попыток в названии оставался технический хеш sourceId — прячем его
const cleanTitle = (title) => String(title || '').replace(/ · [0-9A-Fa-f]{6,}$/, '');

export async function page() {
  let limit = PAGE;
  const { items } = await api('/attempts/mine?limit=' + limit);
  const field = (label, input) => h('label.field', h('span.label', label), input);
  const number = h('select.input', null, h('option', { value: '' }, 'Все темы'),
    subject().tasks.map((task) => h('option', { value: task.n }, `№${task.n}. ${task.title}`)));
  const kind = h('select.input', null,
    h('option', { value: '' }, 'Все типы'),
    Object.entries(kindNames).map(([value, label]) => h('option', { value }, label)));
  const status = h('select.input', null,
    h('option', { value: '' }, 'Все результаты'), h('option', { value: 'active' }, 'Незавершённые'),
    h('option', { value: 'finished' }, 'Завершённые'), h('option', { value: 'wrong' }, 'С ошибками'));
  const sort = h('select.input', null,
    h('option', { value: '-date' }, 'Сначала новые'), h('option', { value: 'date' }, 'Сначала старые'),
    h('option', { value: '-score' }, 'По баллам'), h('option', { value: 'score' }, 'По времени'));
  const since = h('input.input', { type: 'date' });
  const showStale = h('input', { type: 'checkbox' });
  const list = h('div.stack');
  const more = h('div.row');
  const wrong = (attempt) => attempt.items.filter((item) => item.checked && !item.pending && !item.correct && item.answered).length;
  const answeredCount = (attempt) => attempt.items.filter((item) => item.answered).length;
  const isStale = (attempt) => attempt.status === 'active' && !answeredCount(attempt) &&
    Date.now() - new Date(attempt.startedAt).getTime() > STALE_MS;
  async function replay(id, onlyWrong) {
    const { attempt } = await api('/attempts', { method: 'POST', body: { replay: id, onlyWrong } });
    navigate('/solve/' + attempt._id);
  }
  async function loadMore() {
    limit += PAGE;
    const { items: next } = await api('/attempts/mine?limit=' + limit);
    items.length = 0; items.push(...next);
    draw();
  }
  function draw() {
    const filtered = items.filter((attempt) => {
      if (!showStale.checked && isStale(attempt)) return false;
      if (number.value && !attempt.items.some((item) => item.n === Number(number.value))) return false;
      if (kind.value && attempt.kind !== kind.value) return false;
      if (since.value && new Date(attempt.startedAt).toISOString().slice(0, 10) < since.value) return false;
      if (status.value === 'wrong') return wrong(attempt) > 0;
      if (status.value === 'active') return attempt.status === 'active' && !isStale(attempt);
      if (status.value === 'finished') return attempt.status === 'finished';
      return true;
    });
    const dir = sort.value.startsWith('-') ? -1 : 1;
    const timeSpent = (a) => a.items.reduce((sum, item) => sum + (item.secondsSpent || 0), 0);
    const key = { '-date': (a) => new Date(a.startedAt).getTime(), 'date': (a) => new Date(a.startedAt).getTime(),
      '-score': (a) => a.secondary ?? a.primary ?? 0, 'score': timeSpent }[sort.value] ||
      ((a) => new Date(a.startedAt).getTime());
    filtered.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * dir);
    const finished = filtered.filter((attempt) => attempt.status === 'finished' && attempt.maxPrimary).slice(0, 10);
    list.replaceChildren(
      finished.length > 1 ? h('details.card', h('summary', 'Сравнить последние результаты'),
        h('ul.mt', finished.map((attempt) => h('li', fmtDate(attempt.finishedAt), ' ',
          h('meter', { min: 0, max: attempt.maxPrimary, value: attempt.primary, 'aria-label': 'Набранные первичные баллы' }),
          ` ${attempt.primary}/${attempt.maxPrimary}`)))) : null,
      filtered.length ? filtered.map((attempt) => {
        const answered = answeredCount(attempt);
        const seconds = attempt.items.reduce((sum, item) => sum + (item.secondsSpent || 0), 0);
        const mistakes = wrong(attempt);
        const names = [...new Set(attempt.items.map((item) => item.n))].map((n) => taskMeta(n)?.title).filter(Boolean);
        const stale = isStale(attempt);
        const title = cleanTitle(attempt.title) || 'Тренировка';
        return h('article.card.stack', h('h2', h('a', { href: '/solve/' + attempt._id }, title),
            stale ? h('span.tag', { style: { marginLeft: '8px' } }, NOT_STARTED) : null),
          h('p.muted', `${fmtDateTime(attempt.startedAt)} · Ответов: ${answered}/${attempt.items.length} · Ошибок: ${mistakes}${seconds ? ' · На карточках: ' + formatDuration(seconds) : ''}`),
          names.length ? h('p.small', names.join(', ')) : null,
          h('div.row',
            h('a.btn.btn-primary', { href: '/solve/' + attempt._id }, attempt.status === 'active' && !stale ? 'Продолжить' : 'Посмотреть разбор'),
            attempt.status === 'finished' ? h('span.muted', `Балл: ${attempt.primary}/${attempt.maxPrimary}`) : null,
            attempt.status === 'finished' && !attempt.assignment ? h('button.btn.btn-ghost', { type: 'button', onclick: (event) =>
              btnLoading(event.currentTarget, () => replay(attempt._id, false)) }, 'Повторить') : null,
            attempt.status === 'finished' && mistakes && !attempt.assignment ? h('button.btn.btn-ghost', { type: 'button', onclick: (event) =>
              btnLoading(event.currentTarget, () => replay(attempt._id, true)) }, 'Только ошибки') : null));
      }) : h('p.muted', items.length ? 'По этим фильтрам тренировок нет' : 'Ты ещё не начинал тренировки. Начни с короткой диагностики.'),
    );
    const hidden = items.filter(isStale).length;
    more.replaceChildren(
      hidden && !showStale.checked ? h('label.row.muted.small', showStale, `Показать ${pluralN(hidden, 'не начатую сессию', 'не начатые сессии', 'не начатых сессий')}`) : null,
      items.length >= limit ? h('button.btn.btn-ghost', { type: 'button', onclick: loadMore }, 'Показать ещё') : null,
    );
  }
  for (const control of [number, kind, status, sort, since, showStale]) control.addEventListener('change', draw);
  draw();
  return h('div.study-flow.stack', pageHead('История тренировок', `Последние ${items.length} ${pluralN(items.length, 'попытка', 'попытки', 'попыток')}`),
    h('div.row', field('Тема', number), field('Тип', kind), field('Результат', status), field('Сортировка', sort), field('Начиная с даты', since)),
    more, list);
}
