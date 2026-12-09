export const skillGroups = [
  ['Орфография', [9, 10, 11, 12, 13, 14, 15]],
  ['Орфоэпия', [4]],
  ['Лексика', [2, 5, 6, 25]],
  ['Морфология', [7]],
  ['Синтаксис', [8, 26]],
  ['Пунктуация', [16, 17, 18, 19, 20, 21]],
  ['Текст', [1, 3, 22, 23, 24]],
  ['Сочинение', [27]],
];

export function skillStatus(row) {
  if (!row?.solved) return 'new';
  if (row.solved < 3) return 'learning';
  const acc = row.accuracy ?? row.percent;
  if (acc < 40) return 'gap';
  if (acc < 80 || row.mistakes?.open) return 'review';
  return row.solved < 5 ? 'learning' : 'confident';
}

export function diagnosticSummary(items) {
  const valid = items.filter((item) => item.checked && !item.pending && item.max > 0);
  const score = valid.reduce((sum, item) => sum + (item.score || 0), 0);
  const max = valid.reduce((sum, item) => sum + item.max, 0);
  const percent = max ? Math.round(100 * score / max) : null;
  const level = percent == null ? null : percent < 40 ? 'Начальный' : percent < 65 ? 'Средний'
    : percent < 85 ? 'Уверенный' : 'Продвинутый';
  const byGroup = skillGroups.flatMap(([label, ns]) => {
    const group = valid.filter((item) => ns.includes(item.n));
    const max = group.reduce((sum, item) => sum + item.max, 0);
    const score = group.reduce((sum, item) => sum + (item.score || 0), 0);
    return max ? [{ label, score, max, percent: Math.round(100 * score / max),
      priority: group.find((item) => (item.score || 0) < item.max)?.n }] : [];
  }).sort((a, b) => a.percent - b.percent);
  return { percent, level, byGroup };
}

export function scoreRange(results) {
  const scores = results.filter((score) => Number.isFinite(score) && score >= 0 && score <= 100).slice(0, 5);
  if (scores.length < 2) return null;
  return { low: Math.max(0, Math.min(...scores) - 5), high: Math.min(100, Math.max(...scores) + 5), scores };
}

export function planTopics(rows, diagnosis, limit = 3) {
  const open = rows.filter((row) => row.mistakes?.open)
    .sort((a, b) => b.mistakes.open - a.mistakes.open || a.percent - b.percent)
    .map((row) => ({ n: row.n, reason: 'Есть открытые ошибки' }));
  const gaps = (diagnosis?.byGroup || []).filter((row) => row.priority)
    .map((row) => ({ n: row.priority, reason: `Диагностика: ${row.label.toLowerCase()} · ${row.percent}%` }));
  const low = rows.filter((row) => row.solved && (row.accuracy ?? row.percent) < 80)
    .sort((a, b) => (a.accuracy ?? a.percent) - (b.accuracy ?? b.percent))
    .map((row) => ({ n: row.n, reason: `Текущая точность: ${row.accuracy ?? row.percent}%` }));
  const unique = new Map();
  for (const row of [...open, ...low, ...gaps]) if (!unique.has(row.n)) unique.set(row.n, row);
  return [...unique.values()].slice(0, limit);
}

const intervals = [1, 3, 7, 14, 30];
export function repetitionSchedule(stage, correct, at) {
  const next = correct ? Math.min(intervals.length, Math.max(0, stage || 0) + 1) : 0;
  return { stage: next, resolved: next === intervals.length,
    nextReviewAt: next === intervals.length ? null : new Date(new Date(at).getTime() + intervals[next] * 86400e3) };
}
