// public/js/solve-bands.js — ПОЛНЫЙ файл, перезаписать целиком (обрезанную версию удалить).
// Подключить ОДИН раз: import '../solve-bands.js' в solve.js (или './solve-bands.js' в app.js),
// либо <script type="module" src="/js/solve-bands.js"> в index.html. Export не нужен — side-effect.
// Повторная загрузка безопасна: guard ниже не даст запустить второй observer.
if (!window.__ruegeBands) {
  window.__ruegeBands = true;

  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  let raf = 0;

  function enforce() {
    raf = 0;
    const stage = q('.solve-stage');
    if (!stage) return;
    const rail = q('.term-rail-r', stage);
    const band = q('.answer-band', stage);
    const body = q('.ege-exercise-body', stage);

    // полоса 3: свежий тулбар из body → рейл; старый тулбар удалить (без дублей)
    const tools = body && q('.task-tools', body);
    if (tools && rail) {
      const host = q('.term-rail-in', rail) || rail;
      qa('.task-tools', host).forEach((n) => n.remove());
      host.prepend(tools);
    }

    // полоса 4: свежая подсказка → прямой потомок stage после рейла; устаревшие удалить
    const hint = body && q('.workspace-task-hint', body);
    if (hint && rail) {
      qa('.workspace-task-hint', stage).forEach((n) => { if (n !== hint) n.remove(); });
      if (hint.parentElement !== stage) rail.after(hint);
    }

    // полоса 5: свежий answer-box → answer-band; старый удалить
    const ans = body && q('.answer-box', body);
    if (ans && band) {
      qa('.answer-box', band).forEach((n) => n.remove());
      band.append(ans);
    }

    // кнопки из term-foot-zone → полоса 5; предыдущие перенесённые удалить (без накопления)
    // fix: чистим band только когда в foot-zone есть новые дети — иначе повторный enforce
    // на пустом foot-zone удалял бы уже перенесённые кнопки
    const fz = q('.term-foot-zone', stage);
    if (fz && band && fz.children.length) {
      qa('[data-band-foot]', band).forEach((n) => n.remove());
      for (const n of [...fz.childNodes]) {
        if (n.nodeType !== 1) { n.remove(); continue; }
        if (/панел|раскладк/i.test((n.title || '') + (n.textContent || ''))) n.style.display = 'none';
        n.setAttribute('data-band-foot', '1');
        band.append(n);
      }
    }

    // «? Разметка» справа в полосе 3 — один раз на рейл
    if (rail && !q('.tools-help', rail)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-ghost btn-sm tools-help';
      b.textContent = '? Разметка';
      b.addEventListener('click', () => q('.solve-help', stage)?.click());
      rail.append(b);
    }
  }

  new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(enforce); })
    .observe(document.documentElement, { childList: true, subtree: true });
  enforce();
}
