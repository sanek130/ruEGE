import { h, icon, api, store, navigate, pageHead, empty, tag, VIS, md, isTeacher, toast, confirmDialog, fmtDate, select, copyText } from '../core.js';
import { reportDialog } from './solve.js';
import { cardStage } from '../engine/cardstage.js';

export async function index() {
  const { items } = await api('/theory');
  const official = items.filter((t) => t.official);
  const mine = items.filter((t) => !t.official && store.user && t.author?._id === store.user._id);
  const others = items.filter((t) => !t.official && !(store.user && t.author?._id === store.user._id));
  const list = h('div');
  let q = '';
  const card = (t) => h('a.theory-card', { href: '/theory/' + t.slug },
    h('div.row-between', h('span.n', t.n?.length ? 'Задание ' + t.n.join(', ') : 'Общее'),
      !t.official ? tag(VIS[t.visibility], t.visibility === 'private' ? 'warn' : '') : null),
    h('b', t.title), t.summary ? h('span.muted.small', t.summary) : null,
    !t.official && t.author ? h('span.muted.small', 'Автор: ' + t.author.name) : null);
  const draw = () => {
    const f = (arr) => arr.filter((t) => !q || (t.title + ' ' + (t.summary || '') + ' ' + (t.n || []).join(' ')).toLowerCase().includes(q));
    list.replaceChildren(
      h('h2.section-title', 'Теория ruEGE'),
      f(official).length ? h('div.grid.grid-auto', f(official).map(card)) : h('p.muted', 'Ничего не найдено.'),
      mine.length ? h('div.section', h('h2.section-title', 'Моя теория'), h('div.grid.grid-auto', f(mine).map(card))) : null,
      others.length ? h('div.section', h('h2.section-title', 'Теория от учителей'), h('div.grid.grid-auto', f(others).map(card))) : null,
    );
  };
  draw();
  return h('div.study-flow',
    pageHead('Теория', 'Короткие конспекты и примеры по всем 27 заданиям.',
      isTeacher() ? h('a.btn.btn-primary', { href: '/theory/new' }, icon('plus', 16), 'Своя статья') : null),
    h('div.row.mb',
      h('a.btn.btn-primary', { href: '/quick-notes' }, 'Повторить за 5 минут'),
      h('a.btn.btn-ghost', { href: '/theory-test' }, 'Проверь теорию'),
      h('a.btn.btn-ghost', { href: '/grades' }, 'Калькулятор оценок')),
    h('input.input.mb', { type: 'search', placeholder: 'Поиск: «спряжение», «Н и НН», «15»…', style: { maxWidth: '420px' }, oninput: (e) => { q = e.target.value.toLowerCase().trim(); draw(); } }),
    list,
  );
}

function slugifyHeading(s, used) {
  let base = s.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'razdel';
  let k = base, i = 2; while (used.has(k)) k = base + '-' + i++;
  used.add(k); return k;
}

export async function article({ params }) {
  const { theory: t, versions } = await api('/theory/' + encodeURIComponent(params.slug));
  const body = h('div.prose', { html: md(t.body) });
  const used = new Set();
  const heads = [...body.querySelectorAll('h2, h3')];
  heads.forEach((el) => { if (!el.id) el.id = slugifyHeading(el.textContent, used); el.style.scrollMarginTop = '90px'; });
  const toc = h('nav.toc', { 'aria-label': 'Содержание' }, heads.map((el) => h('a', { href: '#' + el.id, style: el.tagName === 'H3' ? { paddingLeft: '22px' } : null, onclick: (e) => { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth' }); history.replaceState({}, '', '#' + el.id); } }, el.textContent)));
  const fork = async () => {
    const r = await api('/theory', { method: 'POST', body: { forkFrom: t.slug } });
    toast('Создана ваша версия — она приватная, пока вы не откроете её', 'ok');
    navigate('/theory/' + r.theory.slug + '/edit');
  };
  setTimeout(() => {
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) { el.scrollIntoView({ block: 'start' }); el.closest('p, li, h2, h3')?.animate?.([{ background: 'var(--accent-soft)' }, { background: 'transparent' }], { duration: 1800 }); }
    }
  }, 60);
  const nums = t.n || [];
  const railBtn = (ic, label, fn) => h('button.tool-btn.rail-btn', { type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(ic, 15));
  const stage = cardStage({
    num: nums.length ? 'Задание ' + nums.join(', ') : 'КОНСПЕКТ',
    sub: t.title,
    indicators: [
      t.official ? h('span.term-ind.ok', 'ruEGE') : h('span.term-ind', 'Автор: ' + (t.author?.name || 'учитель')),
      !t.official ? h('span.term-ind', VIS[t.visibility] || t.visibility) : null,
      t.forkedFrom ? h('span.term-ind', 'копия теории') : null,
    ],
    actions: [
      t.canEdit ? h('a.btn.btn-ghost.btn-sm', { href: `/theory/${t.slug}/edit`, title: 'Редактировать' }, icon('edit', 14), 'Редактировать') : null,
      isTeacher() ? h('button.btn.btn-ghost.btn-sm', { type: 'button', title: 'Своя версия', onclick: fork }, icon('copy', 14), 'Своя версия') : null,
      h('button.btn.btn-ghost.btn-sm', { type: 'button', title: 'Ошибка в теории', onclick: () => reportDialog({ theory: t.slug }) }, icon('flag', 14), 'Ошибка'),
    ],
    body: [
      h('article.article',
        h('div.tags', t.official ? tag('ruEGE', 'ok') : tag('Автор: ' + (t.author?.name || 'учитель')),
          t.official && /^zadanie-\d+$/.test(t.slug) ? h('a.tag', { href: 'https://rustutors.ru', target: '_blank', rel: 'noopener', title: 'Развёрнутая теория и разбор заданий' }, 'Развёрнутая теория — РУСТЬЮТОРС') : null,
          !t.official ? tag(VIS[t.visibility]) : null,
          t.forkedFrom ? h('a.tag', { href: '/theory/' + t.forkedFrom }, 'на основе общей теории') : null),
        h('h1.page-title.mt', t.title),
        t.summary ? h('p.page-sub', t.summary) : null,
        body,
        h('p.muted.small.mt-lg', 'Обновлено ' + fmtDate(t.updatedAt))),
    ],
    aside: h('aside.ege-aside', null,
      toc.children.length ? toc : null,
      nums.length ? h('div', h('p.pop-sub', 'Практика'),
        nums.map((n) => h('div', { class: 'mb' },
          h('div.muted.small.mb', 'Задание ' + n),
          h('div.row',
            h('a.btn.btn-primary.btn-sm', { href: '/drill/' + n }, 'Правила'),
            h('a.btn.btn-ghost.btn-sm', { href: '/practice/' + n }, 'Практика'),
            h('a.btn.btn-ghost.btn-sm', { href: '/train/' + n }, 'Банк'))))) : null,
      versions.length ? h('div', h('p.pop-sub', 'Версии учителей'),
        h('div.list', versions.map((v) => h('a.list-item', { href: '/theory/' + v.slug }, v.title, h('span.muted.small', v.author?.name || ''))))) : null),
    rail: [
      railBtn('arrowU', 'Наверх', () => stage.querySelector('.ege-exercise-body')?.scrollTo({ top: 0, behavior: 'smooth' })),
      railBtn('link', 'Скопировать ссылку', () => copyText(location.href)),
      railBtn('flag', 'Ошибка в теории', () => reportDialog({ theory: t.slug })),
    ],
    foot: nums.flatMap((n) => [
      h('a.btn.btn-primary.btn-sm', { href: '/drill/' + n }, 'Задание ' + n + ': правила'),
      h('a.btn.btn-ghost.btn-sm', { href: '/practice/' + n }, 'Практика'),
      h('a.btn.btn-ghost.btn-sm', { href: '/train/' + n }, 'Банк'),
    ]),
    bot: 'Конспект' + (nums.length ? ' · задание ' + nums.join(', ') : '') + ' · обновлено ' + fmtDate(t.updatedAt),
  });
  return h('div',
    h('a.link-btn.mb', { href: '/theory' }, icon('chevronL', 15), 'Вся теория'),
    stage);
}

export async function edit({ params }) {
  if (!isTeacher()) throw Object.assign(new Error('Создавать теорию могут учителя'), { status: store.user ? 403 : 401 });
  let t = { title: '', summary: '', body: '## Правило\n\nТекст правила…\n\n## Примеры\n\n- пример 1\n', n: [], visibility: 'private' };
  if (params.slug) t = (await api('/theory/' + encodeURIComponent(params.slug))).theory;
  const title = h('input.input', { value: t.title, placeholder: 'Например: Н и НН в прилагательных — мои схемы' });
  const summary = h('input.input', { value: t.summary || '', placeholder: 'Короткое описание' });
  const nums = h('input.input', { value: (t.n || []).join(', '), placeholder: '15, 16' });
  const vis = select(Object.entries(VIS), t.visibility || 'private');
  const body = h('textarea.input.code-input', { rows: 24 });
  body.value = t.body || '';
  const preview = h('div.prose');
  const upd = () => { preview.innerHTML = md(body.value); };
  body.addEventListener('input', upd); upd();
  const ins = (before, after = '') => { const s = body.selectionStart, e = body.selectionEnd; body.setRangeText(before + body.value.slice(s, e) + after, s, e, 'end'); body.focus(); upd(); };
  const saveIt = async () => {
    const payload = { title: title.value, summary: summary.value, body: body.value, n: nums.value.split(/[^0-9]+/).filter(Boolean).map(Number), visibility: vis.value };
    const r = params.slug ? await api('/theory/' + params.slug, { method: 'PUT', body: payload }) : await api('/theory', { method: 'POST', body: payload });
    toast('Сохранено', 'ok'); navigate('/theory/' + r.theory.slug);
  };
  const del = async () => {
    if (!(await confirmDialog('Удалить статью безвозвратно?', { ok: 'Удалить', danger: true }))) return;
    await api('/theory/' + params.slug, { method: 'DELETE' }); toast('Удалено'); navigate('/theory');
  };
  return h('div',
    pageHead(params.slug ? 'Редактирование теории' : 'Новая статья', 'Markdown: ## заголовок, **жирный**, списки, таблицы. Якорь для ссылок из правил: <a id="ключ"></a>.',
      h('div.row', params.slug && !t.official ? h('button.btn.btn-danger', { type: 'button', onclick: del }, 'Удалить') : null, h('button.btn.btn-primary', { type: 'button', onclick: saveIt }, 'Сохранить'))),
    h('div.editor',
      h('div.card.stack',
        h('label.field', h('span.label', 'Заголовок'), title),
        h('label.field', h('span.label', 'Описание'), summary),
        h('div.grid.grid-2', h('label.field', h('span.label', 'Номера заданий'), nums), h('label.field', h('span.label', 'Доступ'), vis)),
        h('div.dsl-bar', [['## ', '', 'Заголовок'], ['**', '**', 'Жирный'], ['- ', '', 'Список'], ['> ', '', 'Цитата'], ['| Слово | Правило |\n|---|---|\n| ', ' |  |', 'Таблица']].map(([a, b, l]) => h('button.chip.chip-xs', { type: 'button', onclick: () => ins(a, b) }, l))),
        h('label.field', h('span.label', 'Текст'), body)),
      h('div.card.editor-preview', h('div.pop-sub', 'Предпросмотр'), h('h1.page-title', title.value || 'Заголовок'), preview),
    ),
  );
}
