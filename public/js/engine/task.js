import { essayMetrics } from '/shared/essay.js';
// Движок интерактивного задания: пропуски, пометки над словами, знаки препинания,
// строки-ответы, номера предложений, соответствия с линиями, выделения и конструкции,
// история изменений (отменить/повторить), автосборка ответа.
import { parseBody, wordText, JOIN, PUNCT_CYCLE } from '/shared/dsl.js';
import { h, icon, clear, popover, closePopover, store, md, modal, confirmDialog, taskMeta } from '../core.js';

export const POS = [
  ['sush', 'сущ.', 'Существительное'], ['pril', 'прил.', 'Прилагательное'], ['glag', 'глаг.', 'Глагол'],
  ['prich', 'прич.', 'Причастие'], ['deepr', 'деепр.', 'Деепричастие'], ['narech', 'нареч.', 'Наречие'],
  ['mest', 'мест.', 'Местоимение'], ['chisl', 'числ.', 'Числительное'], ['predl', 'предл.', 'Предлог'],
  ['soyuz', 'союз', 'Союз'], ['chast', 'част.', 'Частица'], ['mezhd', 'межд.', 'Междометие'],
];
export const MEMBERS = [
  ['podl', 'Подлежащее', 'сплошная линия'], ['skaz', 'Сказуемое', 'двойная линия'], ['opred', 'Определение', 'волнистая линия'],
  ['dop', 'Дополнение', 'пунктир'], ['obst', 'Обстоятельство', 'точка-тире'],
];
const MORPH = {
  spr: ['Спряжение', [['I', 'I спр.'], ['II', 'II спр.'], ['raz', 'разноспр.']]],
  lico: ['Лицо', [['1', '1 л.'], ['2', '2 л.'], ['3', '3 л.']]],
  chislo: ['Число', [['ed', 'ед. ч.'], ['mn', 'мн. ч.']]],
  vremya: ['Время', [['nast', 'наст.'], ['prosh', 'прош.'], ['bud', 'буд.']]],
  zalog: ['Залог', [['deistv', 'действ.'], ['strad', 'страд.']]],
  forma: ['Форма', [['poln', 'полн.'], ['krat', 'кратк.']]],
  vid: ['Вид', [['sov', 'сов.'], ['nesov', 'несов.']]],
  suff: ['Суффикс', [['en', '-ен-'], ['n', '-н-'], ['onn', '-онн-'], ['enn', '-енн-'], ['an', '-ан-/-ян-'], ['in', '-ин-']]],
};
const MORPH_FOR = { glag: ['spr', 'lico', 'chislo', 'vremya', 'vid'], prich: ['zalog', 'vremya', 'vid', 'forma', 'suff'], pril: ['forma', 'suff'], deepr: ['vid'], sush: ['chislo'] };
export const GROUPS = [
  ['hl-y', 'Маркер: сплошной', 'mark'], ['hl-g', 'Маркер: диагональные линии', 'mark'], ['hl-b', 'Маркер: точки', 'mark'], ['hl-p', 'Маркер: горизонтальные линии', 'mark'],
  ['c-prich', 'Причастный оборот', 'c'], ['c-deepr', 'Деепричастный оборот', 'c'], ['c-vvod', 'Вводное слово / конструкция', 'c'],
  ['c-obr', 'Обращение', 'c'], ['c-odn', 'Однородные члены', 'c'], ['c-osn', 'Грамматическая основа', 'c'],
  ['c-main', 'Главная часть [ ]', 'b'], ['c-sub', 'Придаточная часть ( )', 'b'], ['c-part', 'Часть сложного предложения [ ]', 'b'],
];
const BR = { 'c-main': ['[', ']'], 'c-part': ['[', ']'], 'c-sub': ['(', ')'], 'c-vvod': ['⟨', '⟩'], 'c-obr': ['⟨', '⟩'] };
const GROUP_NAME = Object.fromEntries(GROUPS.map((g) => [g[0], g[1]]));
const LETTERS_RU = 'АБВГДЕЖЗИК';
// Клавиши для быстрого ввода буквы в пропуск (русская и английская раскладки)
const KEY_TO_LETTER = { 'w':'ц','e':'у','r':'к','t':'е','y':'н','u':'г','i':'ш','o':'щ','p':'з','[':'х',']':'ъ',"'":'э','a':'ф','s':'ы','d':'в','f':'а','g':'п','h':'р','j':'о','k':'л','l':'д',';':'ж','z':'я','x':'ч','c':'с','v':'м','b':'и','n':'т','m':'ь',',':'б','.':'ю' };
function keyToLetter(key) {
  const k = String(key).toLowerCase();
  if (/[а-яё]/.test(k)) return k === 'ё' ? 'е' : k;
  return KEY_TO_LETTER[k] || null;
}

export function emptyState() {
  return { gaps: {}, words: {}, spaces: {}, slots: {}, rows: [], nums: [], links: {}, groups: [], strokes: [], essayRefs: [], essayChecklist: {}, answer: '', answerManual: false, essay: '' };
}
function normState(s) { return { ...emptyState(), ...(s && typeof s === 'object' ? JSON.parse(JSON.stringify(s)) : {}) }; }

export function ruleInfo(key) { return store.ruleMap[key] || null; }

export function showRule(key) {
  const r = ruleInfo(key);
  if (!r) return;
  modal({
    title: r.title,
    body: h('div',
      h('div.prose', { html: md(r.text) }),
      h('a.btn.btn-ghost.mt', { href: `/theory/${r.theory}#${r.anchor}`, target: '_blank', rel: 'noopener' }, icon('book'), 'Открыть теорию к заданию ' + r.n)),
  });
}

/**
 * @param {object} o
 *  task, state, readonly, reveal, onChange(state, answer), openRule(key, word) -> Promise, onReport()
 */
export function createTaskView(o) {
  const task = o.task;
  const meta = taskMeta(task.n, task.subject) || { auto: null, answer: task.answerType };
  const answerType = task.answerType || meta.answer;
  const auto = answerType === 'word' || o.annotationOnly ? null : meta.auto;
  const nnForAnswer = /одн[ау] (?:буква )?н(?![А-ЯЁ])|буква н(?![А-ЯЁ])/iu.test(task.instruction || '') ? 'н' : 'нн';
  // Слова условия, которые в КИМ выделяют (подчёркивание или заглавные),
  // показываем жирным: так видно, о чём именно спрашивают.
  const emphasis = !!(task.hintCaps ?? meta.hintCaps);
  // Выделение — это ЗАГЛАВНЫЕ буквы, а не обычная заглавная в начале
  // предложения: «ЦЕЛЫЙ» выделено, «Изящное» — нет. Смешанный регистр
  // («КАКИМ(ТО)», «(НЕ)РАСПУСТИВШИЕСЯ») тоже считается выделением.
  const isEmph = (txt) => {
    if (!emphasis) return false;
    const letters = String(txt).replace(/[^А-Яа-яЁё]/g, '');
    if (letters.length < 2) return false;
    return /[А-ЯЁ]/.test(letters.slice(1));
  };
  let reveal = !!o.reveal;
  const readonly = !!o.readonly;
  let state = normState(o.state);
  if (o.answer && !state.answer) state.answer = o.answer;
  const past = []; const future = [];
  let brush = false;
  let quickMark = '';
  let stressMode = false;
  const vowel = /[аеёиоуыэюя]/i;
  const marks = {
    16: ['c-osn', 'c-odn'], 17: ['c-prich', 'c-deepr'], 18: ['c-vvod', 'c-obr'],
    19: ['c-main', 'c-sub'], 20: ['c-osn', 'c-sub'], 21: ['c-osn', 'c-odn'],
  }[task.n] || [];
  const shortMarks = {
    'c-osn': 'Основа', 'c-odn': 'Однородные члены', 'c-prich': 'Причастный оборот',
    'c-deepr': 'Деепричастный оборот', 'c-vvod': 'Вводное слово', 'c-obr': 'Обращение',
    'c-main': 'Главная часть', 'c-sub': 'Придаточная часть',
  };

  const parseOpts = (prefix) => ({ n: task.n, letters: meta.letters, join: meta.join, auto, prefix, nnValue: nnForAnswer, answer: reveal && task.answer ? task.answer : undefined });
  let P = parseBody(task.body || '', parseOpts(''));
  let PP = task.passage?.body ? parseBody(task.passage.body, { ...parseOpts('P'), answer: undefined, n: 0, auto: auto === 'sentences' ? 'sentences' : null }) : null;
  const matchingText = Object.fromEntries(['left', 'right'].map((side) => [side,
    (task.matching?.[side] || []).map((value, i) => parseBody(value.replace(/^\s*(?:[А-ЯЁ]|\d+)\)\s*/i, ''),
      { prefix: 'M' + side + i + '-' })),
  ]));
  const allGaps = () => Object.assign({}, P.gaps, PP?.gaps, ...[...matchingText.left, ...matchingText.right].map((parsed) => parsed.gaps));
  const wordIndex = {};
  const words = {};
  const indexWords = () => {
    for (const parsed of [P, PP, ...matchingText.left, ...matchingText.right]) {
      if (!parsed) continue;
      let i = 0;
      for (const ln of parsed.lines) for (const it of ln.items) if (it.t === 'w') { wordIndex[it.id] = i++; words[it.id] = it; }
    }
  };
  indexWords();

  const root = h('div.task-view' + (readonly ? '.is-readonly' : ''));
  const toolbar = h('div.task-tools');
  const passageBox = h('div.passage-box');
  const bodyBox = h('div.task-body', { lang: 'ru' });
  const matchBox = h('div.match-box');
  const answerBox = h('div.answer-box');
  const essayBox = h('div.essay-box');
  const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  drawing.classList.add('workspace-draw');
  drawing.setAttribute('viewBox', '0 0 1000 220');
  drawing.setAttribute('preserveAspectRatio', 'none');
  drawing.setAttribute('role', 'img');
  drawing.setAttribute('aria-label', 'Черновик для рисования');
  drawing.toggleAttribute('hidden', !state.strokes.length);
  root.append(toolbar, drawing, passageBox, bodyBox, matchBox, essayBox, answerBox);
  let stroke;
  function toggleDrawing() {
    drawing.toggleAttribute('hidden');
    renderToolbar();
  }
  function toggleBrush(marker = '') {
    brush = marker === quickMark ? !brush : true;
    quickMark = marker;
    if (stressMode) {
      stressMode = false;
      renderBody();
    }
    root.classList.toggle('brush-on', brush);
    renderToolbar();
  }
  function toggleStress() {
    stressMode = !stressMode;
    if (stressMode) {
      brush = false;
      quickMark = '';
      root.classList.remove('brush-on');
    }
    renderToolbar();
    renderBody();
  }
  function paintDrawing() {
    drawing.replaceChildren(...[...state.strokes, ...(stroke ? [stroke] : [])].map((points) => {
      const line = document.createElementNS(drawing.namespaceURI, 'polyline');
      line.setAttribute('points', points.join(' '));
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', 'currentColor');
      line.setAttribute('stroke-width', '2');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      return line;
    }));
  }
  function drawPoint(e) {
    const rect = drawing.getBoundingClientRect();
    const x = Math.max(0, Math.min(1000, Math.round((e.clientX - rect.left) * 1000 / rect.width)));
    const y = Math.max(0, Math.min(220, Math.round((e.clientY - rect.top) * 220 / rect.height)));
    return x + ',' + y;
  }
  if (!readonly) {
    drawing.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || state.strokes.length >= 24) return;
      drawing.setPointerCapture(e.pointerId);
      stroke = [drawPoint(e)];
    });
    drawing.addEventListener('pointermove', (e) => {
      if (!stroke || !drawing.hasPointerCapture(e.pointerId) || stroke.length >= 84) return;
      const point = drawPoint(e);
      if (point !== stroke.at(-1)) { stroke.push(point); paintDrawing(); }
    });
    drawing.addEventListener('lostpointercapture', () => {
      if (!stroke) return;
      const points = stroke;
      stroke = null;
      if (points.length > 1) commit((s) => s.strokes.push(points));
    });
  }

  // ---------- история ----------
  function commit(mutator, { silent = false } = {}) {
    if (readonly) return;
    past.push(JSON.stringify(state));
    if (past.length > 200) past.shift();
    future.length = 0;
    mutator(state);
    if (!state.answerManual) state.answer = autoAnswer();
    rerender();
    if (!silent) o.onChange?.(state, state.answer);
  }
  function undo() {
    if (!past.length) return;
    future.push(JSON.stringify(state));
    state = JSON.parse(past.pop());
    rerender(); o.onChange?.(state, state.answer);
  }
  function redo() {
    if (!future.length) return;
    past.push(JSON.stringify(state));
    state = JSON.parse(future.pop());
    rerender(); o.onChange?.(state, state.answer);
  }
  const onKey = (e) => {
    if (readonly || !root.isConnected) return;
    const modal = document.querySelector('.modal-wrap:last-of-type');
    if (modal && !modal.contains(root)) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { e.preventDefault(); redo(); }
    else if (e.altKey && e.code === 'KeyB') { e.preventDefault(); toggleBrush(); }
    else if (e.altKey && e.code === 'KeyD') { e.preventDefault(); toggleDrawing(); }
    else if (e.altKey && e.code === 'KeyA') { e.preventDefault(); root.querySelector('.answer-input, textarea.essay')?.focus(); }
    else if (e.altKey && e.code === 'KeyU') { e.preventDefault(); if (task.n === 4) toggleStress(); }
    else if (e.altKey && e.code === 'KeyX') { e.preventDefault(); clearAll(); }
    else if (e.key === 'F1') { e.preventDefault(); showLegend(); }
    else if (!e.altKey && !e.ctrlKey && !e.metaKey && matchSel != null && /^[1-9]$/.test(e.key) && task.matching?.right.some((t, i) => rightNum(t, i) === e.key)) {
      e.preventDefault(); matchChoice(matchSel, e.key);
    }
  };
  document.addEventListener('keydown', onKey);

  // ---------- ответ ----------
  function rightNum(text, i) { const m = String(text).match(/^\s*(\d+)\)/); return m ? m[1] : String(i + 1); }
  function leftLetter(text, i) { const m = String(text).match(/^\s*([А-ЯЁ])\)/); return m ? m[1] : LETTERS_RU[i]; }
  function autoAnswer() {
    if (answerType === 'essay') return state.essay || '';
    const num = (a, b) => Number(a) - Number(b);
    if (auto === 'rows') return [...state.rows].sort(num).join('');
    if (auto === 'nn') return Object.values(P.gaps).filter((g) => g.kind === 'nn' && g.label && state.gaps[g.id] === nnForAnswer).map((g) => g.label).sort(num).join('');
    if (auto === 'commas') return Object.values(P.slots).filter((s) => s.label && state.slots[s.id] === ',').map((s) => s.label).sort(num).join('');
    if (auto === 'sentences') return [...state.nums].sort(num).join(',');
    if (auto === 'links' && task.matching) return task.matching.left.map((_, i) => state.links[i] || '').join('').trim();
    return state.answer || '';
  }

  // ---------- проверка (режим разбора) ----------
  const correctAnswer = String(task.answer || '');
  const correctDigits = new Set(correctAnswer.replace(/\D/g, '').split('').filter(Boolean));
  const correctNums = new Set(task.n === 21 ? [...correctAnswer.replace(/\D/g, '')] : correctAnswer.split(/[^0-9]+/).filter(Boolean));
  function verdictGap(gp, v) {
    if (!reveal || gp.correct == null) return '';
    if (v == null || v === '') return gp.correct === '' && v === '' ? 'ok' : 'miss';
    return v === gp.correct || (gp.correct === '' && v === '_') ? 'ok' : 'bad';
  }

  // ---------- рендер ----------
  function rerender() {
    renderToolbar();
    paintDrawing();
    if (PP) renderPassage();
    renderBody();
    renderMatching();
    renderEssay();
    renderAnswer();
  }

  async function clearAll() {
    if (await confirmDialog('Убрать все пометки и ответ в этом задании? Это можно отменить кнопкой «Отменить».', { ok: 'Очистить', danger: true })) commit((s) => { const e = emptyState(); Object.keys(s).forEach((k) => delete s[k]); Object.assign(s, e); });
  }

  function renderToolbar() {
    clear(toolbar);
    if (readonly) { toolbar.append(h('span.muted.small', 'Пометки только для просмотра')); return; }
    const b = (ic, label, fn, props = {}, kbd = '') => h('button.tool-btn', { type: 'button', title: label + (kbd ? ' · ' + kbd : ''), 'aria-label': label, onclick: fn, ...props }, icon(ic, 16), h('span.tool-label', label), kbd ? h('span.kbd-hint', kbd) : null);
    const undoBtn = b('undo', 'Отменить', undo, { disabled: !past.length }, 'Ctrl Z');
    const redoBtn = b('redo', 'Повторить', redo, { disabled: !future.length }, 'Ctrl Y');
    undoBtn.classList.toggle('is-disabled', !past.length);
    redoBtn.classList.toggle('is-disabled', !future.length);
    toolbar.append(
      undoBtn,
      redoBtn,
      b('brush', 'Маркер', () => toggleBrush(), { class: 'tool-btn' + (brush && !quickMark ? ' is-on' : ''), 'aria-pressed': String(brush && !quickMark) }, 'Alt B'),
      task.n === 4 ? b('text', 'Ударение', toggleStress, { 'aria-pressed': String(stressMode) }, 'Alt U') : null,
      ...marks.map((mark) => b('text', shortMarks[mark], () => toggleBrush(mark), { 'aria-pressed': String(brush && quickMark === mark) })),
      b('edit', 'Черновик', toggleDrawing, { 'aria-pressed': String(!drawing.hasAttribute('hidden')) }, 'Alt D'),
      b('trash', 'Очистить', clearAll, {}, 'Alt X'),
      h('span.tool-sep'),
      b('help', 'Клавиши', showLegend, {}, 'F1'),
    );
  }
  const taskTips = {
    4: 'Включите «Ударение», чтобы отметить гласную прямо в слове. Ответ выбирается номером строки.',
    8: 'Выберите пункт слева и предложение справа. Нажатие на цифру также соединяет пару.',
    15: 'Нажимайте на пропуски и выбирайте Н или НН. Ответ соберётся автоматически.',
    16: 'Нажмите на промежуток между словами, чтобы примерить знак препинания.',
    21: 'Отмечайте номера предложений с одинаковым правилом. Можно подписать причину над словом.',
    22: 'Соедините фрагменты с названиями приёмов.',
    26: 'Выберите номер предложения. Рядом появится предыдущее предложение для сравнения.',
    27: 'Выделите фрагмент или нажмите на значок рядом с номером предложения, чтобы сохранить пример в плане.',
  };
  const mechHints = {
    rows: 'Отметьте верные варианты — ответ соберётся из номеров.',
    nn: 'Кликните пропуск и выберите Н или НН. В ответ попадут номера с НН.',
    commas: 'Кликните оранжевую точку, чтобы поставить запятую. Номера соберутся сами.',
    sentences: 'Кликните номера нужных предложений.',
    links: 'Соедините пары: клик по левому пункту, затем по правому. Клик по линии удаляет связь.',
    letters: 'Кликните пропуск и выберите букву.',
    join: 'Выберите: слитно, раздельно или через дефис.',
    essay: 'Пишите по плану К1–К10. Минимум 150 слов.',
  };
  const mechKey = answerType === 'essay' ? 'essay' : (auto || (meta.join ? 'join' : meta.letters ? 'letters' : null));
  const workingHint = taskTips[task.n] || mechHints[mechKey] || 'Введите ответ в поле внизу.';
  root.insertBefore(h('p.workspace-task-hint', workingHint), passageBox);

  function showLegend() {
    modal({
      title: 'Как размечать задание',
      body: h('div.legend',
        h('p', 'Нажмите на пропуск «..», чтобы вставить букву, — или наберите её на клавиатуре. Нажмите на слово, чтобы подписать над ним часть речи, спряжение, лицо, член предложения, ударение или заметку.'),
        h('p', 'Правая кнопка мыши (или долгое нажатие) по слову — открыть правило. Выделите несколько слов мышью или включите «Кисть», чтобы отметить оборот, вводное слово, части сложного предложения или маркер.'),
        h('div.legend-grid', MEMBERS.map(([k, name, how]) => h('div.legend-row', h('span', { class: 'w m-' + k }, h('span.w-text', name.toLowerCase())), h('span.muted', how)))),
        h('p.muted.small', 'Горячие клавиши: Ctrl+Z — отменить, Ctrl+Y — повторить, Alt+B — маркер, Alt+D — черновик, Alt+A — ответ, Alt+U — ударение, Alt+X — очистить, F1 — эта справка.'),
      ),
    });
  }

  const wordScope = (id) => id.startsWith('M') ? id.slice(0, id.indexOf('-')) : id.startsWith('P') ? 'P' : '';
  function groupsAt(wid) {
    const i = wordIndex[wid]; const scope = wordScope(wid);
    return state.groups.filter((g) => wordScope(g.a) === scope && wordIndex[g.a] <= i && i <= wordIndex[g.b]);
  }

  function renderLines(parsed, container, isPassage, lines = parsed.lines) {
    clear(container);
    let prevWord = null;
    for (const ln of lines) {
      if (ln.empty) { container.append(h('div.tl-empty')); continue; }
      const lineEl = h('div', { class: 'tl' + (ln.row != null ? ' tl-row' : '') + (ln.heading ? ' tl-head' : '') });
      if (ln.row != null && !isPassage && auto !== 'rows') lineEl.append(h('span.row-n', ln.row + ')'));
      if (ln.row != null && !isPassage && auto === 'rows') {
        const on = state.rows.includes(ln.row);
        let v = '';
        if (reveal && auto === 'rows') v = correctDigits.has(String(ln.row)) ? (on ? 'ok' : 'miss') : (on ? 'bad' : '');
        lineEl.classList.toggle('row-on', on);
        if (v) lineEl.classList.add('row-' + v);
        lineEl.append(h('button', {
          type: 'button', class: 'row-check' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': `Вариант ${ln.row}` + (on ? ' выбран' : ''),
          disabled: readonly, onclick: () => commit((s) => { s.rows = on ? s.rows.filter((x) => x !== ln.row) : [...s.rows, ln.row]; }),
        }, h('span.row-box', on ? icon('check', 14) : null), h('span.row-n', ln.row + ')')));
      }
      const content = h('span.tl-content');
      lineEl.append(content);
      prevWord = null;
      const items = ln.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.t === 'w') {
          for (const g of state.groups) if (g.a === it.id && BR[g.k]) content.append(h('span', { class: 'gbr gbr-' + g.k }, BR[g.k][0]));
          content.append(renderWord(it, parsed));
          for (const g of state.groups) if (g.b === it.id && BR[g.k]) content.append(h('span', { class: 'gbr gbr-' + g.k }, BR[g.k][1]));
          prevWord = it.id;
        } else if (it.t === 's') {
          const nextW = items.slice(i + 1).find((x) => x.t === 'w');
          const inGroups = prevWord && nextW ? state.groups.filter((g) => groupsAt(prevWord).includes(g) && groupsAt(nextW.id).includes(g)).map((g) => g.k) : [];
          const sign = state.spaces[it.id];
          if (meta.punct && !isPassage && !readonly && prevWord) {
            content.append(h('span', {
              class: 'sp sp-free' + (sign ? ' has' : '') + inGroups.map((k) => ' g-' + k).join(''), role: 'button', tabindex: '-1', title: 'Нажмите, чтобы поставить знак',
              onclick: () => commit((s) => { const c = PUNCT_CYCLE; const nx = c[(c.indexOf(s.spaces[it.id] || '') + 1) % c.length]; if (nx) s.spaces[it.id] = nx; else delete s.spaces[it.id]; }),
            }, sign ? h('span.sp-sign', sign) : null, ' '));
          } else {
            content.append(h('span', { class: 'sp' + inGroups.map((k) => ' g-' + k).join('') }, sign ? h('span.sp-sign', sign) : null, ' '));
          }
        } else if (it.t === 'p') {
          content.append(h('span.pn', it.v));
        } else if (it.t === 'slot') {
          content.append(renderSlot(parsed.slots[it.id]));
        } else if (it.t === 'num') {
          const clickable = auto === 'sentences' && !readonly;
          const on = state.nums.includes(it.v);
          let v = '';
          if (reveal && auto === 'sentences') v = correctNums.has(it.v) ? (on ? 'ok' : 'miss') : (on ? 'bad' : '');
          content.append(h(clickable ? 'button' : 'span', {
            type: clickable ? 'button' : undefined, class: 'snum' + (on ? ' on' : '') + (clickable ? ' clickable' : '') + (v ? ' v-' + v : ''),
            'data-sentence': it.v, 'aria-pressed': clickable ? String(on) : undefined, title: clickable ? 'Выбрать предложение ' + it.v : undefined,
            onclick: clickable ? () => commit((s) => { s.nums = on ? s.nums.filter((x) => x !== it.v) : [...s.nums, it.v]; }) : undefined,
          }, `(${it.v})`));
          if (isPassage && task.n === 27 && !readonly) content.append(h('button.passage-pin', {
            type: 'button', title: 'В план сочинения', 'aria-label': 'В план сочинения · предложение ' + it.v,
            onclick: () => addEssayRef(sentenceText(it.v)),
          }, icon('bookmark', 14)));
        }
      }
      container.append(lineEl);
    }
  }

  function wordLabel(ann) {
    if (!ann) return '';
    const parts = [];
    if (ann.pos) parts.push(POS.find((p) => p[0] === ann.pos)?.[1] || '');
    if (ann.morph) for (const k of Object.keys(MORPH)) if (ann.morph[k]) parts.push(MORPH[k][1].find((x) => x[0] === ann.morph[k])?.[1] || '');
    if (ann.note) parts.push(ann.note.length > 18 ? ann.note.slice(0, 17) + '…' : ann.note);
    return parts.filter(Boolean).join(' ');
  }
  function wordTooltip(wd, ann) {
    const lines = [];
    if (ann?.member) lines.push(MEMBERS.find((m) => m[0] === ann.member)?.[1]);
    if (ann?.pos) lines.push(POS.find((p) => p[0] === ann.pos)?.[2]);
    if (ann?.morph) for (const k of Object.keys(MORPH)) if (ann.morph[k]) lines.push(MORPH[k][0] + ': ' + MORPH[k][1].find((x) => x[0] === ann.morph[k])?.[1]);
    if (ann?.mark) lines.push(ann.mark === 'ok' ? 'Отмечено: верно' : 'Отмечено: ошибка');
    if (ann?.note) lines.push('Заметка: ' + ann.note);
    for (const g of groupsAt(wd.id)) lines.push(GROUP_NAME[g.k]);
    return lines.filter(Boolean);
  }

  function renderWord(wd, parsed) {
    const ann = state.words[wd.id];
    const grp = groupsAt(wd.id);
    const cls = ['w'];
    if (ann?.underline) cls.push('workspace-underline');
    if (ann?.member) cls.push('m-' + ann.member);
    if (ann?.mark) cls.push('mark-' + ann.mark);
    for (const g of grp) cls.push('g-' + g.k);
    for (const g of state.groups) { if (g.a === wd.id) cls.push('g-start'); if (g.b === wd.id) cls.push('g-end'); }
    const el = h('span', { class: cls.join(' '), 'data-wid': wd.id, tabindex: readonly ? undefined : '0' });
    const label = wordLabel(ann);
    if (label) el.append(h('span.w-label', label));
    const txt = h('span.w-text');
    const plain = wd.segs.filter((sg) => sg.t === 'x').map((sg) => sg.v).join('');
    if (isEmph(plain)) el.classList.add('is-emph');
    let charPos = 0;
    for (const sg of wd.segs) {
      if (sg.t === 'x') {
        if (stressMode && task.n === 4 && !readonly) {
          for (let i = 0; i < sg.v.length; i++) {
            const letter = sg.v[i];
            const position = charPos + i;
            txt.append(vowel.test(letter) ? h('button.word-vowel', {
              type: 'button', 'aria-label': 'Ударение на «' + letter.toLowerCase() + '» в слове «' + plain + '», позиция ' + (position + 1),
              'aria-pressed': String(ann?.stress === position),
              onclick: (event) => {
                event.stopPropagation();
                commit((s) => {
                  const word = s.words[wd.id] ||= {};
                  if (word.stress === position) delete word.stress; else word.stress = position;
                });
              },
            }, letter) : letter);
          }
        } else if (ann?.stress != null && ann.stress >= charPos && ann.stress < charPos + sg.v.length) {
          const k = ann.stress - charPos;
          txt.append(sg.v.slice(0, k), h('span.stress', sg.v[k]), sg.v.slice(k + 1));
        } else txt.append(sg.v);
        charPos += sg.v.length;
      } else {
        txt.append(renderGap(parsed.gaps[sg.id]));
      }
    }
    el.append(txt);
    const tip = wordTooltip(wd, ann);
    if (tip.length) el.setAttribute('data-tip', tip.join('\n'));
    if (!readonly) {
      el.addEventListener('keydown', (e) => {
        if (e.target !== el || !['Enter', ' '].includes(e.key)) return;
        e.preventDefault();
        openWordMenu(wd, el, parsed);
      });
      txt.addEventListener('click', (e) => {
        if (e.target.closest('.gap')) return;
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
        if (brush) return;
        openWordMenu(wd, el, parsed);
      });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); openRuleMenu(wd, el, parsed, e); });
      let lp;
      el.addEventListener('touchstart', (e) => { lp = setTimeout(() => { lp = null; openRuleMenu(wd, el, parsed, e.touches[0]); }, 600); }, { passive: true });
      el.addEventListener('touchend', () => { if (lp) clearTimeout(lp); });
      el.addEventListener('touchmove', () => { if (lp) clearTimeout(lp); }, { passive: true });
    }
    return el;
  }

  function gapDisplay(gp, v) {
    if (v == null || v === undefined) return gp.kind === 'join' ? '◦' : gp.kind === 'nn' ? 'н?' : '..';
    if (gp.kind === 'join') return v === '' ? '‿' : v === ' ' ? '␣' : '-';
    if (v === '_') return '∅';
    return v;
  }
  function renderGap(gp) {
    const v = state.gaps[gp.id];
    const verdict = verdictGap(gp, v);
    const cls = ['gap', 'gap-' + gp.kind];
    if (v != null) cls.push('filled');
    if (verdict) cls.push('v-' + verdict);
    if (gp.kind === 'join' && v != null) cls.push('join-' + (v === '' ? 'slit' : v === ' ' ? 'razd' : 'def'));
    const el = h('button', {
      type: 'button', class: cls.join(' '), 'data-gid': gp.id,
      'aria-label': (gp.label ? `Пропуск ${gp.label}` : 'Пропуск') + (v != null ? `, выбрано: ${gp.kind === 'join' ? Object.keys(JOIN).find((k) => JOIN[k] === v) : v}` : ''),
      disabled: readonly ? true : undefined,
    });
    if (gp.label) el.append(h('sup.gap-label', gp.label));
    el.append(h('span.gap-val', gapDisplay(gp, v)));
    if (reveal && gp.note) el.setAttribute('data-tip', gp.note);
    if (reveal && verdict && verdict !== 'ok' && gp.correct != null) el.append(h('span.gap-correct', gp.kind === 'join' ? Object.keys(JOIN).find((k) => JOIN[k] === gp.correct) || '' : (gp.correct === '' ? '∅' : gp.correct)));
    if (!readonly) {
      el.addEventListener('click', (e) => { e.stopPropagation(); onGapClick(gp, el); });
      el.addEventListener('keydown', (e) => {
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const ch = keyToLetter(e.key);
          if (ch && (gp.free || gp.options.map(String).includes(ch))) { e.preventDefault(); setGap(gp, ch, true); }
        } else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); setGap(gp, null, false); }
      });
    }
    return el;
  }
  function setGap(gp, value, advance) {
    commit((s) => { if (value == null) delete s.gaps[gp.id]; else s.gaps[gp.id] = value; });
    closePopover();
    const ids = Object.keys(allGaps());
    const next = advance ? ids[ids.indexOf(gp.id) + 1] : gp.id;
    requestAnimationFrame(() => root.querySelector(`[data-gid="${next || gp.id}"]`)?.focus());
  }
  function openGapMenu(gp, anchor) {
    const opts = gp.kind === 'join' ? Object.keys(JOIN) : gp.options.map(String);
    const cur = state.gaps[gp.id];
    const content = h('div.gap-menu',
      h('div.pop-title', gp.kind === 'join' ? 'Как пишется?' : gp.kind === 'nn' ? 'Н или НН?' : 'Какая буква?'),
      h('div.gap-opts', opts.map((op) => {
        const val = gp.kind === 'join' ? JOIN[op] : op;
        return h('button', { type: 'button', class: 'chip chip-lg' + (cur === val ? ' on' : ''), onmousedown: (e) => e.preventDefault(), onclick: () => setGap(gp, val, true) }, op === '_' ? 'ничего' : op);
      })),
      gp.free ? h('input.input.input-sm', { placeholder: 'Или наберите букву', maxlength: 3, onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) setGap(gp, keyToLetter(e.target.value.trim()) || e.target.value.trim().toLowerCase(), true); } }) : null,
      cur != null ? h('button.link-btn', { type: 'button', onclick: () => setGap(gp, null, false) }, 'Очистить') : null,
    );
    popover(anchor, content, { cls: 'pop-gap', keepOpenOn: anchor });
  }
  // Клик по пропуску: если вариант только один — вставляем сразу, без меню.
  function onGapClick(gp, el) {
    closePopover();
    const opts = gp.kind === 'join' ? Object.keys(JOIN) : gp.options.map(String);
    if (gp.kind === 'letter' && opts.length === 1) { setGap(gp, opts[0], true); return; }
    openGapMenu(gp, el);
  }

  function renderSlot(sl) {
    const v = state.slots[sl.id] || '';
    let verdict = '';
    if (reveal && sl.correct != null) verdict = (v === sl.correct) ? (v ? 'ok' : '') : (v ? 'bad' : 'miss');
    const cycle = auto === 'commas' ? ['', ','] : PUNCT_CYCLE;
    const el = h('button', {
      type: 'button', class: 'slot' + (v ? ' has' : '') + (verdict ? ' v-' + verdict : ''), disabled: readonly ? true : undefined,
      'aria-label': `Позиция ${sl.label || ''}: ${v === ',' ? 'запятая' : v ? v : 'без знака'}`,
      'data-tip': `Позиция ${sl.label || ''}: ${v === ',' ? 'запятая' : v ? 'знак «' + v + '»' : 'знак не нужен'}` + (reveal && sl.correct != null ? `\nВерно: ${sl.correct === ',' ? 'запятая' : sl.correct ? sl.correct : 'без знака'}` : ''),
      onclick: () => commit((s) => { const nx = cycle[(cycle.indexOf(s.slots[sl.id] || '') + 1) % cycle.length]; if (nx) s.slots[sl.id] = nx; else delete s.slots[sl.id]; }),
    }, h('span.slot-sign', v || (verdict === 'miss' ? sl.correct : '')), sl.label ? h('sup.slot-label', sl.label) : null);
    return el;
  }

  // ---------- меню слова ----------
  function openWordMenu(wd, anchor, parsed) {
    const draw = () => {
      const ann = state.words[wd.id] || {};
      const upd = (fn) => { commit((s) => { const a = { ...(s.words[wd.id] || {}) }; fn(a); const clean = Object.fromEntries(Object.entries(a).filter(([, v]) => v != null && v !== '' && !(typeof v === 'object' && !Object.keys(v).length))); if (Object.keys(clean).length) s.words[wd.id] = clean; else delete s.words[wd.id]; }); draw(); };
      const chips = (list, cur, onPick) => h('div.chips', list.map(([k, label]) => h('button', { type: 'button', class: 'chip' + (cur === k ? ' on' : ''), onclick: () => onPick(cur === k ? null : k) }, label)));
      const plain = wd.segs.map((sg) => sg.t === 'x' ? sg.v : '\u0000').join('');
      const showStress = task.n === 4 || ann.stress != null;
      const morphKeys = MORPH_FOR[ann.pos] || (meta.morph && !ann.pos ? ['spr', 'lico', 'chislo'] : []);
      const stressBlock = h('div.pop-sec',
        h('div.pop-sub', 'Ударение'),
        h('div.chips.stress-chips', [...plain].map((ch, i) => /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/.test(ch) ? h('button', { type: 'button', class: 'chip' + (ann.stress === i ? ' on' : ''), onclick: () => upd((a) => { a.stress = a.stress === i ? null : i; }) }, plain.slice(Math.max(0, i - 1), i), h('b', ch), plain.slice(i + 1, i + 2)) : null)),
      );
      const box = h('div.word-menu',
        h('div.pop-title', wordText(wd, parsed.gaps, state.gaps)),
        showStress && task.n === 4 ? stressBlock : null,
        h('div.pop-sec', h('div.pop-sub', 'Часть речи'), chips(POS.map((p) => [p[0], p[1]]), ann.pos, (v) => upd((a) => { a.pos = v; if (!v) a.morph = null; }))),
        morphKeys.length ? h('div.pop-sec', morphKeys.map((k) => h('div.morph-row', h('span.pop-sub', MORPH[k][0]), chips(MORPH[k][1], ann.morph?.[k], (v) => upd((a) => { a.morph = { ...(a.morph || {}) }; if (v) a.morph[k] = v; else delete a.morph[k]; }))))) : null,
        h('div.pop-sec', h('div.pop-sub', 'Член предложения'), chips(MEMBERS.map((m) => [m[0], m[1]]), ann.member, (v) => upd((a) => { a.member = v; }))),
        h('div.pop-sec.pop-inline',
          h('button', { type: 'button', class: 'chip chip-ok' + (ann.mark === 'ok' ? ' on' : ''), onclick: () => upd((a) => { a.mark = a.mark === 'ok' ? null : 'ok'; }) }, icon('check', 14), 'Верно'),
          h('button', { type: 'button', class: 'chip chip-bad' + (ann.mark === 'bad' ? ' on' : ''), onclick: () => upd((a) => { a.mark = a.mark === 'bad' ? null : 'bad'; }) }, icon('x', 14), 'Ошибка'),
          h('button', { type: 'button', class: 'chip' + (ann.underline ? ' on' : ''), onclick: () => upd((a) => { a.underline = !a.underline; }) }, 'Подчеркнуть'),
          h('button.chip', { type: 'button', onclick: () => { closePopover(); addGroupFlow(wd.id, wd.id, anchor); } }, 'Выделить'),
          answerType === 'word' ? h('button.chip', { type: 'button', onclick: () => { commit((s) => { s.answer = wordText(wd, parsed.gaps, s.gaps).toLowerCase(); s.answerManual = true; }); closePopover(); } }, 'В ответ') : null,
        ),
        !showStress || task.n !== 4 ? h('details.pop-more', h('summary', 'Ударение'), stressBlock) : null,
        h('div.pop-sec', h('input.input.input-sm', {
          placeholder: 'Заметка над словом', value: ann.note || '', maxlength: 60,
          onchange: (e) => upd((a) => { a.note = e.target.value.trim(); }),
          onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
        })),
        h('div.pop-foot',
          h('button.link-btn', { type: 'button', onclick: () => { closePopover(); openRuleMenu(wd, anchor, parsed); } }, icon('book', 14), 'Правило'),
          Object.keys(ann).length ? h('button.link-btn', { type: 'button', onclick: () => upd((a) => { Object.keys(a).forEach((k) => delete a[k]); }) }, 'Сбросить') : null,
        ),
      );
      if (cur && cur.isConnected) { clear(cur); cur.append(box); cur.place?.(); }
      else cur = popover(anchor, box, { cls: 'pop-word' });
    };
    let cur = null;
    draw();
  }

  // ---------- правила ----------
  function rulesForWord(wd, parsed) {
    const keys = [];
    for (const sg of wd.segs) if (sg.t === 'g') { const r = parsed.gaps[sg.id]?.rule; if (r) keys.push(r); }
    for (const k of task.rules || []) keys.push(k);
    return [...new Set(keys)].filter((k) => ruleInfo(k));
  }
  function openRuleMenu(wd, anchor, parsed, ev) {
    const keys = rulesForWord(wd, parsed);
    const word = wordText(wd, parsed.gaps, state.gaps);
    const at = ev && ev.clientX != null ? { left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY, width: 0, height: 0 } : null;
    const content = h('div.rule-menu',
      h('div.pop-title', 'Правила к слову «' + word + '»'),
      keys.length ? keys.map((k) => h('button.menu-item', { type: 'button', onclick: () => { closePopover(); (o.openRule || ((key) => showRule(key)))(k, word); } }, icon('book', 15), ruleInfo(k).title)) : h('p.muted.small', 'Для этого задания правила ещё не привязаны.'),
      h('div.menu-sep'),
      !readonly ? h('button.menu-item', { type: 'button', onclick: () => { closePopover(); openWordMenu(wd, anchor, parsed); } }, icon('edit', 15), 'Разметить слово') : null,
      o.onReport ? h('button.menu-item', { type: 'button', onclick: () => { closePopover(); o.onReport(word); } }, icon('flag', 15), 'Сообщить об ошибке') : null,
    );
    popover(anchor, content, { cls: 'pop-rule', at });
  }

  // ---------- выделение / кисть ----------
  function addGroupFlow(a, b, anchor) {
    if (!a || !b) return;
    if (wordScope(a) !== wordScope(b)) return;
    if (wordIndex[a] > wordIndex[b]) [a, b] = [b, a];
    const words1 = Object.keys(wordIndex).filter((id) => wordScope(id) === wordScope(a) && wordIndex[id] >= wordIndex[a] && wordIndex[id] <= wordIndex[b]);
    const preview = words1.slice(0, 8).map((id) => wordText(words[id], allGaps(), state.gaps)).join(' ') + (words1.length > 8 ? ' …' : '');
    const existing = state.groups.filter((g) => g.a === a && g.b === b);
    const content = h('div.group-menu',
      h('div.pop-title', '«' + preview + '»'),
      h('div.pop-sub', 'Маркер'),
      h('div.chips', GROUPS.filter((g) => g[2] === 'mark').map(([k, name]) => h('button', { type: 'button', class: 'chip swatch sw-' + k, title: name, 'aria-label': name, onclick: () => pick(k) }))),
      h('div.pop-sub', 'Конструкция'),
      h('div.chips', GROUPS.filter((g) => g[2] !== 'mark').map(([k, name]) => h('button', { type: 'button', class: 'chip' + (existing.some((g) => g.k === k) ? ' on' : ''), onclick: () => pick(k) }, name))),
      task.n === 27 && a.startsWith('P') ? h('button.link-btn', { type: 'button', onclick: () => {
        addEssayRef(wordRangeText(a, b));
        window.getSelection()?.removeAllRanges();
        closePopover();
      } }, icon('bookmark', 15), 'В план сочинения') : null,
      existing.length ? h('button.link-btn', { type: 'button', onclick: () => { commit((s) => { s.groups = s.groups.filter((g) => !(g.a === a && g.b === b)); }); closePopover(); } }, 'Снять выделение') : null,
    );
    function pick(k) {
      applyGroup(a, b, k);
      window.getSelection()?.removeAllRanges();
      closePopover();
    }
    popover(anchor, content, { cls: 'pop-group' });
  }
  function applyGroup(a, b, k) {
    if (wordScope(a) !== wordScope(b)) return;
    if (wordIndex[a] > wordIndex[b]) [a, b] = [b, a];
    commit((s) => {
      const current = s.groups.findIndex((g) => g.a === a && g.b === b && g.k === k);
      if (current >= 0) s.groups.splice(current, 1);
      else {
        if (k.startsWith('hl-')) s.groups = s.groups.filter((g) => !(g.a === a && g.b === b && g.k.startsWith('hl-')));
        s.groups.push({ a, b, k });
      }
    });
  }
  function onMouseUp(e) {
    if (readonly || brush) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) return;
    const range = sel.getRangeAt(0);
    const container = e.currentTarget;
    const ws = [...container.querySelectorAll('.w')].filter((el) => range.intersectsNode(el));
    if (!ws.length) return;
    const a = ws[0].dataset.wid, b = ws[ws.length - 1].dataset.wid;
    const r = range.getBoundingClientRect();
    addGroupFlow(a, b, { getBoundingClientRect: () => r, contains: () => false });
  }
  let drag = null;
  function onPointerDown(e) {
    if (!brush || readonly) return;
    const w = e.target.closest('.w'); if (!w) return;
    e.preventDefault();
    drag = { a: w.dataset.wid, b: w.dataset.wid, container: e.currentTarget };
    paintDrag();
  }
  function onPointerMove(e) {
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.w');
    if (el && drag.container.contains(el) && el.dataset.wid !== drag.b) { drag.b = el.dataset.wid; paintDrag(); }
  }
  function onPointerUp() {
    if (!drag) return;
    const d = drag; drag = null;
    const last = d.container.querySelector(`[data-wid="${d.b}"]`);
    d.container.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging'));
    if (quickMark) applyGroup(d.a, d.b, quickMark);
    else addGroupFlow(d.a, d.b, last);
  }
  function paintDrag() {
    const [lo, hi] = [wordIndex[drag.a], wordIndex[drag.b]].sort((x, y) => x - y);
    drag.container.querySelectorAll('.w').forEach((el) => { const i = wordIndex[el.dataset.wid]; el.classList.toggle('dragging', wordScope(el.dataset.wid) === wordScope(drag.a) && i >= lo && i <= hi); });
  }
  for (const box of [bodyBox, passageBox, matchBox]) {
    box.addEventListener('mouseup', onMouseUp);
    box.addEventListener('pointerdown', onPointerDown);
    box.addEventListener('pointermove', onPointerMove);
  }
  document.addEventListener('pointerup', onPointerUp);

  // ---------- всплывающие подписи ----------
  let tipEl = null;
  function onOver(e) {
    const t = e.target.closest('[data-tip]');
    if (!t || !root.contains(t)) { hideTip(); return; }
    if (tipEl?.owner === t) return;
    hideTip();
    tipEl = h('div.word-tip', t.dataset.tip.split('\n').map((l) => h('div', l)));
    tipEl.owner = t;
    document.body.append(tipEl);
    const r = t.getBoundingClientRect();
    tipEl.style.left = Math.max(8, Math.min(window.innerWidth - tipEl.offsetWidth - 8, r.left + r.width / 2 - tipEl.offsetWidth / 2)) + window.scrollX + 'px';
    tipEl.style.top = r.top - tipEl.offsetHeight - 10 + window.scrollY + 'px';
  }
  function hideTip() { tipEl?.remove(); tipEl = null; }
  root.addEventListener('mouseover', onOver);
  root.addEventListener('mouseleave', hideTip);

  // ---------- блоки ----------
  let passageOpen = true;
  const expandedRanges = new Set();
  let wholePassage = false;
  try { wholePassage = localStorage.getItem('ruege:passage-focus') === 'all'; } catch { /* storage unavailable */ }
  let focusedSentence = null;
  const passagesByNumber = new Map();
  if (PP) {
    let n;
    for (const line of PP.lines) for (const item of line.items) {
      if (item.t === 'num') {
        n = item.v;
        if (!passagesByNumber.has(n)) passagesByNumber.set(n, []);
      } else if (n) passagesByNumber.get(n).push(item);
    }
  }
  function itemText(item) {
    if (item.t === 'w') return wordText(item, PP.gaps, state.gaps);
    if (item.t === 's') return ' ';
    if (item.t === 'p') return item.v;
    return item.t === 'num' ? ' (' + item.v + ') ' : '';
  }
  function sentenceText(n) { return passagesByNumber.get(String(n))?.map(itemText).join('').trim() || ''; }
  function wordRangeText(from, to) {
    const items = PP.lines.flatMap((line) => [...line.items, { t: 's' }]);
    const start = items.findIndex((it) => it.id === from);
    const end = items.findIndex((it) => it.id === to);
    return start < 0 || end < start ? '' : items.slice(start, end + 1).map(itemText).join('').trim();
  }
  function jumpTo(n) {
    const details = passageBox.querySelector('details.passage');
    const target = details?.querySelector('[data-sentence="' + n + '"]');
    if (!target) return;
    passageOpen = true;
    details.open = true;
    const collapsed = target.closest('details.workspace-collapse');
    if (collapsed) collapsed.open = true;
    details.querySelector('.sentence-focus')?.classList.remove('sentence-focus');
    focusedSentence = String(n);
    target.classList.add('sentence-focus');
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  function relevantRanges() {
    if (!PP) return [];
    const direction = [task.instruction, task.body].join(' ');
    const result = [...direction.matchAll(/(?:предложени[а-яё]*|предл\.)\s*(\d{1,2})(?:\s*[–—-]\s*(\d{1,2}))?/gi)]
      .map(([, from, to]) => [Number(from), Number(to || from)]).filter(([from]) => passagesByNumber.has(String(from)));
    return [...new Map(result.map((pair) => [pair.join('-'), pair])).values()];
  }
  function passageParagraphs() {
    const paras = [];
    let curP = null;
    for (const ln of PP.lines) {
      const startsNum = ln.items?.[0]?.t === 'num';
      if (ln.empty || (startsNum && curP && curP.nums.length)) { curP = null; if (ln.empty) continue; }
      if (!curP) { curP = { lines: [], nums: [], interactive: false }; paras.push(curP); }
      curP.lines.push(ln);
      for (const it of ln.items) {
        if (it.t === 'num') curP.nums.push(it.v);
        if (it.t === 'slot' || (it.t === 'w' && it.segs?.some((sg) => sg.t === 'g'))) curP.interactive = true;
      }
    }
    return paras.length ? paras : [{ lines: PP.lines.filter((l) => !l.empty), nums: [], interactive: true }];
  }
  function paragraphRelevant(p, ranges) {
    if (p.interactive) return true;
    if (!ranges.length) return false;
    return p.nums.some((v) => ranges.some(([from, to]) =>
      Number(v) >= (task.n === 26 ? from - 1 : from) && Number(v) <= to));
  }
  function passageVisibility() {
    const paras = passageParagraphs();
    const ranges = relevantRanges();
    const vis = paras.map((p) => paragraphRelevant(p, ranges));
    const focused = vis.some(Boolean);
    return { paras, vis: focused ? vis : paras.map(() => true), hidden: focused ? vis.filter((v) => !v).length : 0 };
  }
  function renderFocusedText(container) {
    const { paras, vis } = passageVisibility();
    const foldedIdx = [];
    paras.forEach((p, i) => {
      if (vis[i] || wholePassage) {
        const part = h('div');
        renderLines(PP, part, true, p.lines);
        container.append(part);
      } else foldedIdx.push(i);
    });
    if (foldedIdx.length) {
      const box = h('div');
      for (const i of foldedIdx) {
        const part = h('div');
        renderLines(PP, part, true, paras[i].lines);
        box.append(part);
      }
      container.append(h('details.workspace-collapse.passage-more', { open: expandedRanges.has('fold'), ontoggle: (event) => {
        if (!event.currentTarget.isConnected) return;
        if (event.currentTarget.open) expandedRanges.add('fold'); else expandedRanges.delete('fold');
      } }, h('summary', h('span.open-label', `Показать ещё ${foldedIdx.length} ${pluralPara(foldedIdx.length)}`),
        h('span.close-label', 'Свернуть')), box));
    }
  }
  function pluralPara(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'абзац';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'абзаца';
    return 'абзацев';
  }
  function renderPassage() {
    const previous = passageBox.querySelector('.passage-text');
    const scrollTop = previous?.scrollTop || 0;
    clear(passageBox);
    const text = h('div.passage-text.task-text', { lang: 'ru' });
    renderFocusedText(text);
    const ranges = relevantRanges();
    const compareNum = state.nums.at(-1);
    const compare = task.n === 26 && compareNum && Number(compareNum) > 1 &&
      sentenceText(compareNum) && sentenceText(Number(compareNum) - 1)
      ? h('div.passage-compare', h('strong', 'Сравнить с предыдущим'),
        ...[Number(compareNum) - 1, Number(compareNum)].map((n) => h('p', h('button.link-btn', {
          type: 'button', onclick: () => jumpTo(n),
        }, '(' + n + ')'), ' ', sentenceText(n)))) : null;
    const { hidden: hiddenFocus } = passageVisibility();
    const hidden = wholePassage ? 0 : hiddenFocus;
    const setFocus = (all) => {
      wholePassage = all;
      try { localStorage.setItem('ruege:passage-focus', all ? 'all' : 'focus'); } catch { /* storage unavailable */ }
      renderPassage();
    };
    const controls = (hidden > 0 || passageParagraphs().length > 1) ? h('div.passage-focus-bar',
      h('span.seg',
        h('button', { type: 'button', class: wholePassage ? '' : 'on', onclick: () => setFocus(false) }, 'Только нужное'),
        h('button', { type: 'button', class: wholePassage ? 'on' : '', onclick: () => setFocus(true) }, 'Весь текст')),
      hidden ? h('span.passage-hidden-count', `скрыто ${hidden} ${pluralPara(hidden)}`) : null,
      ...ranges.slice(0, 10).map(([from, to]) => h('button.chip', { type: 'button', onclick: () => jumpTo(from) }, 'К предложениям ' + (from === to ? from : from + '–' + to)))) : null;
    passageBox.append(h('details.passage', { open: passageOpen, ontoggle: (e) => { if (e.currentTarget.isConnected) passageOpen = e.currentTarget.open; } },
      h('summary', icon('text', 16), h('span', task.passage.title || 'Исходный текст')),
      controls, text, compare,
    ));
    text.querySelector('[data-sentence="' + focusedSentence + '"]')?.classList.add('sentence-focus');
    text.scrollTop = scrollTop;
  }
  function renderBody() {
    bodyBox.className = 'task-body task-text' + (meta.punct ? ' is-punct' : '');
    renderLines(P, bodyBox, false);
    if (!P.lines.some((l) => !l.empty)) bodyBox.classList.add('is-empty');
  }

  // соответствия
  let matchSel = null;
  let compactMatch = 0;
  const compactScreen = () => window.matchMedia('(max-width: 720px)').matches;
  function selectMatch(i, focus = false) {
    compactMatch = i;
    matchSel = i;
    renderMatching();
    if (focus) matchBox.querySelector('.match-mobile button[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  function matchChoice(i, value, toggle = false) {
    const autoAdvance = compactScreen() && state.links[i] !== value;
    if (autoAdvance) {
      compactMatch = Math.min(i + 1, task.matching.left.length - 1);
      matchSel = compactMatch;
    } else matchSel = compactScreen() ? compactMatch : null;
    commit((s) => {
      if (toggle && s.links[i] === value) delete s.links[i];
      else s.links[i] = value;
    });
  }
  function markableMatch(side, i) {
    const content = h('div.match-annotated');
    const parsed = matchingText[side][i];
    if (parsed) renderLines(parsed, content, false);
    return content;
  }
  function renderMatching() {
    clear(matchBox);
    const m = task.matching;
    if (!m) return;
    const compact = compactScreen() && !readonly;
    if (compact && matchSel == null) matchSel = compactMatch;
    const rightNums = m.right.map((t, i) => rightNum(t, i));
    const correct = reveal ? [...correctAnswer.replace(/\D/g, '')] : null;
    const leftCol = h('div.match-col', h('div.match-head', m.leftTitle || ''), m.left.map((t, i) => {
      if (compact && i !== compactMatch) return null;
      const cur = state.links[i];
      const v = correct ? (cur === correct[i] ? 'ok' : cur ? 'bad' : 'miss') : '';
      return h('div', { class: 'match-item match-left' + (matchSel === i ? ' sel' : '') + (cur ? ' linked' : '') + (v ? ' v-' + v : ''), 'data-left': i },
        h('button.match-text', { type: 'button', disabled: readonly ? true : undefined, onclick: () => { if (!compact && matchSel === i) { matchSel = null; renderMatching(); } else selectMatch(i); } }, leftLetter(t, i) + ')'), markableMatch('left', i),
        h('div.match-pick', h('span.muted.small', leftLetter(t, i) + ' →'), rightNums.map((rn) => h('button', {
          type: 'button', class: 'chip chip-xs' + (cur === rn ? ' on' : ''), disabled: readonly ? true : undefined, 'aria-label': `${leftLetter(t, i)} — ${rn}`,
          onclick: () => matchChoice(i, rn, true),
        }, rn)), v && v !== 'ok' ? h('span.match-correct', 'верно: ' + correct[i]) : null),
      );
    }));
    const rightCol = h('div.match-col', h('div.match-head', m.rightTitle || ''), m.right.map((t, i) => h('div', {
      class: 'match-item match-right' + (Object.values(state.links).includes(rightNums[i]) ? ' linked' : '') + (matchSel != null ? ' targetable' : ''), 'data-right': rightNums[i],
    }, h('button.match-text', { type: 'button', disabled: readonly, 'aria-label': 'Соединить с пунктом ' + rightNums[i],
      onclick: () => { if (matchSel != null) matchChoice(matchSel, rightNums[i]); },
    }, rightNums[i] + ')'), markableMatch('right', i))));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('match-lines');
    const grid = h('div.match-grid', leftCol, h('div.match-gutter'), rightCol, svg);
    const buttons = compact ? h('div.match-mobile', { 'aria-label': 'Фрагменты' }, m.left.map((value, i) => h('button.chip', {
      type: 'button', 'aria-pressed': String(i === compactMatch),
      onclick: () => selectMatch(i, true), 'aria-label': 'Пункт ' + leftLetter(value, i),
    }, leftLetter(value, i), state.links[i] ? ' · ' + state.links[i] : ''))) : null;
    const hint = compact ? 'Выберите ответ, затем проверьте следующую пару.' : 'Сначала выберите пункт слева. Затем нажмите номер справа или клавишу с его цифрой.';
    matchBox.append(readonly ? null : h('div.match-hint.muted.small', hint), buttons, grid);
    requestAnimationFrame(() => drawLines(grid, svg));
  }
  function drawLines(grid, svg) {
    if (!grid.isConnected) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const gr = grid.getBoundingClientRect();
    svg.setAttribute('width', gr.width); svg.setAttribute('height', gr.height);
    const correct = reveal ? [...correctAnswer.replace(/\D/g, '')] : null;
    for (const [li, rn] of Object.entries(state.links)) {
      const L = grid.querySelector(`[data-left="${li}"]`); const R = grid.querySelector(`[data-right="${rn}"]`);
      if (!L || !R) continue;
      const a = L.getBoundingClientRect(), b = R.getBoundingClientRect();
      if (b.left < a.right - 4) continue; // колонки друг под другом (узкий экран) — линии не нужны
      const x1 = a.right - gr.left, y1 = a.top + Math.min(a.height / 2, 22) - gr.top, x2 = b.left - gr.left, y2 = b.top + b.height / 2 - gr.top;
      const d = `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
      const ns = 'http://www.w3.org/2000/svg';
      const vis = document.createElementNS(ns, 'path');
      vis.setAttribute('d', d);
      vis.setAttribute('class', 'mline' + (correct ? (correct[li] === rn ? ' ok' : ' bad') : ''));
      const hit = document.createElementNS(ns, 'path');
      hit.setAttribute('d', d); hit.setAttribute('class', 'mline-hit');
      if (!readonly) hit.addEventListener('click', () => commit((s) => { delete s.links[li]; }));
      const c1 = document.createElementNS(ns, 'circle'); c1.setAttribute('cx', x1); c1.setAttribute('cy', y1); c1.setAttribute('r', 4); c1.setAttribute('class', 'mdot');
      const c2 = document.createElementNS(ns, 'circle'); c2.setAttribute('cx', x2); c2.setAttribute('cy', y2); c2.setAttribute('r', 4); c2.setAttribute('class', 'mdot');
      svg.append(vis, hit, c1, c2);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('user-reduced-motion')) {
        try {
          const len = vis.getTotalLength();
          vis.style.strokeDasharray = String(len);
          vis.style.strokeDashoffset = String(len);
          requestAnimationFrame(() => requestAnimationFrame(() => {
            vis.style.transition = 'stroke-dashoffset 220ms cubic-bezier(.2,.9,.25,1)';
            vis.style.strokeDashoffset = '0';
          }));
        } catch { /* getTotalLength */ }
      }
    }
  }
  let compactWas = compactScreen();
  const onResize = () => {
    const grid = matchBox.querySelector('.match-grid');
    if (!grid) return;
    if (compactWas !== compactScreen()) {
      compactWas = compactScreen();
      renderMatching();
    } else drawLines(grid, grid.querySelector('svg'));
  };
  window.addEventListener('resize', onResize);

  function addEssayRef(value) {
    const excerpt = value.trim().slice(0, 1200);
    if (!excerpt || state.essayRefs.includes(excerpt)) return;
    if (state.essayRefs.length >= 2) {
      const note = essayBox.querySelector('.essay-plan-note');
      if (note) note.textContent = 'В плане уже два примера. Уберите один, чтобы добавить новый.';
      essayBox.querySelector('.essay-plan')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    commit((s) => s.essayRefs.push(excerpt));
  }
  const essayChecks = [
    ['position', 'Сформулировал позицию автора'],
    ['examples', 'Привёл и пояснил два примера из текста'],
    ['link', 'Назвал и объяснил смысловую связь'],
    ['opinion', 'Обосновал своё отношение к позиции автора'],
    ['read', 'Перечитал текст и проверил грамотность'],
  ];

  function renderEssay() {
    clear(essayBox);
    if (answerType !== 'essay') return;
    const counter = h('span.essay-count');
    const upd = (t) => { const n = essayMetrics(t).words; counter.textContent = `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'слово' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'слова' : 'слов'}`; counter.classList.toggle('warn', n < 150); };
    const ta = h('textarea.input.essay', {
      rows: 16, 'aria-label': 'Текст сочинения', placeholder: 'Пишите сочинение здесь. Объём — не менее 150 слов.', readOnly: readonly, spellcheck: true, lang: 'ru',
      oninput: (e) => { state.essay = e.target.value; state.answer = state.essay; upd(state.essay); o.onChange?.(state, state.answer); },
    });
    ta.value = state.essay || '';
    upd(ta.value);
    const plan = h('details.essay-plan', { open: !readonly || Boolean(state.essayRefs.length) },
      h('summary', 'План и самопроверка'),
      h('div.essay-plan-inner', h('p.muted.small.essay-plan-note', { role: 'status' },
        state.essayRefs.length ? `Примеры из текста · ${state.essayRefs.length} из 2` : 'Закрепите до двух примеров из исходного текста.'),
        ...state.essayRefs.map((example, i) => h('div.essay-reference',
          h('blockquote', example), !readonly ? h('button.icon-btn', { type: 'button', 'aria-label': 'Убрать пример ' + (i + 1),
            onclick: () => commit((s) => { s.essayRefs.splice(i, 1); }) }, icon('x', 15)) : null)),
        ...essayChecks.map(([id, label]) => h('label.check',
          h('input', { type: 'checkbox', checked: Boolean(state.essayChecklist[id]), disabled: readonly,
            onchange: (event) => { state.essayChecklist[id] = event.currentTarget.checked; o.onChange?.(state, state.essay); },
          }), label))));
    essayBox.append(plan, ta, h('div.essay-foot', counter, h('span.muted.small', 'Меньше 150 слов — сочинение оценивается 0 баллов по всем критериям')));
  }

  function renderAnswer() {
    clear(answerBox);
    if (answerType === 'essay' || o.annotationOnly) return;
    const autoNote = auto ? h('span.answer-auto-badge', { hidden: state.answerManual }, '✧ собирается из пометок') : null;
    const autoButton = auto && !readonly ? h('button.btn.btn-ghost.btn-sm', {
      type: 'button', hidden: !state.answerManual, onclick: () => commit((s) => { s.answerManual = false; }),
    }, 'Собрать из пометок') : null;
    const input = h('input.input.answer-input', {
      value: state.answer || '', placeholder: answerType === 'word' ? 'Слово или словосочетание' : auto === 'sentences' ? 'Номера предложений' : 'Цифры без пробелов и запятых', readOnly: readonly,
      inputmode: answerType === 'word' ? 'text' : 'numeric', autocomplete: 'off', 'aria-label': 'Ответ',
      oninput: (e) => {
        state.answer = answerType === 'word' ? e.target.value : e.target.value.replace(auto === 'sentences' ? /[^0-9, ]/g : /[^0-9]/g, '');
        if (answerType !== 'word') e.target.value = state.answer;
        state.answerManual = !!auto;
        if (autoNote) autoNote.hidden = true;
        if (autoButton) autoButton.hidden = false;
        o.onChange?.(state, state.answer);
      },
    });
    let verdict = null;
    if (reveal && o.result) verdict = o.result;
    answerBox.append(
      h('label.answer-label', { for: 'ans-' + task._id }, 'Ответ'),
      h('div.answer-row', Object.assign(input, { id: 'ans-' + task._id }),
        autoButton),
      autoNote,
      reveal && task.answer != null ? h('div', { class: 'answer-correct' + (verdict ? ' v-' + verdict : ''), 'data-answer-correct': '' },
        'Правильный ответ: ', h('b', task.answer.split('|')[0]),
        verdict ? h('span.muted.small', verdict === 'ok' ? ' · Ваш ответ верный' : verdict === 'part' ? ' · Часть ответа верна' : ' · Ответ неверный') : null) : null,
    );
  }

  rerender();

  return {
    el: root,
    getState: () => state,
    getAnswer: () => (answerType === 'essay' ? state.essay || '' : state.answer || ''),
    setReveal(t, result) { Object.assign(task, t); reveal = true; o.result = result; P = parseBody(task.body || '', parseOpts('')); indexWords(); rerender(); },
    parsed: () => ({ P, PP }),
    showLegend,
    destroy() { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerup', onPointerUp); window.removeEventListener('resize', onResize); hideTip(); },
  };
}
