import { h, icon, api, store, clear, toast, modal, confirmDialog, onCleanup, navigate, debounce, taskMeta, subject, md, DIFF, pluralN, fmtDateTime, setUser, btnLoading, curtainIn } from '../core.js';
import { createTaskView, showRule, ruleInfo } from '../engine/task.js';
import { startStudy } from './bank.js';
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
  const from = !isExam && /^\/(?:bank|train)(?:\?|$)/.test(query.from || '') ? query.from : '';
  const back = from || (isExam ? '/variants' : '/train');
  const backLabel = isExam ? 'Варианты' : from.startsWith('/bank') ? 'Подборка в банке' : 'Тренировки';
  const saved = new Set(isOwner ? (await api('/tasks/saved', { silent: true }).catch(() => ({ ids: [] }))).ids : []);
  let cur = Math.max(0, Math.min(A.items.length - 1, Math.trunc(Number(query.i) || 0)));
  let view = null;
  let wasFinished = false;
  const flagKey = 'ruege:flags:' + A._id;
  let storedFlags = [];
  try { storedFlags = JSON.parse(localStorage.getItem(flagKey) || '[]'); } catch { /* browser storage unavailable */ }
  const flagged = new Set(Array.isArray(storedFlags) ? storedFlags : []);
  const subj = subject(A.subject);

  const kindText = kindLabel();
  const root = h('div.solve-page');
  const numsNav = h('div.ege-question-steps', { role: 'tablist', 'aria-label': 'Задания' });
  const strip = h('div.ege-question-strip', h('span', 'ЗАДАНИЕ'), numsNav, h('span.ege-step-of', `из ${A.items.length}`));
  const topNum = h('span.ege-task-number');
  const topTitle = h('b');
  const topSub = h('small');
  const topMeta = h('div.ege-task-meta');
  const topBar = h('div.ege-exercise-top', h('div.ege-task-id', topNum, h('span', topTitle, topSub)), topMeta);
  const body = h('div.ege-exercise-body');
  const panel = h('section.ege-exercise-panel', { 'aria-label': 'Задание' }, topBar, strip, body);
  const side = h('aside.ege-aside');
  const subEl = h('p', kindText);
  const bcLast = h('span');
  root.append(
    h('div.ege-breadcrumb', { 'aria-label': 'Путь страницы' },
      h('a', { href: back }, backLabel), icon('chevronR', 13), bcLast),
    h('section.ege-heading',
      h('div', null,
        h('div.ege-eyebrow', h('span', 'РУССКИЙ ЯЗЫК'), h('i'), 'ЕГЭ 2026'),
        h('h1', A.title || 'Решение'),
        subEl),
      !isOwner ? h('span.tag.tag-warn', icon('eye', 14), 'Просмотр работы ученика') : null),
    h('div.ege-columns', panel, side),
    h('footer.ege-footer', h('span', 'ruЕГЭ ', h('i'), ' ЕГЭ 2026'), h('a', { href: back }, 'К списку ', icon('chevronR', 13))),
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
  let saving = Promise.resolve(true);
  const saveNotice = h('span.solve-save', { role: 'status' });
  topBar.append(saveNotice);
  const flush = (onExit = false) => {
    saving = saving.then(async () => {
      if (!pending.size) return true;
      saveNotice.textContent = 'Сохраняется…';
      const jobs = [...pending.entries()];
      pending.clear();
      for (const [i, payload] of jobs) {
        try {
          await api(`/attempts/${A._id}/items/${i}`, { method: 'PUT', body: payload, silent: true, keepalive: onExit && new TextEncoder().encode(JSON.stringify(payload)).length < 60000 });
        } catch (error) {
          if (error.status !== 400 && !pending.has(i)) pending.set(i, payload);
        }
      }
      saveNotice.textContent = pending.size ? 'Не сохранено' : 'Сохранено';
      return !pending.size;
    });
    return saving;
  };
  const save = debounce(flush, 550);
  const onUnload = () => {
    if (!isOwner || !active()) return;
    flush(true);
  };
  const onOnline = () => flush();
  window.addEventListener('pagehide', onUnload);
  window.addEventListener('online', onOnline);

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
  onCleanup(() => { clearInterval(timerId); view?.destroy(); window.removeEventListener('pagehide', onUnload); window.removeEventListener('online', onOnline); document.removeEventListener('keydown', navKeys); flush(); });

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
    history.replaceState({}, '', `/solve/${A._id}?` + new URLSearchParams({ i, ...(from ? { from } : {}) }));
    renderNums(); renderCard(); renderSide();
    body.classList.remove('clip-w'); void body.offsetWidth; body.classList.add('clip-w');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const navKeys = (e) => {
    if (document.querySelector('.modal-wrap')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const button = body.querySelector('[data-check]');
      if (button && !button.disabled) { e.preventDefault(); button.click(); }
      return;
    }
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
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
  function renderCard() {
    const it = A.items[cur];
    const t = it.task;
    const meta = taskMeta(it.n, A.subject) || {};
    view?.destroy(); view = null;
    clear(body);
    bcLast.textContent = `Задание ${it.n}`;
    if (t.missing) { body.append(h('div.empty', h('h3', 'Задание удалено автором'), h('p.muted', 'Перейдите к следующему.'))); return; }
    const review = reviewMode(it);
    topNum.textContent = String(it.n).padStart(2, '0');
    topTitle.textContent = `Задание ${it.n}`;
    topSub.textContent = meta.title || `Номер в КИМ: ${it.n}`;
    clear(topMeta);
    topMeta.append(
      h('span', DIFF[t.difficulty] || ''),
      h('span', `${meta.max ?? 1} ${meta.max === 1 ? 'балл' : (meta.max >= 2 && meta.max <= 4) ? 'балла' : 'баллов'}`),
      isOwner && active() && isExam ? h('button', { type: 'button', class: 'ege-help-button', title: flagged.has(cur) ? 'Снять отметку' : 'Отметить, чтобы вернуться позже', 'aria-label': 'Отметить задание', onclick: () => { flagged.has(cur) ? flagged.delete(cur) : flagged.add(cur); try { localStorage.setItem(flagKey, JSON.stringify([...flagged])); } catch { /* browser storage unavailable */ } renderNums(); renderCard(false); } }, icon('flag', 14)) : null,
      t.rules?.length && ruleInfo(t.rules[0]) ? h('button', { type: 'button', class: 'ege-help-button', title: 'Правило к заданию', 'aria-label': 'Открыть правило', onclick: () => openRule(t.rules[0]) }, icon('book', 14)) : null,
    );
    const canBookmark = isOwner && t.visibility === 'public' && !t.archived;
    const booking = (label = false) => {
      const current = saved.has(t._id);
      const button = h('button', { type: 'button', class: label ? 'btn btn-ghost btn-sm' : 'ege-help-button',
        title: current ? 'Убрать из отложенных' : 'Отложить задание',
        'aria-label': current ? 'Убрать из отложенных' : 'Отложить задание', 'aria-pressed': String(current),
        'data-bookmark': '', onclick: () => btnLoading(button, async () => {
          const result = await api('/tasks/' + t._id + '/saved', { method: 'PUT', body: { saved: !saved.has(t._id) } });
          if (result.saved) saved.add(t._id); else saved.delete(t._id);
          const title = result.saved ? 'Убрать из отложенных' : 'Отложить задание';
          for (const control of root.querySelectorAll('[data-bookmark]')) {
            if (A.items[cur].task._id !== t._id) break;
            control.title = title;
            control.setAttribute('aria-label', title);
            control.setAttribute('aria-pressed', String(result.saved));
            const text = control.querySelector('.solve-bookmark-text');
            if (text) text.textContent = result.saved ? 'Отложено' : 'Повторить позже';
          }
        }),
      }, icon('bookmark', 16), label ? h('span.solve-bookmark-text', current ? 'Отложено' : 'Повторить позже') : null);
      return button;
    };
    if (canBookmark) topMeta.append(booking());
    view = createTaskView({
      task: t, state: it.state, answer: it.answer, readonly: !isOwner || !active() || (it.checked && !isExam),
      reveal: review && t.revealed, result: verdictOf(it),
      onChange: (state, answer) => {
        it.state = state; it.answer = answer;
        if (isOwner && active()) { pending.set(cur, { answer, state: structuredClone(state) }); saveNotice.textContent = 'Сохраняется…'; save(); }
        const btn = numsNav.children[cur]; if (btn) btn.classList.toggle('answered', !!answer);
        renderProgress();
      },
      openRule, onReport: (word) => reportDialog({ task: t._id, word }),
    });
    body.append(
      ...(t.sourceId ? [h('div.muted.small.mb', 'Код задания ', h('code', t.sourceId))] : []),
      ...(t.instruction ? [h('div.task-instr', { html: md(t.instruction) })] : []),
      view.el,
    );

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
      body.append(box);
    }

    // результат
    if (review && it.score != null) {
      const v = verdictOf(it);
      body.append(h('div', { class: 'result-line ' + v }, icon(v === 'ok' ? 'check' : v === 'part' ? 'alert' : 'x', 18), `Получено баллов: ${it.score} из ${it.max}`, !it.answer && t.answerType !== 'essay' ? h('span.muted', ' · ответа нет') : null));
    }
    if (t.answerType === 'essay' && review) body.append(essayGrading(it));

    // решение
    if (review && t.revealed) {
      const det = h('details.collapse', { open: !isExam || A.items.length < 6 },
        h('summary', 'Решение', icon('chevronD', 18)),
        buildExplanation(t, view, { onReport: () => reportDialog({ task: t._id }) }));
      body.append(det);
    } else if (review && !t.revealed && A.status === 'finished') {
      body.append(h('div.notice.mt', icon('lock', 16), 'Учитель откроет ответы и разбор позже.'));
    }

    if (review && t.revealed && isOwner && !it.pending && !it.correct && t.answerType !== 'essay' && canBookmark) {
      body.append(h('div.solve-retry.row',
        h('button.btn.btn-primary.btn-sm', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, () =>
          startStudy({ similar: t._id, exclude: A.items.map((item) => item.task._id) }, back)) }, icon('repeat', 16), 'Решить похожее'),
        booking(true)));
    }

    // футер
    const foot = h('div.task-foot',
      h('div.row', h('button.btn.btn-ghost', { type: 'button', disabled: cur === 0, onclick: () => go(cur - 1) }, icon('chevronL', 16), 'Назад'),
        h('button.link-btn.small', { type: 'button', onclick: () => reportDialog({ task: t._id }) }, icon('flag', 13), 'Ошибка в задании')),
      h('div.row',
        isOwner && active() && !isExam && !it.checked && t.answerType !== 'essay' ? h('button.btn.btn-primary', { type: 'button', 'data-check': '', title: 'Проверить · Ctrl+Enter', onclick: (e) => btnLoading(e.currentTarget, () => check()) }, icon('check', 16), 'Проверить') : null,
        isOwner && active() && !isExam && !it.checked && t.answerType === 'essay' ? h('button.btn.btn-primary', { type: 'button', 'data-check': '', title: 'Проверить · Ctrl+Enter', onclick: (e) => btnLoading(e.currentTarget, () => check()) }, 'Сохранить и оценить') : null,
        cur < A.items.length - 1 ? h('button', { type: 'button', class: 'btn ' + (isExam || it.checked ? 'btn-primary' : 'btn-ghost'), onclick: () => go(cur + 1) }, 'Далее', icon('chevronR', 16)) :
          (isOwner && active() ? h('button.btn.btn-ok', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, () => finish()) }, 'Завершить') : null),
      ),
    );
    body.append(foot);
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
        type: 'button', onclick: (e) => btnLoading(e.currentTarget, async () => {
          const r = await api(`/attempts/${A._id}/items/${A.items.indexOf(it)}/essay`, { method: 'PUT', body: { scores } });
          it.essay = r.item.essay; it.score = r.item.score; it.checked = true; A.primary = r.primary; A.secondary = r.secondary;
          toast('Оценка сохранена', 'ok'); renderNums(); renderCard(); renderSide();
        }),
      }, 'Сохранить оценку') : null),
    );
  }

  async function check() {
    const index = cur;
    const it = A.items[index];
    const payload = { answer: view.getAnswer(), state: structuredClone(view.getState()) };
    await saving;
    const r = await api(`/attempts/${A._id}/items/${index}/check`, { method: 'POST', body: payload });
    pending.delete(index);
    saveNotice.textContent = pending.size ? 'Сохраняется…' : 'Сохранено';
    Object.assign(it, { checked: true, correct: r.item.correct, pending: r.item.pending, score: r.item.score, max: r.item.max, task: r.item.task, answer: r.item.answer, state: r.item.state });
    A.primary = r.primary; A.maxPrimary = r.maxPrimary; A.status = r.status;
    if (r.streak && store.user) setUser({ ...store.user, streak: r.streak });
    if (it.task.answerType === 'essay') { renderNums(); renderCard(); renderSide(); return; }
    if (it.pending) { toast('Ответ сохранён. К этому заданию эталон ещё проверяется — оно не влияет на балл.', 'warn'); renderNums(); renderCard(); renderSide(); return; }
    toast(it.correct ? 'Верно' : it.score > 0 ? 'Частично верно' : 'Неверно — посмотрите разбор', it.correct ? 'ok' : 'error');
    renderNums(); renderCard(); renderSide();
  }

  async function finish(force = false) {
    if (!(await flush()) && !force) { toast('Ответы не сохранены. Проверьте соединение и попробуйте снова.', 'warn'); return; }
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
    subEl.textContent = kindLabel();
  }

  // ---------- правая панель ----------
  let progressEl = null, ruleOpen = true;
  function renderProgress() {
    if (!progressEl) return;
    const n = A.items.filter((x) => x.answer || x.state?.essay).length;
    progressEl.textContent = `${n} из ${A.items.length}`;
  }
  function renderSide() {
    clear(side);
    const it = A.items[cur] || {};
    const t = it.task || {};
    const meta = taskMeta(it.n, A.subject) || {};
    const finished = A.status === 'finished';
    const review = reviewMode(it);
    const answered = A.items.filter((x) => x.answer || x.state?.essay).length;
    const canPeek = !(active() && isOwner);
    const rkey = t.rules?.[0];
    const rule = rkey && ruleInfo(rkey);

    // правило к заданию
    if (rule) {
      const ruleBody = h('div.ege-rule-body',
        h('span.ege-rule-topic', (meta.title || '').toUpperCase() || 'ПРАВИЛО'),
        h('h2', rule.title),
        canPeek ? h('p', rule.text) : h('p', A.assignment ? 'Откройте правило — учитель увидит это в отчёте.' : 'Откройте правило, чтобы прочитать разбор.'),
        h('a.ege-rule-link', { href: `/theory/${rule.theory}#${rule.anchor}`, target: '_blank', rel: 'noopener' }, 'Открыть теорию ', icon('chevronR', 14)),
        !canPeek ? h('a.ege-rule-link', { href: '#', onclick: (e) => { e.preventDefault(); openRule(rkey); } }, 'Читать правило ', icon('chevronR', 14)) : null,
      );
      const ruleCard = h('section.ege-rule-card' + (ruleOpen ? ' is-open' : ''),
        h('button.ege-rule-heading', { type: 'button', 'aria-expanded': String(ruleOpen), onclick: () => {
          ruleOpen = !ruleOpen;
          ruleCard.classList.toggle('is-open', ruleOpen);
          if (ruleOpen) ruleCard.append(ruleBody); else ruleBody.remove();
        } },
          h('span.ege-rule-icon', icon('book', 16)),
          h('span', null, h('small', 'ТЕОРИЯ'), h('b', rule.title)),
          h('span.ege-rule-chevron', icon('chevronR', 16))),
        ruleOpen ? ruleBody : null,
      );
      side.append(ruleCard);
    }

    // прогресс
    const prog = h('section.ege-progress-card');
    const kindShort = { exam: 'ПРОБНЫЙ ВАРИАНТ', training: 'ТРЕНИРОВКА', mistakes: 'РАБОТА НАД ОШИБКАМИ' }[A.kind] || 'ЗАДАНИЯ';
    prog.append(h('div.ege-aside-overline', h('span', kindShort), h('span', A.fullExam ? 'ЕГЭ' : '2026')));
    const scored = finished || (!isExam && A.items.some((x) => x.checked));
    if (scored) {
      const counted = A.items.filter((x) => !x.pending);
      const pr = counted.reduce((s, x) => s + (x.score || 0), 0);
      const mx = counted.reduce((s, x) => s + (x.max || 0), 0);
      prog.append(h('div.ege-progress-title', h('strong', A.fullExam ? A.secondary : pr), h('span', A.fullExam ? 'тестовых баллов' : `из ${mx} первичных`)));
      prog.append(h('div.ege-progress-track', h('i', { style: { width: `${mx ? Math.min(100, (pr / mx) * 100) : 0}%` } })));
      if (A.fullExam && subj) {
        const thr = subj.thresholds;
        prog.append(h('p.small.muted.mt', A.secondary >= thr.vuz ? `Выше порога для поступления в вуз (${thr.vuz})` : A.secondary >= thr.attestat ? `Выше порога для аттестата (${thr.attestat}), до вузовского порога ${thr.vuz}` : `Ниже порога для аттестата (${thr.attestat})`));
      }
    } else {
      prog.append(h('div.ege-progress-title', h('strong', answered), h('span', `из ${A.items.length} заданий`)));
      prog.append(h('div.ege-progress-track', h('i', { style: { width: `${A.items.length ? (answered / A.items.length) * 100 : 0}%` } })));
    }
    progressEl = h('b');
    prog.append(
      h('div.ege-progress-bottom', h('span', 'Ответы'), progressEl),
      h('div.ege-progress-bottom', h('span', 'Текущая тема'), h('b', meta.title || '—')),
      it.n ? h('div.ege-progress-bottom', h('span', 'Задание'), h('b', `${cur + 1} из ${A.items.length}`)) : null,
    );
    renderProgress();
    if (limit && active()) { timerEl = h('b.timer'); prog.append(h('div.ege-progress-bottom', h('span', 'Время'), timerEl)); tick(); } else timerEl = null;
    if (isOwner && active()) prog.append(h('button.btn.btn-ok.btn-block.mt', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, () => finish()) }, isExam ? 'Завершить вариант' : 'Завершить тренировку'));
    if (finished) {
      const links = h('div.stack.mt');
      if (A.assignment) links.append(h('a.btn.btn-ghost.btn-block', { href: '/results/assignment/' + A.assignment }, icon('chart', 16), 'Таблица класса'));
      else if (A.variant) links.append(h('a.btn.btn-ghost.btn-block', { href: '/results/variant/' + A.variant }, icon('chart', 16), 'Таблица результатов'));
      if (isOwner && A.items.some((x) => !x.pending && x.score != null && x.score < x.max)) links.append(h('a.btn.btn-ghost.btn-block', { href: '/mistakes' }, icon('repeat', 16), 'Работа над ошибками'));
      if (isOwner && A.variant && !A.assignment) links.append(h('button.btn.btn-ghost.btn-block', { type: 'button', onclick: (e) => btnLoading(e.currentTarget, async () => { const r = await api('/attempts', { method: 'POST', body: { variant: A.variant, restart: true } }); navigate('/solve/' + r.attempt._id); }) }, icon('repeat', 16), 'Решить ещё раз'));
      prog.append(links);
    }
    side.append(prog);
    if (finished && !wasFinished) requestAnimationFrame(() => curtainIn(prog));
    wasFinished = finished;

    // пояснение
    const coachText = review && it.score != null
      ? `Задание ${it.n}: ${it.correct ? 'верно' : it.score > 0 ? 'частично верно' : 'есть ошибки'} — ${it.score} из ${it.max} баллов.`
      : active() && isExam ? 'В пробном варианте ответы проверяются после завершения работы.'
        : `Тема: ${meta.title || '—'}.${DIFF[t.difficulty] ? ` Сложность: ${DIFF[t.difficulty]}.` : ''}`;
    side.append(h('section.ege-coach-note',
      h('div.ege-coach-title', icon('bulb', 15), h('span', 'Пояснение')),
      h('p', coachText),
      rule && !canPeek ? h('button', { type: 'button', onclick: () => openRule(rkey) }, 'Читать правило ', icon('chevronR', 14)) : null,
      review && t.revealed ? h('button', { type: 'button', onclick: () => { const d = body.querySelector('details.collapse'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } }, 'К разбору ', icon('chevronR', 14)) : null,
    ));

    if (role === 'teacher') side.append(eventsCard());
    else if (active() && isOwner) side.append(h('section.ege-progress-card.side-extra',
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
    return h('section.ege-progress-card',
      h('div.side-title', 'Подсказки и правила'),
      ev.length ? h('div.list', ev.slice(-30).reverse().map((e) => h('div.list-item.small',
        h('span', e.type === 'hint' ? icon('bulb', 14) : icon('book', 14), ` Задание ${e.n}: `, e.type === 'hint' ? `подсказка ${(e.data?.index ?? 0) + 1}` : (ruleInfo(e.data?.rule)?.title || e.data?.rule) + (e.data?.word ? ` («${e.data.word}»)` : '')),
        h('span.muted', fmtDateTime(e.at))))) : h('p.muted.small', 'Ученик не открывал подсказки и правила.'),
    );
  }

  renderNums(); renderCard(); renderSide();
  return root;
}
