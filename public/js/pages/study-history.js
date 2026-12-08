import { api, btnLoading, fmtDate, h, navigate, pageHead, subject, taskMeta } from '../core.js';
import { formatDuration } from '/shared/study-clock.js';

export async function page() {
  const { items } = await api('/attempts/mine?limit=100');
  const field = (label, input) => h('label.field', h('span.label', label), input);
  const number = h('select.input', null, h('option', { value: '' }, 'Все темы'),
    subject().tasks.map((task) => h('option', { value: task.n }, `№${task.n}. ${task.title}`)));
  const status = h('select.input', null,
    h('option', { value: '' }, 'Все результаты'), h('option', { value: 'active' }, 'Незавершённые'),
    h('option', { value: 'finished' }, 'Завершённые'), h('option', { value: 'wrong' }, 'С ошибками'));
  const since = h('input.input', { type: 'date' });
  const list = h('div.stack');
  const wrong = (attempt) => attempt.items.filter((item) => item.checked && !item.pending && !item.correct && item.answered).length;
  async function replay(id, onlyWrong) {
    const { attempt } = await api('/attempts', { method: 'POST', body: { replay: id, onlyWrong } });
    navigate('/solve/' + attempt._id);
  }
  function draw() {
    const filtered = items.filter((attempt) => (!number.value || attempt.items.some((item) => item.n === Number(number.value))) &&
      (!since.value || new Date(attempt.startedAt).toISOString().slice(0, 10) >= since.value) &&
      (!status.value || (status.value === 'wrong' ? wrong(attempt) > 0 : attempt.status === status.value)));
    const finished = filtered.filter((attempt) => attempt.status === 'finished' && attempt.maxPrimary).slice(0, 10);
    list.replaceChildren(
      finished.length > 1 ? h('details.card', h('summary', 'Сравнить последние результаты'),
        h('ul.mt', finished.map((attempt) => h('li', fmtDate(attempt.finishedAt), ' ',
          h('meter', { min: 0, max: attempt.maxPrimary, value: attempt.primary, 'aria-label': 'Набранные первичные баллы' }),
          ` ${attempt.primary}/${attempt.maxPrimary}`)))) : null,
      filtered.length ? filtered.map((attempt) => {
        const answered = attempt.items.filter((item) => item.answered).length;
        const seconds = attempt.items.reduce((sum, item) => sum + (item.secondsSpent || 0), 0);
        const mistakes = wrong(attempt);
        const names = [...new Set(attempt.items.map((item) => item.n))].map((n) => taskMeta(n)?.title).filter(Boolean);
        return h('article.card.stack', h('h2', h('a', { href: '/solve/' + attempt._id }, attempt.title || 'Тренировка')),
          h('p.muted', `${fmtDate(attempt.startedAt)} · Ответов: ${answered}/${attempt.items.length} · Ошибок: ${mistakes}${seconds ? ' · Время на карточках: ' + formatDuration(seconds) : ''}`),
          h('p.small', names.join(', ')), h('div.row',
            h('a.btn.btn-primary', { href: '/solve/' + attempt._id }, attempt.status === 'active' ? 'Продолжить' : 'Посмотреть разбор'),
            attempt.status === 'finished' ? h('span.muted', `Балл: ${attempt.primary}/${attempt.maxPrimary}`) : null,
            attempt.status === 'finished' && !attempt.assignment ? h('button.btn.btn-ghost', { type: 'button', onclick: (event) =>
              btnLoading(event.currentTarget, () => replay(attempt._id, false)) }, 'Повторить') : null,
            attempt.status === 'finished' && mistakes && !attempt.assignment ? h('button.btn.btn-ghost', { type: 'button', onclick: (event) =>
              btnLoading(event.currentTarget, () => replay(attempt._id, true)) }, 'Только ошибки') : null));
      }) : h('p.muted', items.length ? 'По этим фильтрам тренировок нет' : 'Ты ещё не начинал тренировки. Начни с короткой диагностики.'),
    );
  }
  for (const control of [number, status, since]) control.addEventListener('change', draw);
  draw();
  return h('div.study-flow.stack', pageHead('История тренировок', 'До 100 последних попыток'),
    h('div.row', field('Тема', number), field('Результат', status), field('Начиная с даты', since)), list);
}
