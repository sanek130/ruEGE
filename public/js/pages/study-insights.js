import { onboardingKey } from './onboarding.js';
import { readLocal } from '../bookmarks.js';
import { api, btnLoading, fmtDate, h, navigate, pageHead, store, tag, taskMeta } from '../core.js';
import { planTopics, scoreRange, skillGroups, skillStatus } from '/shared/preparation.js';

const names = { new: 'Не начато', learning: 'В процессе', gap: 'Критический пробел', review: 'Требует повтора', confident: 'Уверенно освоено' };
const title = (n) => taskMeta(n)?.title || 'Тема';
const training = (n) => '/trainer' + (n ? '?n=' + n : '');
const link = (href, label) => h('a.btn.btn-ghost', { href }, label);
const profile = () => store.user ? api('/stats/me') : null;

export async function skills() {
  const stats = await profile();
  const byN = new Map((stats?.byN || []).map((row) => [row.n, row]));
  const search = h('input.input', { type: 'search', placeholder: 'Тема или номер' });
  const filter = h('select.input', null, [['', 'Все'], ['gap', 'Слабые'], ['review', 'Требуют повтора'], ['confident', 'Освоенные']].map(([value, name]) =>
    h('option', { value }, name)));
  const list = h('div.stack');
  function draw() {
    const term = search.value.toLowerCase().trim().replace(/^№\s*/, '');
    const cards = skillGroups.flatMap(([label, ns]) => {
      const tiles = ns.flatMap((n) => {
        const row = byN.get(n);
        const status = skillStatus(row);
        if (filter.value && filter.value !== status) return [];
        if (term && (/^\d+$/.test(term) ? String(n) !== term : ![label, title(n)].join(' ').toLowerCase().includes(term))) return [];
        return [h('article.card.stack', h('h3', '№' + n + '. ' + title(n)),
          h('div.row', tag(names[status], status === 'gap' ? 'bad' : status === 'review' ? 'warn' : status === 'confident' ? 'ok' : '')),
          row ? h('div.stack',
            h('p', `Точность по теме: ${row.accuracy ?? row.percent}% · решено: ${row.solved} · с ошибками: ${row.solved - row.correct}`),
            h('p.small.muted', `Повторных ошибок: ${row.mistakes?.repeats || 0}${row.lastAt ? ' · Последняя работа: ' + fmtDate(row.lastAt) : ''}`),
            h('progress', { max: 100, value: row.accuracy ?? row.percent, 'aria-label': 'Точность по теме' })) : null,
          h('div.row', link(n === 27 ? '/essay' : training(n), status === 'gap' || status === 'review' ? 'Повторить' : status === 'new' ? 'Начать' : 'Закрепить')))];
      });
      return tiles.length ? [h('section.stack', h('h2', label), h('div.grid.grid-auto', tiles))] : [];
    });
    list.replaceChildren(...(cards.length ? cards : [h('p.muted', 'По этим фильтрам тем нет')]));
  }
  search.addEventListener('input', draw);
  filter.addEventListener('change', draw);
  draw();
  return h('div.study-flow.stack', pageHead('Карта навыков', 'Прогресс по номерам ЕГЭ'),
    stats ? null : h('p.muted', 'Войдите, чтобы увидеть статистику по своим решениям.'),
    h('div.row', h('label.field', h('span.label', 'Поиск'), search), h('label.field', h('span.label', 'Статус'), filter)), list);
}

export async function diagnostic() {
  const { active, result } = await api('/attempts/diagnostic/latest');
  const begin = h('button.btn.btn-primary', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, async () => {
    const { attempt } = await api('/attempts', { method: 'POST', body: { diagnostic: true } });
    navigate('/solve/' + attempt._id + '?from=/diagnostic');
  }) }, result ? 'Пройти заново' : 'Начать диагностику');
  const weakest = result?.byGroup.filter((row) => row.priority).slice(0, 5) || [];
  const strongest = result?.byGroup.filter((row) => row.percent >= 80) || [];
  return h('div.study-flow.stack', pageHead('Входная диагностика', 'Предварительная оценка подготовки по короткой подборке'),
    h('section.card.stack', h('p', 'До 18 заданий из разных разделов. Ответы сохраняются, разбор откроется после завершения.'),
      h('div.row', active ? link('/solve/' + active + '?from=/diagnostic', 'Продолжить диагностику') : begin)),
    result ? h('section.card.stack', h('h2', `${result.level || 'Нет оценки'}${result.percent == null ? '' : ' · ' + result.percent + '% набранных баллов'}`),
      weakest.length ? h('ul', weakest.map((row) => h('li', `${row.label} · ${row.percent}%`))) : h('p', 'В выполненной подборке пробелы не выявлены.'),
      strongest.length ? h('p', 'Сильные разделы: ' + strongest.map((row) => row.label).join(', ')) : null,
      h('div.row', weakest[0] ? link(training(weakest[0].priority), 'Начать с темы: ' + title(weakest[0].priority)) : null,
        link('/study-plan', 'Мой план подготовки'))) : null);
}

export async function studyPlan() {
  const [stats, { result }] = await Promise.all([profile(), api('/attempts/diagnostic/latest')]);
  const key = 'ruege:study-plan:' + (store.user?._id || 'guest');
  let prefs;
  try { prefs = JSON.parse(localStorage.getItem(key)); } catch { /* browser storage unavailable */ }
  const time = h('input.input', { type: 'number', min: 15, max: 600, required: true, value: prefs?.time || 90 });
  const goal = h('input.input', { type: 'number', min: 1, max: 100, required: true, value: prefs?.goal || 80 });
  const term = h('select.input', null, [2, 4, 8].map((value) => h('option', { value, selected: value === (prefs?.term || 4) }, value + ' недель')));
  const output = h('div.stack');
  const priorities = planTopics(stats?.byN || [], result);
  const chosen = readLocal(onboardingKey(), {})?.weak;
  if (chosen && taskMeta(chosen) && !priorities.some((row) => row.n === chosen)) {
    if (priorities.length >= 3) priorities.pop();
    priorities.push({ n: chosen, reason: 'Вы выбрали эту тему в настройке плана' });
  }
  function draw() {
    const days = Math.min(5, Math.max(1, Math.floor(Number(time.value) / 15)));
    const taskCount = Math.max(5, Math.min(15, Math.floor(Number(time.value) / days / 2)));
    const need = priorities[0]?.n;
    const last = stats?.recentExams?.[0]?.score;
    output.replaceChildren(
      h('section.card.stack', h('h2', 'Сегодня'),
        h('div.row', link(need ? '/theory/zadanie-' + need : '/quick-notes', 'Повторить правило'), link(training(need), 'Решить задания'),
          stats?.totals.openMistakes ? link('/mistakes', 'Разобрать ошибки') : link(need ? '/theory-test?n=' + need : '/theory-test', 'Проверить теорию')),
        need ? h('p', `Начните с темы «${title(need)}». ${priorities[0].reason}.`) : h('p', 'Пройдите диагностику, чтобы уточнить первые темы.')),
      h('section.card.stack', h('h2', 'Ближайшая неделя'),
        h('p', `${days} занятий. Ориентир — до ${taskCount} заданий за занятие.`),
        priorities.length ? h('ol', priorities.map((row) => h('li', h('a', { href: training(row.n) }, title(row.n)), ' · ' + row.reason))) : link('/diagnostic', 'Пройти диагностику'),
        h('p', Number(time.value) >= 45 ? 'В конце недели можно выделить 20 минут на мини-вариант.' : 'Сначала поработайте над одной темой и повторите ошибки.')),
      h('section.card.stack', h('h2', 'Горизонт подготовки'),
        h('p', `План на ${term.value} нед. · цель ${goal.value} тестовых баллов.`),
        last != null ? h('p', `Последний полный вариант: ${last}. ${last < Number(goal.value) ? 'Сначала закрепите слабые темы.' : 'Поддерживайте результат пробниками.'}`) : null,
        link('/variants', 'Выбрать контрольный вариант')));
  }
  draw();
  return h('div.study-flow.stack', pageHead('План подготовки', 'Рекомендации по диагностике, ошибкам и точности'),
    h('form.card.stack', { onsubmit: (event) => {
      event.preventDefault();
      try { localStorage.setItem(key, JSON.stringify({ time: Number(time.value), goal: Number(goal.value), term: Number(term.value) })); } catch { /* browser storage unavailable */ }
      draw();
    } }, h('div.row',
      h('label.field', h('span.label', 'Минут в неделю'), time),
      h('label.field', h('span.label', 'Цель в баллах'), goal),
      h('label.field', h('span.label', 'Срок'), term)),
    h('div.row', h('button.btn.btn-primary', { type: 'submit' }, 'Обновить план'))), output);
}

export async function forecast() {
  const stats = await profile();
  const recent = stats?.recentExams || [];
  const range = scoreRange(recent.map((row) => row.score));
  const priorities = planTopics(stats?.byN || []);
  const strongest = (stats?.byN || []).filter((row) => row.solved >= 5 && (row.accuracy ?? row.percent) >= 80);
  return h('div.study-flow.stack', pageHead('Прогноз подготовки', 'Ориентир по завершённым полным вариантам'),
    h('section.card.stack', h('h2', range ? `Ориентировочная зона: ${range.low}–${range.high}` : 'Пока мало данных'),
      h('p', range ? 'Диапазон охватывает результаты последних полных вариантов и расширен на 5 баллов с каждой стороны. Он обновляется после нового полного варианта.' : 'Решите хотя бы два полных варианта в аккаунте, чтобы появился диапазон.'),
      recent.length ? h('ul', recent.map(({ score, at }) => h('li', `${fmtDate(at)} · ${score} баллов`))) : null,
      link('/variants', 'Выбрать полный вариант')),
    strongest.length ? h('p', 'Сильные темы: ' + strongest.map(({ n }) => title(n)).join(', ')) : null,
    priorities.length ? h('section.card.stack', h('h2', 'Что повторить первым'), h('ul', priorities.map(({ n, reason }) =>
      h('li', h('a', { href: training(n) }, title(n)), ' · ' + reason)))) : null);
}
