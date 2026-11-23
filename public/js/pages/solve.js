import { h, icon, api, store, clear, toast, modal, confirmDialog, onCleanup, navigate, debounce, taskMeta, subject, md, DIFF, pluralN, fmtDateTime, setUser } from '../core.js';
import { createTaskView, showRule, ruleInfo } from '../engine/task.js';
import { buildExplanation } from '../engine/explain.js';

export function reportDialog({ task, theory, word } = {}) {
  const ta = h('textarea.input', { rows: 5, placeholder: 'Что не так? Например: «в ряду 3 должна быть буква и», «опечатка в объяснении»' });
  if (word) ta.value = `Слово «${word}»: `;
  modal({
    title: 'Сообщить об ошибке',
    body: h('div.stack', h('p.muted.small', task ? 'Сообщение получит автор задания и администраторы.' : 'Сообщение получат администраторы.'), ta),
    actions: [{ label: 'Отмена' }, {
      label: 'Отправить', primary: true, onClick: async () => {
        if (ta.value.trim().length < 3) { toast('Опишите ошибку'); return false; }
        await api('/reports', { method: 'POST', body: { task, theory, message: ta.value } });
        toast('Спасибо, сообщение отправлено', 'ok');
      },
    }],
  });
}

function verdictOf(it) {
  if (it.score == null || it.max == null) return '';
  if (it.score >= it.max && it.max > 0) return 'ok';
  if (it.score > 0) return 'part';
  return 'bad';
}

export async function page({ params, query }) {
  const data = await api('/attempts/' + params.id);
  let A = data.attempt;
  const role = data.role;
  const isOwner = role === 'owner';
  const isExam = A.kind === 'exam';
  let cur = Math.max(0, Math.min(A.items.length - 1, Number(query.i) || 0));
  let view = null;
  const flagged = new Set();
  const subj = subject(A.subject);

  const root = h('div.solve-page');
  const numsNav = h('div.nums-nav', { role: 'tablist', 'aria-label': 'Задания' });
  const card = h('div.task-card');
  const side = h('aside.solve-side');
  root.append(
    h('div.row-between.mb',
      h('div', h('h1.page-title', A.title || 'Решение'), h('p.page-sub', kindLabel())),
      !isOwner ? h('span.tag.tag-warn', icon('eye', 14), 'Просмотр работы ученика') : null),
    h('div.solve', h('div.solve-main', numsNav, card), side),
  );

  function kindLabel() {
    const k = { exam: 'Пробный вариант', training: 'Тренировка', mistakes: 'Работа над ошибками' }[A.kind] || '';
    const parts = [k, pluralN(A.items.length, 'задание', 'задания', 'заданий')];
    if (A.assignment) parts.push('работа от учителя');
    if (A.status === 'finished') parts.push('завершено ' + fmtDateTime(A.finishedAt));
    return parts.join(' · ');
  }
  const active = () => A.status === 'active';
  const reviewMode = (it) => !active() || (it.checked && !isExam) || !isOwner;

  // ---------- автосохранение ----------
  const pending = new Map();
  const flush = async () => {
    const jobs = [...pending.entries()]; pending.clear();
    for (const [i, body] of jobs) {
      try { await api(`/attempts/${A._id}/items/${i}`, { method: 'PUT', body, silent: true }); } catch (e) { if (e.status !== 400) toast('Не удалось сохранить ответ — проверьте соединение', 'error'); }
    }
  };
  const save = debounce(flush, 700);
  const onUnload = () => { if (pending.size) flush(); };
  window.addEventListener('beforeunload', onUnload);

  // ---------- таймер ----------
  let timerEl = null, timerId = null;
  const limit = A.settings?.timeLimit || 0;
  function tick() {
    if (!timerEl) return;
    const end = new Date(A.startedAt).getTime() + limit * 60000;
    const left = Math.max(0, end - Date.now());
    const hh = Math.floor(left / 3600000), mm = Math.floor((left % 3600000) / 60000), ss = Math.floor((left % 60000) / 1000);
    timerEl.textContent = `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    timerEl.classList.toggle('low', left < 10 * 60000);
    if (left <= 0 && active() && isOwner) { clearInterval(timerId); toast('Время вышло — работа завершена'); finish(true); }
  }
  if (limit && active() && isOwner) timerId = setInterval(tick, 1000);
  onCleanup(() => { clearInterval(timerId); view?.destroy(); window.removeEventListener('beforeunload', onUnload); document.removeEventListener('keydown', navKeys); flush(); });

  // ---------- навигация ----------
  function renderNums() {
    clear(numsNav);
    A.items.forEach((it, i) => {
      const answered = !!(it.answer || it.state?.essay);
      const v = reviewMode(it) ? verdictOf(it) : '';
      numsNav.append(h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(i === cur),
        class: 'nbtn' + (i === cur ? ' current' : '') + (answered ? ' answered' : '') + (v ? ' ' + v : '') + (flagged.has(i) ? ' flagged' : ''),
        title: `Задание ${it.n}` + (answered ? ', есть ответ' : ''), onclick: () => go(i),
      }, isExam && A.items.length >= 20 ? it.n : i + 1));
    });
    requestAnimationFrame(() => numsNav.querySelector('.current')?.scrollIntoView({ block: 'nearest', inline: 'center' }));
  }
  function go(i) {
    if (i < 0 || i >= A.items.length) return;
    save.flush();
    cur = i;
    history.replaceState({}, '', `/solve/${A._id}?i=${i}`);
    renderNums(); renderCard(); renderSide();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const navKeys = (e) => {
    if (e.target.closest?.('input,textarea,[contenteditable]')) return;
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  };
  document.addEventListener('keydown', navKeys);

  // ---------- правила и подсказки ----------
  async function openRule(key, word) {
    const it = A.items[cur];
    if (active() && isOwner) {
      if (A.settings?.allowRules === false) { toast('Учитель отключил правила в этой работе'); return; }
      if (A.assignment) {
        const ok = await confirmDialog(`Открыть правило «${ruleInfo(key)?.title || key}»? Учитель увидит в отчёте, что вы смотрели правило к заданию ${it.n}.`, { ok: 'Открыть правило' });
        if (!ok) return;
      }
      try { const r = await api(`/attempts/${A._id}/items/${cur}/rule`, { method: 'POST', body: { rule: key, word } }); it.rules = r.rules; } catch { return; }
    }
    showRule(key);
  }
  async function openHint(index) {
    const it = A.items[cur];
    if (A.settings?.allowHints === false) { toast('Учитель отключил подсказки в этой работе'); return; }
    if (A.assignment && !it.hints?.includes(index)) {
      const ok = await confirmDialog('Учитель увидит, что вы открыли подсказку к этому заданию. Открыть?', { ok: 'Открыть подсказку' });
      if (!ok) return;
    }
    const r = await api(`/attempts/${A._id}/items/${cur}/hint`, { method: 'POST', body: { index } });
    it.hints = r.opened;
    hintCache[`${cur}:${index}`] = r.hint;
    renderCard(false);
  }
  const hintCache = {};

  // ---------- карточка ----------
  function renderCard(resetView = true) {
    const it = A.items[cur];
    const t = it.task;
    const meta = taskMeta(it.n, A.subject) || {};
    if (resetView || !view) { view?.destroy(); view = null; }
    clear(card);
    if (t.missing) { card.append(h('div.empty', h('h3', 'Задание удалено автором'), h('p.muted', 'Перейдите к следующему.'))); return; }
    const review = reviewMode(it);
    view = createTaskView({
      task: t, state: it.state, answer: it.answer, readonly: !isOwner || !active() || (it.checked && !isExam),
      reveal: review && t.revealed, result: verdictOf(it),
      onChange: (state, answer) => {
        it.state = state; it.answer = answer;
        if (isOwner && active()) { pending.set(cur, { answer, state }); save(); }
        const btn = numsNav.children[cur]; if (btn) btn.classList.toggle('answered', !!answer);
        renderProgress();
      },
      openRule, onReport: (word) => reportDialog({ task: t._id, word }),
    });

    const head = h('div.task-head',
      h('div', h('h2.task-num', `Задание ${it.n}`), h('div.task-kim', `${meta.title || ''} · Номер в КИМ: ${it.n}`)),
      h('div.tags', h('span.tag', DIFF[t.difficulty] || ''), h('span.tag', `${meta.max ?? 1} ${meta.max === 1 ? 'балл' : (meta.max >= 2 && meta.max <= 4) ? 'балла' : 'баллов'}`),
        isOwner && active() && isExam ? h('button', { type: 'button', class: 'chip chip-xs' + (flagged.has(cur) ? ' on' : ''), title: 'Отметить, чтобы вернуться позже', onclick: () => { flagged.has(cur) ? flagged.delete(cur) : flagged.add(cur); renderNums(); renderCard(false); } }, icon('flag', 13)) : null),
    );
    card.append(head, t.instruction ? h('div.task-instr', { html: md(t.instruction) }) : null, view.el);

    // подсказки
    const hintsCount = t.hintsCount || 0;
    if (hintsCount && (active() || it.hints?.length)) {
      const box = h('div.mt');
      for (let k = 0; k < hintsCount; k++) {
        const opened = it.hints?.includes(k);
        const text = hintCache[`${cur}:${k}`] || (t.hints && t.hints[k]);
        if (opened && text) box.append(h('div.hint-box', h('b', `Подсказка ${k + 1}. `), text));
        else if (opened && !text && isOwner) api(`/attempts/${A._id}/items/${cur}/hint`, { method: 'POST', body: { index: k }, silent: true }).then((r) => { hintCache[`${cur}:${k}`] = r.hint; renderCard(false); }).catch(() => {});
        else if (!opened && active() && isOwner && A.settings?.allowHints !== false) {
          box.append(h('button.link-btn', { type: 'button', onclick: () => openHint(k) }, icon('bulb', 15), `Подсказка ${k + 1} из ${hintsCount}` + (A.assignment ? ' · учитель увидит' : '')));
          break;
        }
      }
      card.append(box);
    }

    // результат
    if (review && it.score != null) {
      const v = verdictOf(it);
      card.append(h('div', { class: 'result-line ' + v }, icon(v === 'ok' ? 'check' : v === 'part' ? 'alert' : 'x', 18), `Получено баллов: ${it.score} из ${it.max}`, !it.answer && t.answerType !== 'essay' ? h('span.muted', ' · ответа нет') : null));
    }
    if (t.answerType === 'essay' && review) card.append(essayGrading(it));

    // решение
    if (review && t.revealed) {
      const det = h('details.collapse', { open: !isExam || A.items.length < 6 },
        h('summary', 'Решение', icon('chevronD', 18)),
        buildExplanation(t, view, { onReport: () => reportDialog({ task: t._id }) }));
      card.append(det);
    } else if (review && !t.revealed && A.status === 'finished') {
      card.append(h('div.notice.mt', icon('lock', 16), 'Учитель откроет ответы и разбор позже.'));
    }

    // футер
    const foot = h('div.task-foot',
      h('div.row', h('button.btn.btn-ghost', { type: 'button', disabled: cur === 0, onclick: () => go(cur - 1) }, icon('chevronL', 16), 'Назад'),
        h('button.link-btn.small', { type: 'button', onclick: () => reportDialog({ task: t._id }) }, icon('flag', 13), 'Ошибка в задании')),
      h('div.row',
        isOwner && active() && !isExam && !it.checked && t.answerType !== 'essay' ? h('button.btn.btn-primary', { type: 'button', onclick: () => check() }, icon('check', 16), 'Проверить') : null,
        isOwner && active() && !isExam && !it.checked && t.answerType === 'essay' ? h('button.btn.btn-primary', { type: 'button', onclick: () => check() }, 'Сохранить и оценить') : null,
        cur < A.items.length - 1 ? h('button', { type: 'button', class: 'btn ' + (isExam || it.checked ? 'btn-primary' : 'btn-ghost'), onclick: () => go(cur + 1) }, 'Далее', icon('chevronR', 16)) :
          (isOwner && active() ? h('button.btn.btn-ok', { type: 'button', onclick: () => finish() }, 'Завершить') : null),
      ),
    );
    card.append(foot);
  }

  function essayGrading(it) {
    const crit = subj?.essayCriteria || [];
    const canGrade = role === 'teacher' || (isOwner && !A.assignment);
    const scores = { ...(it.essay || {}) };
    const total = h('b');
    const upd = () => { total.textContent = Object.values(scores).reduce((s, x) => s + (Number(x) || 0), 0) + ' из 22'; };
    upd();
    const table = h('table.table.crit-table', h('thead', h('tr', h('th', 'Критерий'), h('th', 'Баллы'))), h('tbody', crit.map(([k, name, max]) => h('tr',
      h('td', h('b', k + ' '), h('span.muted', name)),
      h('td', canGrade ? h('div.seg', Array.from({ length: max + 1 }, (_, v) => h('button', { type: 'button', class: Number(scores[k] || 0) === v ? 'on' : '', onclick: (e) => { scores[k] = v; e.target.parentElement.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === v)); upd(); } }, v))) : `${scores[k] ?? '—'} / ${max}`),
    ))));
    return h('div.mt-lg',
      h('h3', role === 'teacher' ? 'Оценка сочинения' : 'Самопроверка по критериям'),
      !canGrade && !it.essay ? h('p.muted', 'Сочинение проверит учитель.') : null,
      h('div.table-wrap', table),
      h('div.row-between.mt', h('span', 'Итого: ', total), canGrade ? h('button.btn.btn-primary', {
        type: 'button', onclick: async () => {
          const r = await api(`/attempts/${A._id}/items/${A.items.indexOf(it)}/essay`, { method: 'PUT', body: { scores } });
          it.essay = r.item.essay; it.score = r.item.score; it.checked = true; A.primary = r.primary; A.secondary = r.secondary;
          toast('Оценка сохранена', 'ok'); renderNums(); renderCard(); renderSide();
        },
      }, 'Сохранить оценку') : null),
    );
  }

  async function check() {
    const it = A.items[cur];
    pending.delete(cur);
    const r = await api(`/attempts/${A._id}/items/${cur}/check`, { method: 'POST', body: { answer: view.getAnswer(), state: view.getState() } });
    Object.assign(it, { checked: true, correct: r.item.correct, score: r.item.score, max: r.item.max, task: r.item.task, answer: r.item.answer, state: r.item.state });
    A.primary = r.primary; A.maxPrimary = r.maxPrimary; A.status = r.status;
    if (r.streak && store.user) setUser({ ...store.user, streak: r.streak });
    if (it.task.answerType === 'essay') { renderNums(); renderCard(); renderSide(); return; }
    toast(it.correct ? 'Верно' : it.score > 0 ? 'Частично верно' : 'Неверно — посмотрите разбор', it.correct ? 'ok' : 'error');
    renderNums(); renderCard(); renderSide();
  }

  async function finish(force = false) {
    await flush();
    if (!force) {
      const empty = A.items.filter((x) => !x.answer && !x.state?.essay).length;
      const ok = await confirmDialog(empty ? `Без ответа ${pluralN(empty, 'задание', 'задания', 'заданий')}. Завершить работу? Изменить ответы будет нельзя.` : 'Завершить работу и посмотреть результат?', { ok: 'Завершить' });
      if (!ok) return;
    }
    const r = await api(`/attempts/${A._id}/finish`, { method: 'POST' });
    A = r.attempt;
    clearInterval(timerId);
    toast('Работа завершена', 'ok');
    renderNums(); renderCard(); renderSide();
    root.querySelector('.page-sub').textContent = kindLabel();
  }

  // ---------- правая панель ----------
  let progressEl = null;
  function renderProgress() {
    if (!progressEl) return;
    const n = A.items.filter((x) => x.answer || x.state?.essay).length;
    progressEl.textContent = `Ответов: ${n} из ${A.items.length}`;
  }
  function renderSide() {
    clear(side);
    const finished = A.status === 'finished';
    const box = h('div.side-card');
    box.append(h('div.side-title', A.title));
    if (finished || (!isExam && A.items.some((x) => x.checked))) {
      const pr = A.items.reduce((s, x) => s + (x.score || 0), 0);
      const mx = A.items.reduce((s, x) => s + (x.max || 0), 0);
      box.append(h('div.row.mt', h('div.big-score', A.fullExam ? A.secondary : pr), h('div.muted.small', A.fullExam ? `тестовых баллов\n${pr} из ${mx} первичных` : `из ${mx} баллов`)));
      if (A.fullExam && subj) {
        const thr = subj.thresholds;
        box.append(h('p.small.muted.mt', A.secondary >= thr.vuz ? `Выше порога для поступления в вуз (${thr.vuz})` : A.secondary >= thr.attestat ? `Выше порога для аттестата (${thr.attestat}), до вузовского порога ${thr.vuz}` : `Ниже порога для аттестата (${thr.attestat})`));
      }
    }
    progressEl = h('div.muted.small.mt');
    box.append(progressEl);
    renderProgress();
    if (limit && active()) { timerEl = h('div.timer'); box.append(h('div.row.mt', icon('clock', 16), timerEl)); tick(); } else timerEl = null;
    if (isOwner && active()) box.append(h('button.btn.btn-ok.btn-block.mt', { type: 'button', onclick: () => finish() }, isExam ? 'Завершить вариант' : 'Завершить тренировку'));
    if (finished) {
      const links = h('div.stack.mt');
      if (A.assignment) links.append(h('a.btn.btn-ghost.btn-block', { href: '/results/assignment/' + A.assignment }, icon('chart', 16), 'Таблица класса'));
      else if (A.variant) links.append(h('a.btn.btn-ghost.btn-block', { href: '/results/variant/' + A.variant }, icon('chart', 16), 'Таблица результатов'));
      if (isOwner && A.items.some((x) => x.score != null && x.score < x.max)) links.append(h('a.btn.btn-ghost.btn-block', { href: '/mistakes' }, icon('repeat', 16), 'Работа над ошибками'));
      if (isOwner && A.variant && !A.assignment) links.append(h('button.btn.btn-ghost.btn-block', { type: 'button', onclick: async () => { const r = await api('/attempts', { method: 'POST', body: { variant: A.variant, restart: true } }); navigate('/solve/' + r.attempt._id); } }, icon('repeat', 16), 'Решить ещё раз'));
      box.append(links);
    }
    side.append(box);

    if (role === 'teacher') side.append(eventsCard());
    else if (active() && isOwner) side.append(h('div.side-card.side-extra',
      h('div.side-title', 'Подсказки по разметке'),
      h('ul.small.muted', { style: { paddingLeft: '18px', margin: 0 } },
        h('li', 'Нажмите на пропуск или наберите букву'),
        h('li', 'Нажмите на слово — подпись над ним'),
        h('li', 'Правая кнопка — правило'),
        h('li', 'Выделите слова — оборот или маркер'),
        h('li', h('span.kbd', 'Ctrl+Z'), ' отменить, ', h('span.kbd', 'Alt+→'), ' далее')),
      A.assignment ? h('p.small.mt', { style: { color: 'var(--warn)' } }, 'Это работа от учителя: открытые подсказки и правила будут видны в отчёте.') : null,
    ));
  }
  function eventsCard() {
    const ev = A.events || [];
    return h('div.side-card',
      h('div.side-title', 'Подсказки и правила'),
      ev.length ? h('div.list', ev.slice(-30).reverse().map((e) => h('div.list-item.small',
        h('span', e.type === 'hint' ? icon('bulb', 14) : icon('book', 14), ` Задание ${e.n}: `, e.type === 'hint' ? `подсказка ${(e.data?.index ?? 0) + 1}` : (ruleInfo(e.data?.rule)?.title || e.data?.rule) + (e.data?.word ? ` («${e.data.word}»)` : '')),
        h('span.muted', fmtDateTime(e.at))))) : h('p.muted.small', 'Ученик не открывал подсказки и правила.'),
    );
  }

  renderNums(); renderCard(); renderSide();
  return root;
}
