import { h, icon, api, store, pageHead, empty, toast, md } from '../core.js';
import { createTaskView } from '../engine/task.js';

// «Тренинг теории»: нескончаемый поток вопросов. Экрана «конец» нет —
// после разбора всегда есть кнопка «Дальше», а серия и счёт идут дальше.

async function leaderboard(cat) {
  const box = h('div.leaderboard');
  try {
    const rows = await api(`/drill/${cat}/leaderboard`);
    box.append(
      h('h3.section-title', 'Лучшие серии'),
      rows.length
        ? h('ol.drill-board', rows.map((r) => h('li', { class: r.me ? 'is-me' : '' },
            h('span.rank', r.rank),
            h('span.name', r.name),
            h('span.streak', icon('fire', 14), r.bestStreak),
            h('span.score', `${r.correct}/${r.answered}`),
          )))
        : h('p.muted.small', 'Пока никто не играл в эту категорию. Станьте первым.'),
    );
  } catch {
    box.append(h('p.muted.small', 'Не удалось загрузить таблицу лидеров.'));
  }
  return box;
}

export async function index({ params }) {
  return params?.cat ? play(params.cat) : categories();
}

async function categories() {
  const cats = await api('/drill/categories');
  return h('div',
    pageHead('Тренинг теории',
      'Бесконечный тренажёр по правилам: ударения, паронимы, орфография, пунктуация. Каждый ответ разбирается, серия не обрывается — экрана «конец» нет.',
      store.user ? null : h('a.btn.btn-primary', { href: '/login' }, 'Войти, чтобы играть')),
    h('div.grid.grid-auto', cats.map((c) => h('a.drill-card', { href: `/drill/${c.id}` },
      h('b', c.title),
      h('span.muted.small', c.desc),
      h('span.drill-count', `заданий в банке: ${c.count}`),
    ))),
  );
}

async function play(cat) {
  if (!store.user) {
    return h('div',
      pageHead('Тренинг теории', ''),
      empty('Нужен аккаунт', 'Войдите, чтобы сохранялась серия и вы попадали в таблицу лидеров.',
        h('a.btn.btn-primary', { href: '/login' }, 'Войти')),
    );
  }

  const state = { score: 0, streak: 0, best: 0, answered: 0 };
  const head = h('div.drill-head');
  const body = h('div.drill-body');
  const foot = h('div.drill-foot');
  const root = h('div.drill', head, body, foot);
  let locked = false;

  const drawHead = () => {
    head.replaceChildren(h('div.row-between',
      h('span.muted.small', `вопрос ${state.answered + 1} · без конца`),
      h('span.drill-stats',
        h('span', icon('check', 14), ` ${state.score}`),
        h('span.fire', icon('fire', 14), ` ${state.streak}`),
        state.best > state.streak ? h('span.muted.small', `рекорд ${state.best}`) : null),
    ));
  };

  const nextBtn = (fn) => h('button.btn.btn-primary', { type: 'button', onclick: fn }, 'Дальше', icon('chevronR', 16));

  const after = (ok, rightText, explainText, onNext) => h('div', { class: 'drill-explain ' + (ok ? 'is-ok' : 'is-bad') },
    h('b', ok ? 'Верно!' : 'Неверно.'),
    rightText ? h('p', { class: 'drill-right' }, 'Правильный ответ: ', h('b', rightText)) : null,
    explainText ? h('div.prose.drill-why', { html: md(explainText) }) : null,
    h('div.row.mt', nextBtn(onNext)),
  );

  const applyResult = (r) => {
    state.answered++;
    if (r.ok) { state.score++; state.streak = r.streak ?? state.streak + 1; } else state.streak = 0;
    state.best = Math.max(state.best, r.bestStreak ?? state.streak);
    drawHead();
  };

  async function next() {
    locked = false;
    drawHead();
    body.replaceChildren(h('p.muted', 'Загрузка…'));
    let q;
    try { ({ question: q } = await api(`/drill/${cat}/next`)); }
    catch (e) { body.replaceChildren(h('p.muted', e.message || 'Не удалось получить вопрос')); return; }

    if (q.kind === 'choice') {
      const cards = q.options.map((o, i) => h('button.drill-opt', { type: 'button', onclick: () => choose(i) }, o));
      body.replaceChildren(
        h('h2.drill-q', q.q),
        h('div.drill-options', cards),
      );

      async function choose(i) {
        if (locked) return;
        locked = true;
        cards.forEach((b) => { b.disabled = true; });
        try {
          const r = await api(`/drill/${cat}/answer`, { method: 'POST', body: { qid: q.id, chosen: i } });
          applyResult(r);
          const right = Number(r.answer);
          cards[right]?.classList.add('is-right');
          if (i !== right) cards[i]?.classList.add('is-wrong');
          body.append(after(r.ok, q.options[right], r.explain, next));
        } catch (e) { toast(e.message || 'Ошибка', 'error'); locked = false; }
      }
      return;
    }

    // полное задание: интерактив движка + проверка на сервере
    let t = null;
    try { ({ task: t } = await api('/tasks/' + q.taskId)); } catch { t = null; }
    if (!t) { body.replaceChildren(h('p.muted', 'Задание недоступно.'), h('div.row', nextBtn(next))); return; }

    const view = createTaskView({ task: t, state: {}, onChange: () => {} });
    const resBox = h('div');
    const checkBtn = h('button.btn.btn-primary', { type: 'button' }, 'Проверить');
    checkBtn.addEventListener('click', async () => {
      if (locked) return;
      locked = true;
      checkBtn.disabled = true;
      try {
        const r = await api(`/drill/${cat}/answer`, { method: 'POST', body: { qid: q.id, chosen: view.getAnswer() } });
        applyResult(r);
        resBox.replaceChildren(after(r.ok, r.answer, r.explain, next));
        view.el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      } catch (e) { toast(e.message || 'Ошибка', 'error'); locked = false; checkBtn.disabled = false; }
    });

    body.replaceChildren(
      t.instruction ? h('div.task-instr', { html: md(t.instruction) }) : null,
      h('div.card.stack', view.el, h('div.row.mt', checkBtn)),
      resBox,
    );
  }

  drawHead();
  leaderboard(cat).then((box) => foot.replaceChildren(box));
  next();

  return h('div',
    h('a.link-btn.mb', { href: '/drill' }, icon('chevronL', 15), 'Все категории'),
    root,
  );
}