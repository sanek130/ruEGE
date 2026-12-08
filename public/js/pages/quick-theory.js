import { bookmarkButton } from '../bookmarks.js';
import { api, h, pageHead, taskMeta } from '../core.js';

const groups = [
  ['Орфография', [9, 10, 11, 12, 13, 14, 15]],
  ['Нормы языка', [4, 5, 6, 7, 8]],
  ['Пунктуация', [16, 17, 18, 19, 20, 21]],
  ['Текст и речь', [1, 2, 3, 22, 23, 24, 25, 26]],
  ['Сочинение', [27]],
];

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem('ruege:' + key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('ruege:' + key, JSON.stringify(value)); } catch { /* browser storage unavailable */ }
}

function questions(lessons, n) {
  const [rule, facts, ...examples] = lessons[n];
  const [right, ...wrong] = facts;
  return [{ title: 'Какое утверждение верно?', right, options: [...wrong.slice(0, 1), right, ...wrong.slice(1)], why: rule },
    ...examples.map(([context, prompt, right, wrongA, wrongB, why], index) => ({
      title: context + ' — ' + prompt, right, options: (index % 2 ? [right, wrongA, wrongB] : [wrongA, right, wrongB]).filter(Boolean), why,
    }))];
}

function quiz(items, key, n, onReset) {
  let answers = load(key, {});
  const root = h('div.stack');
  const draw = () => {
    const complete = items.every((_, index) => typeof answers[index] === 'string');
    const score = items.filter((item, index) => answers[index] === item.right).length;
    root.replaceChildren(
      h('p.small', { role: 'status' }, complete ? `Верно ${score} из ${items.length} · ${Math.round(score / items.length * 100)}%` : `Отвечено ${Object.keys(answers).length} из ${items.length}`),
      items.map((item, index) => h('fieldset.card.stack',
        h('legend', item.title),
        h('div.row', item.options.map((option) => h('button.btn.btn-ghost', {
          type: 'button', disabled: typeof answers[index] === 'string', 'aria-pressed': answers[index] === option ? 'true' : 'false',
          onclick: () => { answers[index] = option; save(key, answers); draw(); },
        }, option))),
        typeof answers[index] === 'string' ? h('p', h('strong', answers[index] === item.right ? 'Верно. ' : `Правильный ответ: ${item.right}. `), item.why) : null)),
      complete ? h('div.row',
        score < items.length ? h('button.btn.btn-primary', { type: 'button', onclick: () => {
          answers = Object.fromEntries(Object.entries(answers).filter(([index, answer]) => items[index]?.right === answer));
          save(key, answers); draw();
        } }, 'Повторить только ошибки') : null,
        h('a.btn.btn-ghost', { href: '/train/' + n }, 'К заданиям по теме'),
        h('button.btn.btn-ghost', { type: 'button', onclick: () => { save(key, {}); answers = {}; draw(); onReset?.(); } }, 'Пройти заново')) : null);
  };
  draw();
  return root;
}

export async function tests({ query = {} } = {}) {
  const { lessons } = await api('/theory/quick/lessons');
  const select = h('select.input', null, groups.flatMap(([label, ns]) => ns.map((n) =>
    h('option', { value: n }, label + ' · ' + taskMeta(n).title))));
  if (lessons[Number(query.n)]) select.value = String(Number(query.n));
  const box = h('div.stack');
  function draw() {
    const n = Number(select.value);
    const group = groups.find(([, ns]) => ns.includes(n))[1];
    const next = group[(group.indexOf(n) + 1) % group.length];
    const items = next === n ? questions(lessons, n) : [...questions(lessons, n).slice(0, 3), ...questions(lessons, next).slice(0, 3)];
    box.replaceChildren(h('p.muted', next === n ? 'Вопросы по сочинению' : `Также в тесте: ${taskMeta(next).title.toLowerCase()}`),
      h('div.row', bookmarkButton('test', 'Тест · ' + taskMeta(n).title, '/theory-test?n=' + n)),
      quiz(items, 'theory-test:' + n, n));
  }
  select.addEventListener('change', draw);
  draw();
  return h('div.stack', pageHead('Проверь теорию', 'Короткие тесты с разбором каждого ответа'),
    h('label.field', h('span.label', 'Тема'), select), box);
}

export async function notes({ query: params = {} } = {}) {
  const { lessons } = await api('/theory/quick/lessons');
  let saved = new Set(load('notes:saved', []));
  let known = new Set(load('notes:known', []));
  const query = h('input.input', { type: 'search', placeholder: 'Тема, правило или номер', value: params.n || '' });
  const bookmarks = h('input', { type: 'checkbox' });
  const list = h('div.stack');
  const print = (title, rule, examples) => {
    const sheet = h('article.quick-note-print', h('h1', title), h('p', rule),
      h('ul', examples.map(([context, , right, , , why]) => h('li', `${context} — ${right}. ${why}`))));
    document.body.append(sheet);
    try { window.print(); } finally { sheet.remove(); }
  };
  function draw() {
    const opened = new Set([...list.querySelectorAll('details[data-note][open]')].map((card) => card.dataset.note));
    const search = query.value.toLowerCase().trim();
    const cards = groups.flatMap(([group, ns]) => ns.flatMap((n) => {
      const [rule, , ...examples] = lessons[n];
      const title = taskMeta(n).title;
      if (bookmarks.checked && !saved.has(n)) return [];
      if (search && (/^\d+$/.test(search) ? String(n) !== search :
        ![group, title, rule, ...examples.flat()].join(' ').toLowerCase().includes(search))) return [];
      const toggle = (set, key, button, on, off) => {
        if (set.has(n)) set.delete(n); else set.add(n);
        save(key, [...set]);
        button.textContent = set.has(n) ? on : off;
        if (bookmarks.checked && key === 'notes:saved') draw();
      };
      return h('details.card', { 'data-note': String(n), open: opened.has(String(n)) }, h('summary', `№${n}. ${title}`),
        h('div.stack.mt', h('p', rule),
          h('ul', examples.slice(0, 5).map(([context, , right, , , why]) => h('li', h('strong', context + ' — ' + right), '. ' + why))),
          h('div.row',
            h('button.btn.btn-ghost', { type: 'button', onclick: (event) => toggle(saved, 'notes:saved', event.currentTarget, 'Убрать закладку', 'В закладки') }, saved.has(n) ? 'Убрать закладку' : 'В закладки'),
            h('button.btn.btn-ghost', { type: 'button', onclick: (event) => toggle(known, 'notes:known', event.currentTarget, 'Отмечено как изученное', 'Я это знаю') }, known.has(n) ? 'Отмечено как изученное' : 'Я это знаю'),
            h('button.btn.btn-ghost', { type: 'button', onclick: () => print(title, rule, examples.slice(0, 5)) }, 'Печать / PDF'),
            h('a.btn.btn-ghost', { href: '/train/' + n }, 'Тренировка')),
          h('details', h('summary', 'Мини-тест'), quiz(questions(lessons, n).slice(0, 3), 'notes:quiz:' + n, n))));
    }));
    list.replaceChildren(...(cards.length ? cards : [h('p.muted', 'Конспекты не найдены')]));
  }
  query.addEventListener('input', draw);
  bookmarks.addEventListener('change', draw);
  draw();
  return h('div.stack', pageHead('Повторить за 5 минут', 'Правила, примеры и мини-тесты'),
    h('div.row', h('label.field', h('span.label', 'Поиск по конспектам'), query), h('label.row', bookmarks, 'Только закладки')), list);
}
