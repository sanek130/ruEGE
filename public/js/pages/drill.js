import { h, icon, api, store, navigate, pageHead, empty, toast, curtainIn } from '../core.js';

async function leaderboard(cat) {
  const box = h('div.leaderboard');
  try {
    const rows = await api(`/drill/${cat}/leaderboard`);
    box.append(
      h('h3.section-title', 'Таблица лидеров'),
      rows.length
        ? h('ol.drill-board', rows.map((r) => h('li', { class: r.me ? 'is-me' : '', 'data-flip': '' },
            h('span.rank', r.rank),
            h('span.name', r.name),
            h('span.streak', icon('fire', 14), r.bestStreak),
            h('span.score', `${r.correct}/${r.answered}`),
          )))
        : h('p.muted', 'Пока никто не играл в эту категорию. Станьте первым!'),
    );
  } catch { box.append(h('p.muted', 'Не удалось загрузить таблицу лидеров.')); }
  return box;
}

export async function index({ params }) {
  const cat = params?.cat;
  if (!cat) return categories();
  return play(cat);
}

async function categories() {
  const cats = await api('/drill/categories');
  return h('div',
    pageHead('Тренировка теории', 'Краткие задания на правила, ударения, паронимы и части речи. Один верный ответ, пояснение и таблица лидеров.',
      store.user ? null : h('a.btn.btn-primary', { href: '/login' }, 'Войти, чтобы играть')),
    h('div.grid.grid-auto', cats.map((c) => h('a.drill-card', { href: `/drill/${c.id}` },
      h('b', c.title),
      h('span.muted.small', c.desc),
      h('span.drill-count', `${c.count} вопросов`),
    ))),
  );
}

async function play(cat) {
  if (!store.user) {
    return h('div',
      pageHead('Тренировка теории', ''),
      empty('Нужен аккаунт', 'Войдите, чтобы сохранять стрик и попадать в таблицу лидеров.', h('a.btn.btn-primary', { href: '/login' }, 'Войти')),
    );
  }
  const { questions } = await api(`/drill/${cat}/questions`);
  if (!questions.length) return empty('Нет вопросов', 'В этой категории пока нет заданий.', h('a.btn', { href: '/drill' }, 'К категориям'));

  let i = 0, score = 0, streak = 0, best = 0, locked = false;
  const head = h('div.drill-head');
  const body = h('div.drill-body');
  const foot = h('div.drill-foot');

  const draw = () => {
    if (i >= questions.length) return finish();
    const q = questions[i];
    locked = false;
    head.replaceChildren(
      h('div.row-between',
        h('span.muted.small', `${cat.toUpperCase()} · вопрос ${i + 1} из ${questions.length}`),
        h('span.drill-stats', h('span', icon('check', 14), ` ${score}`), h('span.fire', icon('fire', 14), ` ${streak}`)),
      ),
      h('div.drill-progress', h('i', { style: { width: `${(i / questions.length) * 100}%` } })),
    );
    body.replaceChildren(
      h('h2.drill-q', q.q),
      h('div.drill-options', q.options.map((o) => h('button.drill-opt', {
        type: 'button',
        onclick: () => answer(q, o),
      }, o.t))),
    );
    foot.replaceChildren();
  };

  const answer = async (q, o) => {
    if (locked) return;
    locked = true;
    let r;
    try { r = await api(`/drill/${cat}/answer`, { method: 'POST', body: { qid: q.id, chosen: o.i } }); }
    catch (e) { toast(e.message || 'Ошибка', 'err'); locked = false; return; }
    const ok = r.ok;
    if (ok) { score++; streak = r.streak; best = Math.max(best, r.bestStreak); } else streak = 0;
    body.querySelectorAll('.drill-opt').forEach((b) => {
      const idx = [...body.querySelectorAll('.drill-opt')].indexOf(b);
      const opt = q.options[idx];
      b.disabled = true;
      if (opt.i === r.answer) b.classList.add('is-right');
      else if (opt.i === o.i) b.classList.add('is-wrong');
    });
    body.append(h('div.drill-explain', { class: ok ? 'is-ok' : 'is-bad' },
      h('b', ok ? 'Верно!' : 'Неверно.'),
      h('p', r.explain || ''),
      h('button.btn.btn-primary', { type: 'button', onclick: () => { i++; draw(); } }, i + 1 < questions.length ? 'Дальше' : 'Результат'),
    ));
  };

  const finish = async () => {
    head.replaceChildren(h('h2.section-title', 'Готово!'));
    body.replaceChildren(
      h('div.drill-result',
        h('div.drill-score', `${score} из ${questions.length}`),
        h('p.muted', score === questions.length ? 'Идеально — так держать!' : 'Можно пройти ещё раз и закрепить.'),
        h('div.row',
          h('a.btn.btn-primary', { href: `/drill/${cat}` }, icon('repeat', 15), 'Ещё раз'),
          h('a.btn', { href: '/drill' }, 'Другие категории'),
        ),
      ),
    );
    foot.replaceChildren(await leaderboard(cat));
    requestAnimationFrame(() => curtainIn(body.querySelector('.drill-result')));
  };

  draw();
  return h('div',
    h('a.link-btn.mb', { href: '/drill' }, icon('chevronL', 15), 'Все категории'),
    h('div.drill', head, body, foot),
  );
}
