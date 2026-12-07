// Разметка заданий ruEGE.
// Работает и на сервере (Node), и в браузере (ES-модуль).
//
// Учитель пишет задание почти как в КИМ, движок сам находит интерактивные места:
//   ..            — пропуск буквы:            се..шь, (он) верт..т
//   увере(1)а     — нумерованный пропуск внутри слова (в задании 15 — выбор Н/НН)
//   походка (1)   — нумерованное место для знака препинания (задания 17–20)
//   (НЕ)ВЫСОКИЙ   — выбор слитно / раздельно / через дефис (задания 13–14)
//   1) ...        — строка-вариант ответа (её можно отметить галочкой)
//   (5)Текст      — номер предложения в тексте
//
// Явная разметка с правильным ответом и правилом (для автообъяснений):
//   се{е|и:е @glag-spryazh !сеять — I спр.}шь
//   увере{н|нн:нн #1 @nn-krat}а
//   походка{,#1:,}  или  {,#2:_}  — знак нужен / не нужен
//   _ — «пустая» буква (ничего не пишется)

export const JOIN = { 'слитно': '', 'раздельно': ' ', 'дефис': '-' };
export const PUNCT_CYCLE = ['', ',', '—', ':', ';'];
const LETTER = /[A-Za-zА-Яа-яЁё\u0301]/;
const isLetter = (c) => !!c && LETTER.test(c);

export function parseInner(inner) {
  let note = '';
  const bang = inner.indexOf('!');
  if (bang >= 0) { note = inner.slice(bang + 1).trim(); inner = inner.slice(0, bang); }
  const parts = inner.trim().split(/\s+/).filter(Boolean);
  let label = null, rule = null, head = '';
  for (const p of parts) {
    if (p.startsWith('#')) label = p.slice(1);
    else if (p.startsWith('@')) rule = p.slice(1);
    else head += (head ? ' ' : '') + p;
  }
  let correct = null;
  let optStr = head;
  const colon = head.lastIndexOf(':');
  if (colon >= 0) { optStr = head.slice(0, colon); correct = head.slice(colon + 1); }
  const options = optStr ? optStr.split('|').map((s) => s.trim()) : [];
  const isSlot = (options.length === 0 && label) || (options.length > 0 && options.every((o) => [',', '—', ':', ';', '_', '-'].includes(o)) && options.some((o) => o !== '_'));
  if (correct === '_') correct = '';
  return { options, correct, label, rule, note, isSlot };
}

export function serializeInner(g, { reveal = true } = {}) {
  let s = (g.options || []).join('|');
  if (reveal && g.correct != null) s += ':' + (g.correct === '' ? '_' : g.correct);
  if (g.label) s += ' #' + g.label;
  if (reveal && g.rule) s += ' @' + g.rule;
  if (reveal && g.note) s += ' !' + g.note;
  return '{' + s.trim() + '}';
}

// Убирает правильные ответы и пояснения из тела задания (для режима экзамена)
export function stripBody(body = '') {
  return String(body).replace(/\{([^{}]*)\}/g, (m, inner) => serializeInner(parseInner(inner), { reveal: false }));
}

export function previewBody(body = '') {
  return String(body).replace(/\{([^{}]*)\}/g, (_, inner) => {
    const { label, isSlot } = parseInner(inner);
    if (label) return '(' + label + ')';
    return isSlot ? '…' : '..';
  });
}

export function answerNumbers(answer = '') {
  return String(answer).split(/[^0-9]+/).filter(Boolean);
}

/**
 * @param {string} body
 * @param {{n?:number, letters?:string[], join?:string[], answer?:string, auto?:string, prefix?:string}} opts
 */
export function parseBody(body = '', opts = {}) {
  const P = opts.prefix || '';
  const gaps = {}; const slots = {};
  const lines = [];
  let w = 0, s = 0, g = 0, k = 0;
  const normL = (arr) => arr.map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  const defLetters = opts.letters && opts.letters.length ? normL(opts.letters) : ['а', 'о', 'е', 'и', 'я', 'у', 'ю'];
  const nnLetters = ['н', 'нн'];
  const joinOpts = opts.join && opts.join.length ? opts.join : ['слитно', 'раздельно', 'дефис'];

  String(body).replace(/\r/g, '').split('\n').forEach((raw, li) => {
    const line = { id: `${P}L${li}`, row: null, heading: false, items: [] };
    let text = raw;
    const rm = text.match(/^\s*(\d{1,2})\)\s*/);
    if (rm) { line.row = Number(rm[1]); text = text.slice(rm[0].length); }
    const hm = !rm && text.match(/^#{1,3}\s+/);
    if (hm) { line.heading = true; text = text.slice(hm[0].length); }
    if (!text.trim() && line.row == null) { line.empty = true; lines.push(line); return; }

    let word = null;
    const flush = () => { if (word) { line.items.push(word); word = null; } };
    const ensureWord = () => { if (!word) word = { t: 'w', id: `${P}w${w++}`, segs: [] }; return word; };
    const addText = (ch) => {
      const wd = ensureWord();
      const last = wd.segs[wd.segs.length - 1];
      if (last && last.t === 'x') last.v += ch; else wd.segs.push({ t: 'x', v: ch });
    };
    const addGap = (gap) => {
      const id = `${P}g${g++}`;
      gaps[id] = { id, ...gap };
      ensureWord().segs.push({ t: 'g', id });
    };
    const addSlot = (slot) => {
      flush();
      const id = `${P}k${k++}`;
      slots[id] = { id, ...slot };
      line.items.push({ t: 'slot', id });
    };
    const addSpace = () => {
      flush();
      const last = line.items[line.items.length - 1];
      if (last && last.t === 's') return;
      line.items.push({ t: 's', id: `${P}s${s++}` });
    };

    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      const next = text[i + 1];
      if (c === '{') {
        const end = text.indexOf('}', i);
        if (end > i) {
          const inner = parseInner(text.slice(i + 1, end));
          if (inner.isSlot) {
            addSlot({ label: inner.label, correct: inner.correct, rule: inner.rule, note: inner.note });
          } else {
            const optsNorm = inner.options.map((o) => String(o).trim().toLowerCase());
            const isJoin = optsNorm.length && optsNorm.every((o) => o in JOIN);
            const isNn = optsNorm.some((o) => o === 'нн') && optsNorm.every((o) => o === 'н' || o === 'нн');
            addGap({ kind: isJoin ? 'join' : isNn ? 'nn' : 'letter', label: inner.label, options: optsNorm.length ? optsNorm : defLetters, correct: inner.correct, rule: inner.rule, note: inner.note });
          }
          i = end;
          continue;
        }
      }
      if (c === '(') {
        const num = text.slice(i).match(/^\((\d{1,2})\)/);
        if (num) {
          const after = text[i + num[0].length];
          const prevIsWord = !!word;
          const nextLetter = isLetter(after) || after === '.' || after === '{';
          if (opts.prefix === 'P' || opts.auto === 'sentences') {
            flush(); line.items.push({ t: 'num', v: num[1] });
          } else if (prevIsWord && nextLetter) {
            const nn = opts.n === 15 || opts.auto === 'nn';
            addGap({ kind: nn ? 'nn' : 'letter', label: num[1], options: nn ? nnLetters : defLetters, correct: null, auto: true });
          } else if (!prevIsWord && /[А-ЯЁA-Z«"—–-]/.test(after || '') && opts.auto !== 'commas') {
            // номер предложения: (5)Утро было тихим.
            flush(); line.items.push({ t: 'num', v: num[1] });
          } else {
            addSlot({ label: num[1], correct: null, auto: true });
          }
          i += num[0].length - 1;
          continue;
        }
        const caps = text.slice(i).match(/^\(([А-ЯЁ]{1,6})\)(?=[А-ЯЁа-яё.])/);
        if (caps) {
          flush();
          ensureWord().segs.push({ t: 'x', v: caps[1] });
          addGap({ kind: 'join', label: null, options: joinOpts, correct: null, auto: true });
          i += caps[0].length - 1;
          continue;
        }
      }
      if (c === '.' && next === '.') {
        let j = i; while (text[j] === '.') j++;
        const after = text[j];
        if (word || isLetter(after)) {
          addGap({ kind: 'letter', label: null, options: defLetters, correct: null, free: true });
          i = j - 1;
          continue;
        }
      }
      if (c === '…' && (word || isLetter(next))) {
        addGap({ kind: 'letter', label: null, options: defLetters, correct: null, free: true });
        continue;
      }
      if (isLetter(c) || (/[0-9]/.test(c) && word)) { addText(c); continue; }
      if (c === '-' && word && isLetter(next)) { addText(c); continue; }
      if (/\s/.test(c)) { addSpace(); continue; }
      flush();
      line.items.push({ t: 'p', v: c });
    }
    flush();
    lines.push(line);
  });

  // Правильные значения для «автоматических» пропусков берутся из ответа задания
  if (opts.answer != null) {
    const nums = answerNumbers(opts.answer);
    const digitSet = new Set(String(opts.answer).replace(/\D/g, '').split(''));
    const has = (label) => nums.includes(label) || (label.length === 1 && digitSet.has(label));
    for (const gp of Object.values(gaps)) {
      if (gp.correct == null && gp.kind === 'nn' && gp.label) gp.correct = has(gp.label) === (opts.nnValue !== 'н') ? 'нн' : 'н';
    }
    for (const sl of Object.values(slots)) {
      if (sl.correct == null && sl.label && opts.auto === 'commas') sl.correct = has(sl.label) ? ',' : '';
    }
  }
  return { lines, gaps, slots };
}

// Текст слова с учётом выбранных букв (для подсказок и объяснений)
export function wordText(word, gaps, values = {}, { showCorrect = false } = {}) {
  return word.segs.map((sg) => {
    if (sg.t === 'x') return sg.v;
    const gp = gaps[sg.id];
    const v = showCorrect ? gp.correct : values[sg.id];
    if (v == null) return gp.label ? `(${gp.label})` : '..';
    if (gp.kind === 'join') return JOIN[v] ?? v;
    return v === '_' ? '' : v;
  }).join('');
}
