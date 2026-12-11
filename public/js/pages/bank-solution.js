import { api, btnLoading, h, md } from '../core.js';
import { createTaskView } from '../engine/task.js';
import { buildExplanation } from '../engine/explain.js';

export function mountSolution(container, session, onChecked) {
  const { id } = session;
  const endpoint = '/attempts/' + id + '/items/0';
  const notice = h('p.small', { role: 'status' });
  let view, timeout, disposed = false, busy = false;

  function save() {
    clearTimeout(timeout);
    session.saving = (session.saving || Promise.resolve()).then(async () => {
      const draft = session.draft;
      if (!draft || session.item.checked) return true;
      try {
        await api(endpoint, { method: 'PUT', body: draft, silent: true });
        if (session.draft === draft) session.draft = null;
        notice.textContent = session.draft ? 'Сохраняется…' : 'Черновик сохранён';
        return true;
      } catch {
        notice.textContent = 'Не удалось сохранить черновик. Попробуйте ещё раз.';
        return false;
      }
    });
    return session.saving;
  }

  function draw() {
    view?.destroy();
    const item = session.item;
    const task = item.task;
    const essay = task.answerType === 'essay';
    const result = item.correct ? 'ok' : item.score > 0 ? 'part' : 'bad';
    view = createTaskView({
      task, state: session.draft?.state || item.state, answer: session.draft?.answer ?? item.answer,
      readonly: item.checked, reveal: Boolean(item.checked && task.revealed), result,
      onChange(state, answer) {
        session.draft = { state: structuredClone(state), answer };
        Object.assign(item, session.draft);
        notice.textContent = 'Сохраняется…';
        clearTimeout(timeout);
        timeout = setTimeout(save, 550);
      },
    });
    const check = h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: (event) =>
      btnLoading(event.currentTarget, async () => {
        if (busy) return;
        if (essay) { await save(); return; }
        const answer = task.answerType === 'word' ? (item.answer || '').trim() : view.getAnswer().trim();
        if (!answer) { notice.textContent = 'Введите ответ.'; return; }
        busy = true;
        const payload = { answer, state: structuredClone(view.getState()) };
        view.el.inert = true;
        clearTimeout(timeout);
        session.checking = (async () => {
          try {
            await session.saving;
            const { item } = await api(endpoint + '/check', { method: 'POST', body: payload, silent: true });
            session.item = item;
            session.draft = null;
            notice.textContent = item.pending ? 'Ответ сохранён. Ключ пока проверяется.' : '';
            onChecked(item);
            if (!disposed) {
              draw();
              container.querySelector('[data-bank-result]')?.focus({ preventScroll: true });
            }
          } catch (error) {
            notice.textContent = error.message;
          } finally {
            busy = false;
            if (!disposed) view.el.inert = false;
            else if (session.draft) void save();
          }
        })();
        await session.checking;
        session.checking = null;
      }),
    }, essay ? 'Сохранить черновик' : 'Проверить ответ');
    container.replaceChildren(h('div.task-instr', { html: md(task.instruction || '') }), view.el,
      item.checked && !item.pending ? h('div.study-answer', { 'data-bank-result': '', tabindex: '-1' },
        h('strong', item.correct ? 'Верно' : item.score > 0 ? 'Частично верно' : 'Неверно'),
        h('p', `Ваш ответ: ${item.answer || '—'} · Баллы: ${item.score} из ${item.max}`),
        buildExplanation(task, view)) : null,
      item.checked ? null : h('div.row', check),
      notice);
    if (item.checked && item.pending) notice.textContent = 'Ответ сохранён. Ключ пока проверяется.';
  }

  draw();
  return () => {
    disposed = true;
    view.destroy();
    if (!busy) void save();
  };
}
