import { h, icon, api, subject } from '../core.js';
import { topicCatalog } from './train.js';

const links = [
  ['/theory', 'book', 'Конспекты', 'Правила и примеры по каждому номеру'],
  ['/drill', 'bulb', 'Тренинг теории', 'Выберите верное правило'],
  ['/practice', 'edit', 'Нарешка теории', 'Короткие упражнения на применение'],
  ['/me', 'chart', 'Мой прогресс', 'Точность по темам и история'],
];

function sample() {
  const result = h('div.sample-result', { role: 'status' }, 'Один вариант ответа');
  const buttons = ['звонИт', 'звОнит'].map((word, i) => h('button.sample-option', {
    type: 'button', 'aria-pressed': 'false',
    onclick: () => {
      buttons.forEach((b, j) => { b.classList.toggle('sample-right', j === 0); b.classList.toggle('sample-wrong', i === 1 && j === i); b.setAttribute('aria-pressed', String(i === j)); });
      result.textContent = i === 0 ? 'Верно. ЗвонИт, звонИшь, звонЯт.' : 'Ударение падает на И — звонИт.';
    },
  }, h('kbd', String(i + 1)), word));
  return h('div.notebook',
    h('div.notebook-meta', icon('edit', 17), 'Быстрое упражнение', h('span', '№ 04')),
    h('div.notebook-question', 'Куда падает ударение?'),
    h('div.notebook-word', 'звон', h('span', 'и'), 'т'), h('div.sample-options', buttons), result);
}

export async function page() {
  const s = subject();
  const [{ rows }, { items }] = await Promise.all([
    api('/tasks/counts'),
    api('/attempts/mine?limit=8', { silent: true }).catch(() => ({ items: [] })),
  ]);
  const total = rows.reduce((acc, r) => acc + r.count, 0);
  const recent = items.find((a) => a.status === 'active');
  return h('div.workspace-home',
    h('section.workspace-hero',
      h('div.workspace-intro', h('span.workspace-label', icon('book', 15), 'Подготовка к ЕГЭ'),
        h('h1', 'Русский язык'),
        h('p', 'Разберите правила, потренируйтесь на отдельных заданиях и проверьте себя на полном варианте.'),
        h('div.row', h('a.btn.btn-primary', { href: recent ? '/solve/' + recent._id : '/train' }, icon('play', 16), recent ? 'Продолжить решение' : 'Начать тренировку'),
          h('a.btn.btn-ghost', { href: '/variants' }, 'Открыть варианты')),
        h('dl.workspace-counts', [['Номеров ЕГЭ', s.tasks.length], ['Заданий в банке', total.toLocaleString('ru-RU')], ['На пробник', '3 ч 30 мин']].map(([label, value]) => h('div', h('dt', label), h('dd', value))))),
      sample()),
    h('div.row-between.home-subject-bar',
      h('strong', 'Предметы ЕГЭ'), h('a.link-btn', { href: '/subjects' }, 'Все предметы', icon('chevronR', 15))),
    h('div.workspace-columns',
      h('section', h('div.workspace-section-head', h('h2', 'Тренировка по номерам'), h('p', 'Выберите тему, с которой хотите начать.')), topicCatalog(rows)),
      h('aside.workspace-aside', h('h2', 'Режимы подготовки'),
        h('nav.workspace-modes', { 'aria-label': 'Режимы подготовки' }, links.map(([href, sym, label, desc]) => h('a', { href },
          h('span.workspace-mode-icon', icon(sym, 19)), h('span', h('strong', label), h('small', desc)), icon('chevronR', 15)))),
        h('div.workspace-teacher', h('strong', 'Учителям'), h('p', 'Соберите вариант из банка и выдайте его классу.'),
          h('a.link-btn', { href: '/teacher' }, 'Кабинет учителя', icon('chevronR', 15))))));
}
