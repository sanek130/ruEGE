import { h, icon, api, store, pageHead, empty, toast, md, taskMeta, pluralN } from '../core.js';
import { createTaskView } from '../engine/task.js';

// «Нарешка теории»: отработка механики конкретного номера задания.
// Бесконечный поток упражнений + точность по номеру. Экрана «конец» нет.

export async function index({ params }) {
  if (params?.n) return play(Number(params.n));
  const meta = await api('/practice/meta');
  const subj = store.meta?.subjects.find((s) => s.slug === 'russian');
  const order = (subj?.tasks || []).map((t) => t.n);
  const rows = meta.sort((a, b) => order.indexOf(a.n) - order.indexOf(b.n));
  return h('div',
    pageHead('Нарешка теории',
      'Отработка механики каждого номера: один вопрос за раз, мгновенная проверка и разбор. Продолжать можно бесконечно.',
      store.user ? null : h('a.btn.btn-primary', { href: '/login' }, 'Войти, чтобы играть')),
    h('div.grid.grid-auto', rows.map((m) => {
      const t = taskMeta(m.n);
      return h('a.drill-card', { href: `/practice/${m.n}` },
        h('span.drill-count', 'Задание ' + m.n),
        h('b', t?.title || m.title),
        h('span.muted.small', m.hint),
        h('span.muted.small', `${pluralN(m.count, 'задание', 'задания', 'заданий')} в банке`),
        m.solved ? h('span.muted.small', `${pluralN(m.solved, 'эталон', 'эталона', 'эталонов')} проверено`) : null,
      );
    })),
  );
}

async function play(n) {
  const meta = taskMeta(n);
  if (!meta) return empty('Такого номера нет', 'Выберите задание из списка.', h('a.btn.btn-primary', { href: '/practice' }, 'К нарешке'));
  if (!store.user) {
    return empty('Нужен аккаунт', 'Войдите, чтобы считалась точность по номеру и серия.',
      h('a.btn.btn-primary', { href: '/login' }, 'Войти'));
  }

  const state = { answered: 0, correct: 0, streak: 0, best: 0 };
  const head = h('div.drill-head');
  const body = h('div.drill-body');
  const root = h('div.drill', head, body);
  let locked = false;

  const acc = () => (state.answered ? Math.round((state.correct / Math.max(1, state.answered)) * 100) : 0);

  const drawHead = () => {
    head.replaceChildren(
      h('div.row-between',
        h('span.muted.small', `вопрос ${state.answered + 1} · без конца`),
        h('span.drill-stats',
          h('span', icon('check', 14), ` ${state.correct}/${state.answered}`),
          h('span', `${acc()}%`),
          h('span.fire', icon('fire', 14), ` ${state.streak}`)),
      ),
      h('div.drill-progress', h('i', { style: { width: acc() + '%' } })),
    );
  };

  const nextBtn = () => h('button.btn.btn-primary', { type: 'button', onclick: next }, 'Дальше', icon('chevronR', 16));

  function after(r) {
    return h('div', { class: 'drill-explain ' + (r.ok ? 'is-ok' : 'is-bad') },
      h('b', r.ok ? 'Верно!' : 'Неверно.'),
      h('p', { class: 'drill-right' }, 'Правильный ответ: ', h('b', String(r.answer ?? '—'))),
      r.explain ? h('div.prose.drill-why', { html: md(r.explain) }) : h('p.muted.small', 'Разбора к этому заданию пока нет — оно помечено как спорное.'),
      h('div.row.mt', nextBtn()),
    );
  }

  function applyResult(r) {
    state.answered++;
    if (r.ok) { state.correct++; state.streak++; } else state.streak = 0;
    state.best = Math.max(state.best, state.streak);
    drawHead();
  }

  async function next() {
    locked = false;
    drawHead();
    body.replaceChildren(h('p.muted', 'Загрузка…'));
    let ex;
    try { ({ exercise: ex } = await api(`/practice/${n}/next`)); }
    catch (e) {
      body.replaceChildren(h('div.empty',
        h('h3', 'Упражнений пока нет'),
        h('p.muted', e.message || 'Для этого номера эталон ещё проверяется.'),
        h('a.btn.btn-ghost', { href: '/practice' }, 'Выбрать другой номер')));
      return;
    }

    if (ex.kind === 'rules') {
      const cards = ex.options.map((o, i) => h('button.drill-opt', { type: 'button', onclick: () => choose(i) }, o));
      const [lead, ...rest] = String(ex.q).split('\n\n');
      body.replaceChildren(
        h('h2.drill-q', lead),
        rest.length ? h('blockquote.drill-quote', rest.join('\n\n')) : null,
        h('div.drill-options', cards),
      );
      async function choose(i) {
        if (locked) return; locked = true;
        cards.forEach((b) => { b.disabled = true; });
        try {
          const r = await api(`/practice/${n}/answer`, { method: 'POST', body: { id: ex.id, given: i } });
          applyResult(r);
          const right = Number(r.answer);
          cards[right]?.classList.add('is-right');
          if (i !== right) cards[i]?.classList.add('is-wrong');
          body.append(after(r));
        } catch (e) { toast(e.message || 'Ошибка', 'error'); locked = false; }
      }
      return;
    }

    let t = null;
    try { ({ task: t } = await api('/tasks/' + ex.taskId)); } catch { t = null; }
    if (!t) { body.replaceChildren(h('p.muted', 'Задание недоступно.'), nextBtn()); return; }

    const view = createTaskView({ task: t, state: {}, onChange: () => {} });
    const resBox = h('div');
    const checkBtn = h('button.btn.btn-primary', { type: 'button' }, 'Проверить');
    checkBtn.addEventListener('click', async () => {
      if (locked) return; locked = true; checkBtn.disabled = true;
      try {
        const r = await api(`/practice/${n}/answer`, { method: 'POST', body: { id: ex.id, given: view.getAnswer() } });
        applyResult(r);
        view.el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        resBox.replaceChildren(after(r));
      } catch (e) { toast(e.message || 'Ошибка', 'error'); locked = false; checkBtn.disabled = false; }
    });

    body.replaceChildren(
      h('div.task-instr', { html: md(t.instruction || '') }),
      h('div.card.stack', view.el, h('div.row.mt', checkBtn)),
      resBox,
    );
  }

  drawHead();
  next();

  return h('div',
    h('div.row-between.mb',
      h('a.link-btn', { href: '/practice' }, icon('chevronL', 15), 'Все номера'),
      h('a.link-btn', { href: `/theory/zadanie-${n}` }, icon('book', 15), 'Теория к заданию ' + n)),
    h('h1.page-title', `Задание ${n}. ${meta.title}`),
    h('p.page-sub.mb', meta.max + ' ' + (meta.max === 1 ? 'балл' : meta.max < 5 ? 'балла' : 'баллов') + ' на экзамене'),
    root,
  );
}