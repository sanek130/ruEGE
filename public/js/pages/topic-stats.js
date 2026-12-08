import { api, fmtDate, h, pageHead, store, subject } from '../core.js';
import { formatDuration } from '/shared/study-clock.js';
import { skillStatus } from '/shared/preparation.js';

const statuses = { new: 'Не начато', learning: 'В процессе', gap: 'Критический пробел', review: 'Требует повтора', confident: 'Освоено' };

export async function page() {
  if (!store.user) return h('div.study-flow.stack', pageHead('Статистика по темам'),
    h('a.btn.btn-primary', { href: '/login?next=/topic-stats' }, 'Войти и посмотреть прогресс'));
  const stats = await api('/stats/me');
  const byN = new Map(stats.byN.map((row) => [row.n, row]));
  const studied = stats.byN.filter((row) => row.solved > 0);
  const errors = [...studied].sort((a, b) => (b.solved - b.correct) - (a.solved - a.correct)).filter((row) => row.solved > row.correct).slice(0, 5);
  const totalErrors = studied.reduce((sum, row) => sum + row.solved - row.correct, 0);
  const title = (n) => subject().tasks.find((topic) => topic.n === n)?.title;
  return h('div.study-flow.stack', pageHead('Статистика по темам', 'Точность, повторные ошибки и время на задания'),
    h('details.card', h('summary', 'Графики по темам'),
      h('div.grid.grid-2.mt',
        h('section.stack', h('h2', 'Доля верных ответов'), studied.length ? studied.map((row) => {
          const value = Math.round(100 * row.correct / row.solved);
          return h('div.stack', h('span', `№${row.n}. ${title(row.n)} · ${value}%`),
            h('meter', { min: 0, max: 100, value, 'aria-label': title(row.n) }));
        }) : h('p.muted', 'Пока нет проверенных заданий.')),
        h('section.stack', h('h2', 'Темы с наибольшей долей ошибок'),
          errors.length ? errors.map((row) => {
            const value = Math.round((row.solved - row.correct) * 100 / totalErrors);
            return h('div.stack', h('span', `№${row.n}. ${title(row.n)} · ${value}% всех ошибок`),
              h('meter', { min: 0, max: 100, value, 'aria-label': title(row.n) }));
          }) : h('p.muted', 'Ошибки ещё не зафиксированы.')))),
    h('div.grid.grid-auto', subject().tasks.map((topic) => {
      const row = byN.get(topic.n);
      const status = skillStatus(row);
      return h('article.card.stack', h('h3', `№${topic.n}. ${topic.title}`), h('p', statuses[status]),
        row?.solved ? h('div.stack',
          h('p', `Решено: ${row.solved} · верно: ${Math.round(100 * row.correct / row.solved)}%`),
          h('p.small.muted', `С ошибками: ${row.solved - row.correct} · повторных ошибок: ${row.mistakes?.repeats || 0}`),
          h('p.small.muted', `Среднее время: ${row.averageSeconds == null ? 'нет замеров' : formatDuration(row.averageSeconds)} · последнее занятие: ${fmtDate(row.lastAt) || '—'}`)) : null,
        h('a.link-btn', { href: topic.n === 27 ? '/essay' : '/trainer?n=' + topic.n },
          status === 'new' ? 'Начать' : status === 'gap' || status === 'review' ? 'Повторить' : 'Закрепить'));
    })));
}
