import { h, pageHead } from '../core.js';
import { gradePlan } from '/shared/grades.js';

const format = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

export function page() {
  const output = h('section.card.stack.mt', { 'aria-live': 'polite' });
  const rows = new Set();
  const list = h('div.stack');
  const count = h('input.input', { type: 'number', min: 0, max: 100, value: 5, required: true });
  const weight = h('input.input', { type: 'number', min: '0.01', step: 'any', value: 20, required: true });
  const target = h('input.input', { type: 'number', min: 2, max: 5, step: 'any', value: '4.5', required: true });
  const field = (label, input) => h('label.field', h('span.label', label), input);
  function add() {
    const row = {
      grade: h('select.input', null, [2, 3, 4, 5].map((value) => h('option', { value, selected: value === 4 }, value))),
      weight: h('input.input', { type: 'number', min: '0.01', step: 'any', value: 20, required: true }),
      points: h('input.input', { type: 'number', min: 0, step: 'any' }),
    };
    const node = h('div.row', field('Оценка', row.grade), field('Вес', row.weight), field('Баллы', row.points),
      h('button.btn.btn-ghost', { type: 'button', onclick: () => { rows.delete(row); node.remove(); output.replaceChildren(); } }, 'Удалить'));
    rows.add(row);
    list.append(node);
  }
  function calculate(event) {
    event.preventDefault();
    const entries = [...rows].map((row) => ({ grade: Number(row.grade.value), weight: Number(row.weight.value) }));
    const result = gradePlan(entries, { count: Number(count.value), weight: Number(weight.value) }, Number(target.value));
    const known = [...rows].filter((row) => row.points.value !== '').map((row) => Number(row.points.value));
    const viable = result.scenarios;
    const plans = [['Минимум пятёрок', viable[0]], ['Сбалансированный', viable[Math.floor((viable.length - 1) / 2)]], ['С запасом', viable.at(-1)]];
    output.replaceChildren(
      h('h2', 'Текущий средний: ' + (result.average == null ? '—' : format.format(result.average))),
      known.length ? h('p', `Набрано баллов по указанным работам: ${format.format(known.reduce((a, b) => a + b, 0))}`) : null,
      viable.length ? h('div.stack', h('p', `Для цели нужно не менее ${format.format(result.neededPoints)} взвешенных баллов в будущих работах.`),
        ...plans.map(([label, row]) => h('p', h('strong', label + ' '), `5 × ${row.fives}, 4 × ${row.fours}, 3 × ${row.threes}. Средний ${format.format(row.projected)}.`))) :
        h('p', 'С заданным числом и весом работ цель недостижима.'),
    );
  }
  add();
  return h('div', pageHead('Сколько пятёрок мне нужно?', 'Рассчитайте средний балл с учётом веса работ'),
    h('form.stack', { onsubmit: calculate }, h('div.grid.grid-2',
      h('section.card.stack', h('h2', 'Текущие оценки'), list, h('button.btn.btn-ghost', { type: 'button', onclick: add }, 'Добавить оценку')),
      h('section.card.stack', h('h2', 'Будущие работы'), field('Количество', count), field('Вес каждой работы', weight), field('Желаемый средний', target))),
    h('div.row', h('button.btn.btn-primary', { type: 'submit' }, 'Рассчитать'))), output);
}
