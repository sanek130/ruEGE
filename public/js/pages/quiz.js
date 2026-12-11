import { h, icon, api, onCleanup, pageHead, empty, taskMeta, store } from '../core.js';
import { createTaskView } from '../engine/task.js';

export async function quizPage(params, mode) {
  const rules = mode === 'drill';
  const title = rules ? 'Тренинг теории' : 'Нарешка теории';
  const path = '/' + mode;
  const current = params.n || params.cat;
  const aliases = { stress: 4, paronym: 5, lexnorm: 6, morph: 7, syntax: 8, roots: 9, prefixes: 10, suffixes: 11,
    endings: 12, neni: 13, separate: 14, nn: 15, punct16: 16, punct17: 17, punct18: 18, punct19: 19, punct20: 20, punct21: 21 };
  const n = Number(current) || aliases[current];
  if (!current) {
    const items = await api(path + (rules ? '/categories' : '/meta'));
    return h('div',
    pageHead(title, rules ? 'Выбирайте верное утверждение и сразу сверяйтесь с правилом.' : 'Тренируйте один навык за раз на слове, фразе или коротком отрывке.'),
    h('div.workspace-topic-grid', items.map((item) => h('a.workspace-topic', { href: path + '/' + item.n },
      h('div.workspace-topic-top', h('span', String(item.n).padStart(2, '0')), icon('chevronR', 14)), h('strong', item.title)))));
  }
  const meta = taskMeta(n);
  if (!meta) return empty('Такого номера нет', '', h('a.btn.btn-primary', { href: path }, 'К списку тем'));
  const counter = h('span.muted.small', { role: 'status' });
  const body = h('div.drill-body');
  let view, question, previous, busy = false, done = false, disposed = false;
  let optionLabels = [];
  let answered = 0, right = 0;
  let review = false, reviewCount = 0;
  const modeButton = h('button.btn.btn-ghost.btn-sm', { type: 'button', hidden: true, onclick: () => {
    if (busy) return;
    review = !review;
    previous = undefined;
    answered = 0;
    right = 0;
    updateCounter();
    paintReview();
    next(true);
  } });
  function paintReview() {
    modeButton.hidden = !review && !reviewCount;
    modeButton.textContent = review ? 'Все упражнения' : 'Повторить ошибки · ' + reviewCount;
    modeButton.setAttribute('aria-pressed', String(review));
  }
  let choices = [];
  const updateCounter = () => { counter.textContent = answered ? `Верно ${right} из ${answered}` : 'Выберите один ответ'; };
  updateCounter();
  onCleanup(() => { disposed = true; view?.destroy(); document.removeEventListener('keydown', keys); });
  function keys(e) {
    if (e.target.closest?.('input,textarea,select,[contenteditable],.modal-wrap,.pop')) return;
    if (!e.ctrlKey && !e.altKey && !e.metaKey && !done && /^[1-4]$/.test(e.key) && choices[Number(e.key) - 1]) {
      e.preventDefault(); choices[Number(e.key) - 1].click();
    }
    if (done && e.key === 'Enter' && !e.target.closest?.('button,a')) { e.preventDefault(); next(true); }
  }
  document.addEventListener('keydown', keys);

  async function next(focus = false) {
    if (busy) return;
    busy = true;
    view?.destroy();
    view = null;
    choices = [];
    done = false;
    body.replaceChildren(h('p.muted', 'Загрузка…'));
    try {
      const params = new URLSearchParams();
      if (previous != null) params.set('previous', previous);
      if (review) params.set('review', '1');
      const data = await api(`${path}/${n}/next?` + params, { silent: true });
      if (disposed) return;
      reviewCount = data.reviewCount || 0;
      paintReview();
      question = rules ? data.question : data.exercise;
      if (!question && review) {
        body.replaceChildren(empty('Ошибки этой темы повторены', 'Можно вернуться ко всем упражнениям.',
          h('button.btn.btn-primary', { type: 'button', onclick: () => modeButton.click() }, 'Ко всем упражнениям')));
        return;
      }
      previous = question.variant;
      optionLabels = question.options;
      choices = question.options.map((label, index) => h('button.drill-opt.workspace-choice', { type: 'button', onclick: () => choose(index) },
        h('kbd', index + 1), h('span', label)));
      if (question.context) view = createTaskView({ task: { n: 0, _id: question.id, body: question.context }, annotationOnly: true });
      const heading = h('h2.drill-q', { tabindex: '-1' }, question.q);
      body.replaceChildren(heading, view ? h('div.workspace-context', view.el) : null,
        h('div.drill-options', choices),
        h('div.row.mt', h('button.link-btn', { type: 'button', onclick: () => next(true) }, 'Пропустить')));
      if (focus) heading.focus({ preventScroll: true });
    } catch (e) {
      if (!disposed) body.replaceChildren(h('p.muted', e.message), h('button.btn.btn-ghost', { type: 'button', onclick: () => next(true) }, 'Повторить'));
    } finally { busy = false; }
  }

  async function choose(index) {
    if (busy || done) return;
    busy = true;
    choices.forEach((b) => { b.disabled = true; });
    try {
      const r = await api(`${path}/${n}/answer`, { method: 'POST', silent: true, body: rules ? { qid: question.id, chosen: index } : { id: question.id, given: index } });
      if (disposed) return;
      done = true;
      answered++;
      if (r.ok) right++;
      reviewCount = r.reviewCount || 0;
      paintReview();
      updateCounter();
      choices[r.answer].classList.add('is-right');
      if (!r.ok) choices[index].classList.add('is-wrong');
      body.querySelector('.row.mt')?.remove();
      const forward = h('button.btn.btn-primary', { type: 'button', onclick: () => next(true) }, 'Следующий вопрос');
      const notesList = [];
      if (Array.isArray(r.optionNotes) && r.optionNotes.length === optionLabels.length) {
        notesList.push(h('ul.drill-review', optionLabels.map((label, i) => h('li', {
          class: i === r.answer ? 'is-right' : i === index ? 'is-wrong' : '',
        },
          h('span.drill-review-mark', i === r.answer ? icon('check', 14) : i === index ? icon('x', 14) : h('span', '·')),
          h('span.drill-review-text', label),
          r.optionNotes[i] ? h('span.drill-review-note', r.optionNotes[i]) : null))));
      }
      const details = Array.isArray(r.details) && r.details.length
        ? h('div.drill-details', h('h4', 'Разбор'), h('ul', r.details.map((d) => h('li', { class: d.ok ? 'is-ok' : 'is-bad' },
            h('b', d.label), ' ', d.text, d.ok === false ? h('span.muted', ' — не входит в ответ') : null))))
        : null;
      body.append(h('div.drill-explain', { class: 'drill-explain ' + (r.ok ? 'is-ok' : 'is-bad'), role: 'status' },
        h('strong', r.ok ? 'Верно' : 'Неверно. Ответ — ' + r.answerText), h('p', r.explain),
        ...notesList, details,
        h('div.row', forward, h('a.link-btn', { href: '/theory/zadanie-' + n }, 'Открыть правило'))));
      forward.focus({ preventScroll: true });
    } catch (e) {
      if (!disposed) {
        choices.forEach((b) => { b.disabled = false; });
        body.querySelector('.quiz-error')?.remove();
        body.append(h('p.quiz-error', { role: 'alert' }, e.message));
      }
    } finally { busy = false; }
  }

  next();
  return h('div', h('a.link-btn.mb', { href: path }, icon('chevronL', 15), title),
    pageHead(`Задание ${n}. ${meta.title}`, store.user ? '' : 'Войдите, чтобы сохранять результаты.'),
    h('div.drill', h('div.drill-head.row-between', counter, h('div.row', h('span.muted.small', '1–4 · выбор ответа'), modeButton)), body));
}
