import { h, pageHead } from '../core.js';

export const examCards = [
  ['Что взять', 'Заранее положите документ и письменные принадлежности по памятке вашей школы. Остальные разрешённые предметы сверьте с инструкцией для пункта проведения экзамена.'],
  ['Как распределить время', 'На пробнике запишите, сколько занимают задания, перенос ответов и сочинение. Выделите резерв на проверку и проверьте план ещё на одном варианте.'],
  ['Если застряли на задании', 'Отметьте номер и продолжайте. На втором проходе перечитайте формулировку и проверьте, какой формат ответа требуется.'],
  ['Как сохранить баллы за сочинение', 'Сформулируйте позицию автора. Приведите два примера из текста, поясните их и объясните связь. Обоснуйте своё отношение к позиции.'],
  ['Частые ошибки в сочинении', 'Проверьте, не свёлся ли комментарий к пересказу. Убедитесь, что оба примера объяснены, связь раскрыта, а аргумент поддерживает вашу мысль.'],
  ['Проверка за 10 минут', 'Сверьте номера и формат ответов. Затем прочитайте сочинение по абзацам: отдельно проверьте смысл, пропуски слов, окончания и знаки препинания.'],
  ['Если мешает волнение', 'Остановитесь на несколько секунд, сделайте спокойный выдох и выберите одно конкретное действие: перечитать вопрос, подчеркнуть ключевое слово или перейти к знакомому заданию.'],
  ['Накануне', 'Проверьте маршрут и время выхода. Соберите вещи и оставьте на вечер только короткое повторение знакомых правил.'],
  ['Утром', 'Проверьте документ, письменные принадлежности и маршрут. Выезжайте с запасом времени и оставьте сложные темы на потом.'],
];
const key = 'ruege:exam-prep:saved';

export function page({ query = {} } = {}) {
  let saved = new Set();
  try { saved = new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { /* browser storage unavailable */ }
  const selected = /^\d+$/.test(query.card || '') ? Number(query.card) : null;
  const onlySaved = h('input', { type: 'checkbox' });
  const list = h('div.grid.grid-2');
  function draw() {
    const visible = examCards.flatMap(([title, text], index) => (onlySaved.checked && !saved.has(index)) || (selected != null && selected !== index) ? [] : [
      h('article.card.stack', h('h2', title), h('p', text),
        h('div.row', h('button.btn.btn-ghost', { type: 'button', 'aria-pressed': String(saved.has(index)), onclick: (event) => {
          if (saved.has(index)) saved.delete(index); else saved.add(index);
          try { localStorage.setItem(key, JSON.stringify([...saved])); } catch { /* browser storage unavailable */ }
          if (onlySaved.checked) draw();
          else {
            event.currentTarget.textContent = saved.has(index) ? 'Убрать закладку' : 'В закладки';
            event.currentTarget.setAttribute('aria-pressed', String(saved.has(index)));
          }
        } }, saved.has(index) ? 'Убрать закладку' : 'В закладки'))),
    ]);
    list.replaceChildren(...(visible.length ? visible : [h('p.muted', 'Закладок пока нет')]));
  }
  onlySaved.addEventListener('change', draw);
  draw();
  return h('div.study-flow.stack', pageHead('Перед экзаменом', 'Памятки для подготовки, дня экзамена и проверки работы'),
    selected != null ? h('a.link-btn', { href: '/exam-prep' }, 'Все памятки') : h('label.row', onlySaved, 'Только закладки'), list);
}
