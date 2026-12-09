import { h, taskMeta } from '../core.js';

// Локальная дата пользователя (а не MSK на сервере)
const pad2 = (v) => String(v).padStart(2, '0');
const day = (offset = 0) => {
  const d = new Date(Date.now() - offset * 86400e3);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export function preparation(st, userId) {
  const key = 'ruege:preparation:' + userId;
  let preferences;
  try { preferences = JSON.parse(localStorage.getItem(key)); } catch { /* browser storage unavailable */ }
  const field = (label, input) => h('label.field', h('span.label', label), input);
  const daily = h('input.input', { type: 'number', min: 1, max: 100, value: preferences?.daily || 10, required: true });
  const weekly = h('input.input', { type: 'number', min: 1, max: 700, value: preferences?.weekly || 50, required: true });
  const exam = h('input.input', { type: 'date', value: preferences?.exam || '' });
  const reminders = h('input', { type: 'checkbox', checked: preferences?.reminders ?? true });
  const summary = h('div.stack', { 'aria-live': 'polite' });
  const weakest = st.byN.filter((row) => row.solved > 0 && row.accuracy < 80).sort((a, b) => a.accuracy - b.accuracy)[0];
  const strongest = st.byN.filter((row) => row.solved >= 5 && row.accuracy >= 80);
  const dailyCounts = Array.from({ length: 28 }, (_, offset) => st.days[day(offset)] || 0);
  const weeks = Array.from({ length: 4 }, (_, index) =>
    dailyCounts.slice(index * 7, index * 7 + 7).reduce((sum, count) => sum + count, 0));
  const today = dailyCounts[0];
  function draw() {
    const remaining = Math.max(0, Number(daily.value) - today);
    const examDays = exam.value ? Math.round((Date.parse(exam.value) - Date.parse(day())) / 86400e3) : null;
    summary.replaceChildren(
      h('strong', remaining ? `Сегодня осталось заданий: ${remaining}` : 'Цель на сегодня выполнена'),
      h('p', `Сегодня решено: ${today} · За последние 7 дней: ${weeks[0]} из ${weekly.value} · Серия: ${st.user.streak?.current || 0} дн.`),
      // Индикатор показывает дневную цель — то же условие, что и текст выше
      h('progress', { value: Math.min(today, Number(daily.value)), max: Number(daily.value), 'aria-label': 'Дневная цель' }),
      examDays != null ? h('p', examDays === 0 ? 'Экзамен сегодня' : examDays > 0 ? `До экзамена: ${examDays} дн.` : 'Указанная дата экзамена прошла') : null,
      reminders.checked && !today && !dailyCounts[1] && dailyCounts.slice(2).some(Boolean) ? h('p', 'Вчера занятий не было. Можно начать с короткой тренировки.') : null,
      weakest ? h('a.link-btn', { href: '/trainer?n=' + weakest.n }, 'Повторить: ' + taskMeta(weakest.n)?.title) : null,
      strongest.length ? h('p', 'Темы с точностью от 80%: ' + strongest.map(({ n }) => taskMeta(n)?.title).filter(Boolean).join(', ')) : null);
  }
  draw();
  const max = Math.max(1, ...weeks);
  return h('section.card.stack.section', h('h2', 'Трекер подготовки'), summary,
    h('details', h('summary', 'Прогресс за четыре недели'),
      h('ul', weeks.map((count, index) => h('li', index === 0 ? 'Последние 7 дней ' : `${day(index * 7 + 6)} — ${day(index * 7)} `,
        h('meter', { min: 0, max, value: count, 'aria-label': 'Решено заданий' }), ` ${count}`)))),
    h('details', h('summary', 'Настроить цели'),
      h('form.stack.mt', { onsubmit: (event) => {
        event.preventDefault();
        try { localStorage.setItem(key, JSON.stringify({ daily: Number(daily.value), weekly: Number(weekly.value), exam: exam.value, reminders: reminders.checked })); } catch { /* browser storage unavailable */ }
        draw();
      } }, h('div.row', field('Заданий в день', daily), field('Заданий в неделю', weekly), field('Дата экзамена', exam)),
      h('label.row', reminders, 'Напоминать о пропущенном дне в кабинете'),
      h('div.row', h('button.btn.btn-primary', { type: 'submit' }, 'Сохранить цели')))));
}
