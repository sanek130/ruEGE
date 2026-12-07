// Автоматическое объяснение: собирается из разметки задания (правильные буквы, знаки,
// прикреплённые правила и пояснения) + текст объяснения от автора + ссылки на теорию.
import { wordText, JOIN } from '/shared/dsl.js';
import { h, icon, md } from '../core.js';
import { ruleInfo, showRule } from './task.js';

const joinName = (v) => Object.keys(JOIN).find((k) => JOIN[k] === v) || v;

export function buildExplanation(task, view, { onReport } = {}) {
  const { P } = view.parsed();
  const state = view.getState();
  const rows = [];
  const usedRules = new Set();

  for (const ln of P.lines) {
    for (const it of ln.items) {
      if (it.t !== 'w') continue;
      const gaps = it.segs.filter((s) => s.t === 'g').map((s) => P.gaps[s.id]).filter((g) => g && g.correct != null);
      if (!gaps.length) continue;
      for (const g of gaps) {
        const mine = state.gaps[g.id];
        const ok = mine != null && (mine === g.correct || (g.correct === '' && mine === '_'));
        if (g.rule) usedRules.add(g.rule);
        rows.push(h('li', { class: 'ex-item ' + (mine == null ? 'ex-miss' : ok ? 'ex-ok' : 'ex-bad') },
          h('div.ex-word',
            h('span.ex-mark', mine == null ? '–' : ok ? icon('check', 14) : icon('x', 14)),
            h('b', wordText(it, P.gaps, {}, { showCorrect: true })),
            g.kind === 'join' ? h('span.muted', ' — ' + joinName(g.correct)) : null,
            g.label ? h('span.muted.small', ` (${g.label})`) : null,
            mine != null && !ok ? h('span.ex-your', 'ваш ответ: ' + (g.kind === 'join' ? joinName(mine) : mine === '_' ? 'ничего' : mine)) : null,
          ),
          g.note ? h('div.ex-note', g.note) : null,
          g.rule && ruleInfo(g.rule) ? h('button.link-btn.small', { type: 'button', onclick: () => showRule(g.rule) }, icon('book', 13), ruleInfo(g.rule).title) : null,
        ));
      }
    }
  }
  for (const sl of Object.values(P.slots)) {
    if (sl.correct == null || !sl.label) continue;
    const mine = state.slots[sl.id] || '';
    if (!sl.note && mine === sl.correct) continue;
    if (sl.rule) usedRules.add(sl.rule);
    rows.push(h('li', { class: 'ex-item ' + (mine === sl.correct ? 'ex-ok' : 'ex-bad') },
      h('div.ex-word', h('span.ex-mark', mine === sl.correct ? icon('check', 14) : icon('x', 14)), h('b', `(${sl.label}) `), sl.correct === ',' ? 'запятая нужна' : sl.correct ? `нужен знак «${sl.correct}»` : 'знак не нужен'),
      sl.note ? h('div.ex-note', sl.note) : null,
    ));
  }
  const punctuation = [17, 18, 19, 20].includes(task.n) && Object.values(P.slots).some((slot) => slot.correct != null)
    ? h('div.ex-block', h('h4.ex-title', 'Предложение со знаками препинания'), P.lines.filter((line) => line.items.length).map((line) => h('p.ex-punct',
      line.items.map((item) => {
        if (item.t === 'w') return wordText(item, P.gaps, {}, { showCorrect: true });
        if (item.t === 's') return ' ';
        if (item.t === 'p') return item.v;
        if (item.t === 'num') return '(' + item.v + ') ';
        const slot = P.slots[item.id];
        if (!slot?.correct) return null;
        return h('mark', { title: 'Позиция ' + (slot.label || '') }, slot.correct);
      })))) : null;
  const ruleKeys = [...new Set([...usedRules, ...(task.rules || [])])].filter((k) => ruleInfo(k));
  return h('div.explain',
    punctuation,
    rows.length ? h('div.ex-block', h('h4.ex-title', 'Разбор по пропускам'), h('ul.ex-list', rows)) : null,
    task.explanation ? h('div.ex-block', h('h4.ex-title', 'Объяснение'), h('div.prose', { html: md(task.explanation) })) : null,
    ruleKeys.length ? h('div.ex-block', h('h4.ex-title', 'Правила'), h('div.ex-rules', ruleKeys.map((k) => {
      const r = ruleInfo(k);
      return h('details.ex-rule', h('summary', r.title), h('div.prose', { html: md(r.text) }), h('a.link-btn.small', { href: `/theory/${r.theory}#${r.anchor}` }, icon('book', 13), 'Теория к заданию ' + r.n));
    }))) : null,
    !rows.length && !task.explanation && !ruleKeys.length ? h('p.muted', 'Объяснения к этому заданию пока нет.') : null,
    onReport ? h('button.link-btn.small.mt', { type: 'button', onclick: onReport }, icon('flag', 13), 'Нашли ошибку в задании или объяснении? Сообщите') : null,
  );
}
