import { event } from '../telemetry.js';
import { h, pageHead, fmtDateTime } from '../core.js';
import { essayMetrics } from '/shared/essay.js';

const steps = [
  ['Проблема', 'Сформулируйте вопрос, на который отвечает автор.'],
  ['Позиция автора', 'Запишите ответ автора на этот вопрос своими словами.'],
  ['Комментарий', 'Приведите два примера из текста, поясните каждый и объясните связь между ними.'],
  ['Своё отношение', 'Сформулируйте, согласны ли вы с автором, и обоснуйте ответ.'],
  ['Самопроверка', 'Перечитайте текст, проверьте переходы, орфографию и пунктуацию.'],
];
const storageKey = 'ruege:essay-workspace';

export function page() {
  let draft = {};
  try { draft = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { /* browser storage unavailable */ }
  const versions = Array.isArray(draft.versions) ? draft.versions : [];
  const checks = new Set(draft.checks || []);
  const textArea = (attrs, value) => {
    const input = h('textarea.input', attrs);
    input.value = value || '';
    return input;
  };
  const source = textArea({ rows: 8, placeholder: 'Вставьте исходный текст' }, draft.source);
  const writing = textArea({ rows: 16, lang: 'ru', spellcheck: true }, draft.writing);
  const counter = h('p.small', { role: 'status' });
  const status = h('p.small', { role: 'status' });
  const comparison = h('div.grid.grid-2');
  const history = h('select.input', { 'aria-label': 'Версия для сравнения' });
  const plan = h('div.stack', null, steps.map(([label, hint], index) => h('label.field',
    h('span.label', label), h('span.small.muted', hint),
    textArea({ rows: 2 }, draft.plan?.[index]))));
  function persist(show = false) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        source: source.value, writing: writing.value, checks: [...checks], versions,
        plan: [...plan.querySelectorAll('textarea')].map((field) => field.value),
      }));
      if (show) event('essay.save');
      if (show) status.textContent = 'Черновик сохранён';
    } catch { status.textContent = 'Не удалось сохранить черновик в этом браузере'; }
  }
  function compare() {
    const version = versions[Number(history.value)];
    comparison.replaceChildren(...(history.value !== '' && version ? [
      h('section.card', h('h3', 'Сохранённая версия'), h('p.essay-version', version.writing)),
      h('section.card', h('h3', 'Текущий черновик'), h('p.essay-version', writing.value)),
    ] : []));
  }
  function update() {
    const { words, characters } = essayMetrics(writing.value);
    counter.textContent = `Слов: ${words} · Знаков: ${characters}` + (words < 150 ? ' · Меньше 150 слов' : '');
    compare();
    persist();
  }
  function refreshHistory() {
    history.replaceChildren(h('option', { value: '' }, 'Выбрать версию'), ...versions.map((version, index) =>
      h('option', { value: index }, fmtDateTime(version.at))));
    compare();
  }
  refreshHistory();
  writing.addEventListener('input', update);
  source.addEventListener('input', () => persist());
  plan.addEventListener('input', () => persist());
  history.addEventListener('change', compare);
  update();
  return h('div.study-flow.stack', pageHead('Конструктор сочинения', 'Соберите план, напишите текст и проверьте черновик'),
    h('div.grid.grid-2.essay-workspace',
      h('section.card.stack', h('label.field', h('span.label', 'Исходный текст'), source), h('h2', 'План'), plan),
      h('section.card.stack', h('label.field', h('span.label', 'Текст сочинения'), writing), counter,
        h('div.row',
          h('button.btn.btn-primary', { type: 'button', onclick: () => persist(true) }, 'Сохранить черновик'),
          h('button.btn.btn-ghost', { type: 'button', onclick: () => {
            if (!writing.value.trim()) { status.textContent = 'Добавьте текст сочинения'; return; }
            versions.unshift({ at: new Date().toISOString(), writing: writing.value });
            if (versions.length > 10) versions.pop();
            refreshHistory();
            persist(true);
          } }, 'Сохранить версию')), status)),
    h('details.card', h('summary', 'Чек-лист самопроверки'),
      h('div.stack.mt', steps.map(([label], index) => h('label.row',
        h('input', { type: 'checkbox', checked: checks.has(index), onchange: (event) => {
          if (event.target.checked) checks.add(index); else checks.delete(index);
          persist();
        } }), label)))),
    h('section.card.stack', h('h2', 'Сравнить версии'), history, comparison));
}
