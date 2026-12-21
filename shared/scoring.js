// Проверка ответов. Используется сервером (и может использоваться клиентом).

const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[\s«»"'.]/g, '').trim();

function numberTokens(s) {
  return String(s ?? '').split(/[^0-9]+/).filter(Boolean);
}

function permutations(arr) {
  if (arr.length <= 1) return [arr];
  if (arr.length > 6) return [arr];
  const out = [];
  arr.forEach((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).forEach((p) => out.push([x, ...p])));
  return out;
}

/**
 * @param {{answer:string, answerType:string, max:number, n:number, auto?:string}} task
 * @param {string} given
 * @returns {{correct:boolean, score:number, max:number, partial?:boolean}}
 */
export function scoreAnswer(task, given) {
  const max = task.max ?? 1;
  const type = task.answerType || 'digits';
  const g = String(given ?? '').trim();
  if (!g) return { correct: false, score: 0, max, empty: true };
  const alts = String(task.answer ?? '').split('|').map((a) => a.trim()).filter(Boolean);

  if (type === 'essay') return { correct: false, score: 0, max, manual: true };

  if (type === 'integer' || type === 'decimal') {
    // Числовой ответ ЕГЭ: запятая или точка, пробелы-разделители, знак минус
    // (кириллическая «−» нормализуется в ASCII). Сравнение как чисел.
    const toNum = (s) => {
      const t = String(s ?? '').trim().replace(/[\u00A0\u2009\u202F\s]/g, '')
        .replace(/\u2212/g, '-').replace(/,/g, '.');
      return t === '' || !/^-?\d+(?:\.\d+)?$/.test(t) ? null : parseFloat(t);
    };
    const user = toNum(g);
    if (user == null) return { correct: false, score: 0, max };
    for (const a of alts) {
      const c = toNum(a);
      if (c != null && Math.abs(c - user) < 1e-9) return { correct: true, score: max, max };
    }
    return { correct: false, score: 0, max };
  }

  if (type === 'word') {
    const ok = alts.some((a) => norm(a) === norm(g));
    return { correct: ok, score: ok ? max : 0, max };
  }

  if (type === 'sequence') {
    const user = g.replace(/\D/g, '');
    let best = Infinity;
    for (const a of alts) {
      const c = a.replace(/\D/g, '');
      let err = Math.abs(c.length - user.length);
      for (let i = 0; i < Math.min(c.length, user.length); i++) if (c[i] !== user[i]) err++;
      best = Math.min(best, err);
    }
    let score = 0;
    if (best === 0) score = max;
    else if (best === 1 && max >= 2) score = max - 1;
    return { correct: best === 0, score, max, partial: score > 0 && score < max };
  }

  // digits: порядок не важен. Поддерживаются и многозначные номера предложений.
  const multi = task.auto === 'sentences' && task.n !== 21;
  for (const a of alts) {
    if (multi) {
      const correct = [...new Set(numberTokens(a))].sort();
      const userTokens = numberTokens(g);
      if (userTokens.length > 1 || /[^0-9]/.test(g)) {
        const u = [...new Set(userTokens)].sort();
        if (u.length === correct.length && u.every((x, i) => x === correct[i])) return { correct: true, score: max, max };
      } else {
        // ответ записан слитно: «1314» — сравниваем со склейками правильных номеров
        if (permutations(correct).some((p) => p.join('') === userTokens[0])) return { correct: true, score: max, max };
      }
    } else {
      const c = [...new Set(a.replace(/\D/g, '').split(''))].sort().join('');
      const u = [...new Set(g.replace(/\D/g, '').split(''))].sort().join('');
      if (c && c === u) return { correct: true, score: max, max };
    }
  }
  return { correct: false, score: 0, max };
}
