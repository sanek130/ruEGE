import { h, icon, api, store, navigate, pageHead, tag, VIS, DIFF, toast, isTeacher, confirmDialog, taskMeta, subject, select, debounce, clear, modal, isAdmin, pluralN, btnLoading, md } from '../core.js';
import { createTaskView } from '../engine/task.js';
import { buildExplanation } from '../engine/explain.js';
import { stripBody } from '/shared/dsl.js';

function guard() {
  if (!isTeacher()) throw Object.assign(new Error('Раздел доступен учителям'), { status: store.user ? 403 : 401 });
}

const DSL_HELP = [
  ['..', 'Пропуск буквы', 'се..шь'],
  ['{е|и:е}', 'Пропуск с вариантами и ответом', 'се{е|и:е}шь'],
  ['{е|и:е @glag-spryazh !сеять — I спр.}', 'С правилом и пояснением', ''],
  ['(1)', 'Н/НН внутри слова (№15) или место запятой между словами (№17–20)', 'увере(1)а · Лес (1) освещённый'],
  ['(НЕ)', 'Слитно/раздельно/дефис (№13–14)', '(НЕ)ВЫСОКИЙ'],
  ['1) ', 'Строка-вариант ответа', '1) пр..красный, пр..вокзальный'],
  ['(5)', 'Номер предложения в тексте (№21, 26)', '(5)Утро было тихим.'],
  ['_', 'Ответ «ничего не пишется»', 'без{ъ|ь|_:_}ветренный'],
];

export async function task({ params }) {
  guard();
  const s = subject();
  let t = { n: 12, type: '', difficulty: 1, instruction: '', body: '', answer: '', answerType: '', hints: [], explanation: '', rules: [], visibility: 'public', source: '', passage: null, matching: null };
  if (params.id) t = (await api('/tasks/' + params.id)).task;
  if (params.id && !t.canEdit) throw Object.assign(new Error('Это не ваше задание — сделайте копию в кабинете'), { status: 403 });
  const passages = (await api('/tasks/passages/list')).items;

  const f = {};
  const meta = () => taskMeta(Number(f.n.value)) || {};
  f.n = select(s.tasks.map((x) => [x.n, `${x.n}. ${x.title}`]), t.n, { onchange: () => { syncMeta(); refresh(); } });
  f.type = select([], t.type);
  f.difficulty = select([[1, DIFF[1]], [2, DIFF[2]], [3, DIFF[3]]], t.difficulty);
  f.visibility = select(Object.entries(VIS), t.visibility);
  f.instruction = h('textarea.input', { rows: 3, placeholder: 'Текст задания, как в КИМ' }); f.instruction.value = t.instruction || '';
  f.body = h('textarea.input.code-input', { rows: 10, placeholder: '1) се..шь, (он) верт..т\n2) ...' }); f.body.value = t.body || '';
  f.answer = h('input.input', { value: t.answer || '', placeholder: 'Например: 245. Для слов — варианты через |' });
  f.hints = h('textarea.input', { rows: 3, placeholder: 'Каждая подсказка с новой строки' }); f.hints.value = (t.hints || []).join('\n');
  f.explanation = h('textarea.input', { rows: 6, placeholder: 'Объяснение (Markdown). Разбор по пропускам добавится автоматически из разметки.' }); f.explanation.value = t.explanation || '';
  f.source = h('input.input', { value: t.source || '', placeholder: 'Источник (необязательно)' });
  const curPassage = t.passage && typeof t.passage === 'object' ? t.passage : null;
  f.passageSel = select([['', 'Без текста'], ['new', 'Новый текст…'], ...passages.map((p) => [p._id, p.title || 'Текст без названия'])], curPassage?._id || '', { onchange: () => { pBox.style.display = f.passageSel.value === 'new' || (curPassage && f.passageSel.value === curPassage._id) ? '' : 'none'; refresh(); } });
  f.pTitle = h('input.input', { value: curPassage?.title || '', placeholder: 'Название текста' });
  f.pBody = h('textarea.input.code-input', { rows: 8, placeholder: '(1)Первое предложение. (2)Второе…' }); f.pBody.value = curPassage?.body || '';
  f.pSource = h('input.input', { value: curPassage?.source || '', placeholder: 'Автор / источник' });
  const pBox = h('div.stack', { style: { display: curPassage ? '' : 'none' } }, f.pTitle, f.pBody, f.pSource);
  f.mLeftTitle = h('input.input', { value: t.matching?.leftTitle || '', placeholder: 'Заголовок левого столбца' });
  f.mRightTitle = h('input.input', { value: t.matching?.rightTitle || '', placeholder: 'Заголовок правого столбца' });
  f.mLeft = h('textarea.input', { rows: 5, placeholder: 'А) ...\nБ) ...' }); f.mLeft.value = (t.matching?.left || []).join('\n');
  f.mRight = h('textarea.input', { rows: 7, placeholder: '1) ...\n2) ...' }); f.mRight.value = (t.matching?.right || []).join('\n');
  const mBox = h('div.stack', h('div.grid.grid-2', f.mLeftTitle, f.mRightTitle), h('div.grid.grid-2', f.mLeft, f.mRight));
  let rules = new Set(t.rules || []);
  const rulesBox = h('div.chips');
  const typeHint = h('span.hint-text');

  function syncMeta() {
    const m = meta();
    clear(f.type).append(...(m.types || []).map(([k, l]) => h('option', { value: k, selected: k === t.type }, l)));
    mBox.parentElement && (mBox.parentElement.style.display = m.auto === 'links' ? '' : 'none');
    const autoText = { rows: 'Ответ собирается из отмеченных строк «1)», «2)»…', nn: 'Ответ — номера пропусков (N), где выбрано НН', commas: 'Ответ — номера позиций (N), где стоит запятая', links: 'Ответ — цифры для А, Б, В… по порядку', sentences: 'Ответ — номера предложений' }[m.auto];
    typeHint.textContent = (autoText || (m.answer === 'word' ? 'Ответ — слово; несколько допустимых вариантов через |' : m.answer === 'essay' ? 'Сочинение оценивается по критериям К1–К10' : '')) + ` · ${m.max} ${m.max === 1 ? 'балл' : m.max < 5 ? 'балла' : 'баллов'}`;
    const all = Object.values(store.ruleMap);
    const rel = all.filter((r) => r.n === m.n);
    rulesBox.replaceChildren(...rel.map((r) => h('button', { type: 'button', class: 'chip chip-xs' + (rules.has(r.key) ? ' on' : ''), title: r.key, onclick: (e) => { rules.has(r.key) ? rules.delete(r.key) : rules.add(r.key); e.target.classList.toggle('on'); } }, r.title)));
  }

  const ins = (snippet) => { const el = f.body; const a = el.selectionStart, b = el.selectionEnd; el.setRangeText(snippet, a, b, 'end'); el.focus(); refresh(); };
  const dslBar = h('div.dsl-bar',
    h('button.chip.chip-xs', { type: 'button', onclick: () => ins('..') }, '..  пропуск'),
    h('button.chip.chip-xs', { type: 'button', onclick: () => ins('{е|и:е}') }, '{е|и:е}'),
    h('button.chip.chip-xs', { type: 'button', onclick: () => ins('(1)') }, '(1)'),
    h('button.chip.chip-xs', { type: 'button', onclick: () => ins('(НЕ)') }, '(НЕ)'),
    h('button.chip.chip-xs', { type: 'button', onclick: () => ins('\n1) ') }, '1) строка'),
    h('button.chip.chip-xs', { type: 'button', onclick: showHelp }, icon('help', 13), 'Справка'));
  function showHelp() {
    modal({ title: 'Разметка заданий', wide: true, body: h('div', h('p.muted', 'Пишите задание как в КИМ — интерактивные элементы появятся сами. Для автоматического объяснения укажите правильный ответ прямо в пропуске.'),
      h('div.table-wrap', h('table.table', h('thead', h('tr', h('th', 'Запись'), h('th', 'Что делает'), h('th', 'Пример'))), h('tbody', DSL_HELP.map(([a, b, c]) => h('tr', h('td', h('code', a)), h('td', { style: { whiteSpace: 'normal' } }, b), h('td', h('code', c))))))),
      h('p.small.muted.mt', 'Ключи правил (@ключ) — в списке «Правила» ниже, подсказка появляется при наведении. В пропусках с ответом у ученика сразу соберётся разбор: правильная буква, правило, ссылка на теорию.')) });
  }

  // предпросмотр
  const previewBox = h('div');
  let revealPreview = false;
  let pv = null;
  function collect() {
    const m = meta();
    const left = f.mLeft.value.split('\n').map((x) => x.trim()).filter(Boolean);
    const passageVal = f.passageSel.value;
    let passage = null;
    if (passageVal === 'new' || (curPassage && passageVal === curPassage._id)) passage = { _id: passageVal === 'new' ? undefined : passageVal, title: f.pTitle.value, body: f.pBody.value, source: f.pSource.value };
    else if (passageVal) passage = passageVal;
    return {
      n: Number(f.n.value), type: f.type.value, difficulty: Number(f.difficulty.value), visibility: f.visibility.value,
      instruction: f.instruction.value, body: f.body.value, answer: f.answer.value.trim(), answerType: m.answer,
      hints: f.hints.value.split('\n').map((x) => x.trim()).filter(Boolean), explanation: f.explanation.value, rules: [...rules], source: f.source.value,
      passage, matching: m.auto === 'links' && left.length ? { leftTitle: f.mLeftTitle.value, rightTitle: f.mRightTitle.value, left, right: f.mRight.value.split('\n').map((x) => x.trim()).filter(Boolean) } : null,
    };
  }
  const refresh = debounce(() => {
    const d = collect();
    pv?.destroy();
    const ptask = { ...d, _id: 'preview', subject: 'russian', body: revealPreview ? d.body : stripBody(d.body), passage: d.passage && typeof d.passage === 'object' ? d.passage : null, revealed: revealPreview, hintsCount: d.hints.length };
    pv = createTaskView({ task: ptask, state: null, reveal: revealPreview });
    clear(previewBox).append(
      h('div.task-head', h('div', h('h2.task-num', `Задание ${d.n}`), h('div.task-kim', meta().title))),
      d.instruction ? h('div.task-instr', d.instruction) : null, pv.el,
      revealPreview ? h('details.collapse', { open: true }, h('summary', 'Решение', icon('chevronD', 18)), buildExplanation(ptask, pv)) : null);
  }, 300);
  for (const el of [f.instruction, f.body, f.answer, f.explanation, f.pBody, f.mLeft, f.mRight, f.hints]) el.addEventListener('input', refresh);

  const saveIt = async () => {
    const d = collect();
    if (!d.body.trim() && !d.matching && !d.passage && d.answerType !== 'essay') { toast('Заполните текст задания'); return; }
    if (!d.answer && d.answerType !== 'essay') { if (!(await confirmDialog('Ответ не указан — автопроверка работать не будет. Сохранить?'))) return; }
    const r = params.id ? await api('/tasks/' + params.id, { method: 'PUT', body: d }) : await api('/tasks', { method: 'POST', body: d });
    toast('Задание сохранено', 'ok');
    if (!params.id) navigate('/teacher/tasks/' + r.task._id, { replace: true });
  };
  const del = async () => {
    if (!(await confirmDialog('Удалить задание?', { ok: 'Удалить', danger: true }))) return;
    await api('/tasks/' + params.id, { method: 'DELETE' }); navigate('/teacher?tab=tasks');
  };
  const tryIt = async () => {
    await saveIt();
    if (!params.id) return;
    const v = await api('/variants', { method: 'POST', body: { title: 'Проверка задания', kind: 'training', tasks: [params.id], visibility: 'private' } });
    const a = await api('/attempts', { method: 'POST', body: { variant: v.variant._id } });
    navigate('/solve/' + a.attempt._id);
  };

  const card = h('div.card.stack',
    h('div.grid.grid-2', h('label.field', h('span.label', 'Номер задания'), f.n), h('label.field', h('span.label', 'Тип'), f.type)),
    h('div.grid.grid-2', h('label.field', h('span.label', 'Сложность'), f.difficulty), h('label.field', h('span.label', 'Доступ'), f.visibility)),
    h('label.field', h('span.label', 'Формулировка'), f.instruction),
    h('div.field', h('span.label', 'Текст задания'), dslBar, f.body),
    h('div.field', { style: { display: meta().auto === 'links' ? '' : 'none' } }, h('span.label', 'Соответствие'), mBox),
    h('div.field', h('span.label', 'Текст для анализа'), f.passageSel, pBox),
    h('label.field', h('span.label', 'Ответ'), f.answer, typeHint),
    h('label.field', h('span.label', 'Подсказки'), f.hints, h('span.hint-text', 'Ученик открывает их по одной; в работе от учителя вы увидите, кто открыл.')),
    h('label.field', h('span.label', 'Объяснение'), f.explanation),
    h('div.field', h('span.label', 'Правила (ссылки на теорию в разборе)'), rulesBox),
    h('label.field', h('span.label', 'Источник'), f.source),
  );
  syncMeta();
  refresh.flush();
  return h('div',
    h('a.link-btn.mb', { href: '/teacher?tab=tasks' }, icon('chevronL', 15), 'Кабинет'),
    pageHead(params.id ? 'Редактирование задания' : 'Новое задание', 'Слева — разметка, справа — как задание увидит ученик.',
      h('div.row', params.id ? h('button.btn.btn-danger', { type: 'button', onclick: del }, 'Удалить') : null,
        params.id ? h('button.btn.btn-ghost', { type: 'button', onclick: tryIt }, icon('play', 15), 'Решить самому') : null,
        h('button.btn.btn-primary', { type: 'button', onclick: saveIt }, 'Сохранить'))),
    h('div.editor', card,
      h('div.card.editor-preview',
        h('div.row-between.mb', h('span.pop-sub', 'Предпросмотр'), h('label.check', h('input', { type: 'checkbox', onchange: (e) => { revealPreview = e.target.checked; refresh.flush(); } }), 'Как после проверки')),
        previewBox)),
  );
}

export async function variant({ params }) {
  guard();
  const s = subject();
  let v = { title: '', description: '', kind: 'exam', visibility: 'unlisted', tasks: [], settings: { timeLimit: 0, allowHints: true, allowRules: true, showTable: true }, official: false };
  let picked = [];
  if (params.id) {
    const r = (await api('/variants/' + params.id)).variant;
    if (!r.canEdit) throw Object.assign(new Error('Это не ваш вариант'), { status: 403 });
    v = r;
    const full = await Promise.all(r.tasks.map((x) => api('/tasks/' + x._id, { silent: true }).then((d) => d.task).catch(() => null)));
    picked = full.filter(Boolean);
  }
  const title = h('input.input', { value: v.title, placeholder: 'Пробный вариант №1' });
  const desc = h('textarea.input', { rows: 2, placeholder: 'Коротко о варианте' }); desc.value = v.description || '';
  const kind = select([['exam', 'Пробный вариант (ответы после завершения)'], ['training', 'Тренировка (проверка сразу)']], v.kind);
  const vis = select([['public', 'Открытый — в каталоге'], ['unlisted', 'По ссылке или коду'], ['private', 'Закрытый — только для моих классов']], v.visibility);
  const time = h('input.input', { type: 'number', min: 0, max: 600, value: v.settings?.timeLimit || 0 });
  const hints = h('input', { type: 'checkbox', checked: v.settings?.allowHints !== false });
  const rulesC = h('input', { type: 'checkbox', checked: v.settings?.allowRules !== false });
  const table = h('input', { type: 'checkbox', checked: v.settings?.showTable !== false });
  const official = h('input', { type: 'checkbox', checked: !!v.official });
  const list = h('div.stack');
  const sum = h('span.muted.small');

  function previewVariant() {
    if (!picked.length) { toast('Сначала добавьте задания'); return; }
    const ids = picked.map((task) => task._id);
    const answers = new Map();
    const cache = new Map();
    const content = h('div.variant-preview-content');
    let index = 0, ticket = 0, view, closed = false;
    const steps = h('div.chips', { 'aria-label': 'Задания варианта' });
    const label = h('span.muted', { role: 'status' });
    const previous = h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => change(index - 1) }, 'Назад');
    const next = h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => change(index + 1) }, 'Далее');
    const dialog = modal({
      title: 'Предпросмотр ученика',
      wide: true,
      body: h('div.stack', h('strong', title.value.trim() || 'Вариант без названия'),
        h('div.row-between', label, h('div.row', previous, next)), steps, content),
      onClose: () => { closed = true; view?.destroy(); },
    });
    async function change(to) {
      if (to < 0 || to >= ids.length) return;
      const request = ++ticket;
      index = to;
      previous.disabled = !index;
      next.disabled = index + 1 >= ids.length;
      label.textContent = `Задание ${index + 1} из ${ids.length}`;
      steps.replaceChildren(...ids.map((id, i) => h('button', { type: 'button',
        class: 'chip' + (i === index ? ' on' : ''), 'aria-pressed': String(i === index),
        'aria-label': 'Позиция ' + (i + 1), onclick: () => change(i),
      }, picked[i].n)));
      view?.destroy(); view = null;
      content.replaceChildren(h('p.muted', 'Загрузка…'));
      const id = ids[index];
      try {
        if (!cache.has(id)) cache.set(id, (await api('/tasks/' + id, { silent: true })).task);
        if (closed || ticket !== request) return;
        const task = { ...cache.get(id), revealed: false };
        task.body = stripBody(task.body);
        delete task.answer;
        delete task.explanation;
        delete task.hints;
        view = createTaskView({ task, state: answers.get(id), onChange: (state) => answers.set(id, state),
          openRule: () => toast('Подсказки и правила задаются в настройках варианта') });
        content.replaceChildren(h('h3', taskMeta(task.n)?.title || 'Задание ' + task.n),
          h('div.task-instr', { html: md(task.instruction) }), view.el);
      } catch (error) {
        if (!closed && ticket === request) content.replaceChildren(h('p.muted', error.message), h('button.btn.btn-ghost', { type: 'button', onclick: () => change(to) }, 'Повторить'));
      }
    }
    dialog.card.classList.add('teacher-variant-preview');
    change(0);
  }

  function drawList() {
    list.replaceChildren(...picked.map((t, i) => h('div.pick-row',
      h('div.pick-n', t.n),
      h('div', { style: { minWidth: 0 } }, h('div.pick-text', stripBody(t.body || '').replace(/\{[^}]*\}/g, '..').replace(/\n/g, ' ').slice(0, 100) || t.instruction?.slice(0, 100)), h('div.tags.mt', tag(DIFF[t.difficulty]), t.author ? tag(t.author.name) : tag('ruEGE', 'ok'))),
      h('div.row',
        h('button.icon-btn', { type: 'button', 'aria-label': 'Выше', disabled: i === 0, onclick: () => { [picked[i - 1], picked[i]] = [picked[i], picked[i - 1]]; drawList(); } }, '↑'),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Ниже', disabled: i === picked.length - 1, onclick: () => { [picked[i + 1], picked[i]] = [picked[i], picked[i + 1]]; drawList(); } }, '↓'),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Убрать', onclick: () => { picked.splice(i, 1); drawList(); loadBank(); } }, icon('x', 16))))));
    const max = picked.reduce((a, t) => a + (taskMeta(t.n)?.max || 1), 0);
    sum.textContent = `${pluralN(picked.length, 'задание', 'задания', 'заданий')} · максимум ${max} первичных`;
    if (!picked.length) list.append(h('p.muted', 'Добавьте задания из банка справа или заполните автоматически.'));
  }
  drawList();

  let bn = 1;
  let bankPage = 0;
  let bankRequest = 0;
  const bankList = h('div.stack');
  const search = h('input.input', { type: 'search', placeholder: 'Код или фрагмент условия', 'aria-label': 'Поиск в банке' });
  const pager = h('div.row');
  let bankItems = [];
  const bankDifficulty = select([['', 'Любая сложность'], ...Object.entries(DIFF)], '', {
    'aria-label': 'Сложность', onchange: () => { bankPage = 0; loadBank(); },
  });
  const bankRule = select([['', 'Все правила']], '', {
    'aria-label': 'Правило', onchange: () => { bankPage = 0; loadBank(); },
  });
  const addVisible = h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: true, onclick: () => {
    const current = new Set(picked.map((task) => task._id));
    const next = bankItems.filter((task) => !current.has(task._id)).slice(0, 3);
    picked.push(...next);
    drawList(); loadBank();
  } }, 'Добавить до трёх с этой страницы');
  function drawBankRules() {
    bankRule.replaceChildren(h('option', { value: '' }, 'Все правила'),
      Object.values(store.ruleMap).filter((item) => item.n === bn).map((item) => h('option', { value: item.key }, item.title)));
  }
  async function loadBank() {
    const request = ++bankRequest;
    addVisible.disabled = true;
    const query = new URLSearchParams({ n: bn, limit: 12, page: bankPage, q: search.value.trim(), rule: bankRule.value, difficulty: bankDifficulty.value });
    try {
      const { items, total } = await api('/tasks?' + query, { silent: true });
      if (request !== bankRequest) return;
      bankItems = items;
      addVisible.disabled = items.every((t) => picked.some((p) => p._id === t._id));
      bankList.replaceChildren(...(items.length ? items.map((t) => {
        const has = picked.some((p) => p._id === t._id);
        return h('div.pick-row',
          h('div.pick-n', t.n),
          h('div', h('div.pick-text', stripBody(t.body || '').slice(0, 100) || t.instruction?.slice(0, 100)),
            h('div.tags.mt', tag(DIFF[t.difficulty]), t.sourceId ? tag(t.sourceId) : null)),
          h('button', { type: 'button', class: 'btn btn-sm ' + (has ? 'btn-ghost' : 'btn-primary'), disabled: has,
            onclick: (event) => {
              if (picked.some((p) => p._id === t._id)) return;
              picked.push(t); drawList(); addVisible.disabled = bankItems.every((item) => picked.some((p) => p._id === item._id)); event.currentTarget.disabled = true; event.currentTarget.textContent = 'Добавлено';
            } }, has ? 'Добавлено' : 'Добавить'));
      }) : [h('p.muted', 'В банке нет заданий по этому запросу.')]));
      pager.replaceChildren(
        h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: bankPage === 0, onclick: () => { bankPage--; loadBank(); } }, 'Назад'),
        h('span.muted.small', total ? `${bankPage + 1} из ${Math.ceil(total / 12)}` : '0 заданий'),
        h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: (bankPage + 1) * 12 >= total, onclick: () => { bankPage++; loadBank(); } }, 'Далее'));
    } catch (e) {
      if (request === bankRequest) bankList.replaceChildren(h('p', e.message));
    }
  }
  let searchTimer;
  search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { bankPage = 0; loadBank(); }, 230); });
  const bankN = select(s.tasks.map((x) => [x.n, `${x.n}. ${x.short}`]), bn, {
    'aria-label': 'Номер задания', onchange: (e) => { bn = Number(e.target.value); bankPage = 0; drawBankRules(); loadBank(); },
  });
  drawBankRules();
  loadBank();
  const autofill = async () => {
    if (picked.length && !(await confirmDialog('Заменить выбранные задания полным пробником?', { ok: 'Заменить' }))) return;
    const { tasks } = await api('/variants/suggest', { method: 'POST', body: {} });
    picked = tasks;
    drawList(); loadBank();
    if (!time.value || time.value === '0') time.value = s.duration;
  };
  const saveIt = async () => {
    if (!picked.length) { toast('Добавьте задания'); return; }
    const body = { title: title.value || 'Без названия', description: desc.value, kind: kind.value, visibility: vis.value, tasks: picked.map((t) => t._id), official: official.checked, settings: { timeLimit: Number(time.value) || 0, allowHints: hints.checked, allowRules: rulesC.checked, showTable: table.checked } };
    const nums = new Set(picked.map((t) => t.n));
    if (nums.size === 1) body.n = [...nums][0];
    const r = params.id ? await api('/variants/' + params.id, { method: 'PUT', body }) : await api('/variants', { method: 'POST', body });
    toast('Вариант сохранён', 'ok');
    navigate('/v/' + r.variant.code);
  };
  const del = async () => {
    if (!(await confirmDialog('Удалить вариант? Работы в классах с ним перестанут открываться.', { ok: 'Удалить', danger: true }))) return;
    await api('/variants/' + params.id, { method: 'DELETE' }); navigate('/teacher?tab=variants');
  };
  return h('div',
    h('a.link-btn.mb', { href: '/teacher?tab=variants' }, icon('chevronL', 15), 'Кабинет'),
    pageHead(params.id ? 'Редактирование варианта' : 'Новый вариант', 'Соберите пробник или тренировку из банка заданий и своих заданий.',
      h('div.row', params.id ? h('button.btn.btn-danger', { type: 'button', onclick: del }, 'Удалить') : null,
        h('button.btn.btn-ghost', { type: 'button', onclick: previewVariant }, icon('eye', 16), 'Предпросмотр'),
        h('button.btn.btn-primary', { type: 'button', onclick: (event) => btnLoading(event.currentTarget, saveIt) }, 'Сохранить'))),
    h('div.editor',
      h('div.stack',
        h('div.card.stack',
          h('label.field', h('span.label', 'Название'), title),
          h('label.field', h('span.label', 'Описание'), desc),
          h('div.grid.grid-2', h('label.field', h('span.label', 'Формат'), kind), h('label.field', h('span.label', 'Доступ'), vis)),
          h('label.field', h('span.label', 'Время, минут (0 — без ограничения)'), time),
          h('label.check', hints, 'Разрешить подсказки'), h('label.check', rulesC, 'Разрешить открывать правила'), h('label.check', table, 'Показывать таблицу результатов участникам'),
          isAdmin() ? h('label.check', official, 'Официальный вариант ruEGE') : null),
        h('div.card', h('div.row-between.mb', h('div', h('h3', 'Задания'), sum), h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: autofill }, 'Заполнить полный ЕГЭ')), list)),
      h('div.card.editor-preview.stack', h('h3', 'Банк заданий'), bankN, h('div.study-basic-filters', bankDifficulty, bankRule), search, addVisible, pager, bankList),
    ),
  );
}
