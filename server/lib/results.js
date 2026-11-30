import { Attempt } from '../models/index.js';

// Таблица результатов: строки — ученики, столбцы — задания
export async function buildResults({ filter, variant, students = null, viewer, anonymize = false, mode = 'full' }) {
  const attempts = await Attempt.find({ ...filter, user: { $ne: null } }).populate('user', 'name email').sort({ updatedAt: -1 });
  const columns = (variant?.tasks || []).map((t, i) => ({ i, n: t.n ?? null, id: String(t._id || t) }));
  const byUser = new Map();
  const tries = new Map();
  for (const a of attempts) {
    if (!a.user) continue;
    const uid = String(a.user._id);
    tries.set(uid, (tries.get(uid) || 0) + 1);
    const cur = byUser.get(uid);
    // берём лучшую завершённую попытку, иначе последнюю активную
    const better = !cur || (a.status === 'finished' && (cur.status !== 'finished' || a.primary > cur.primary));
    if (better) byUser.set(uid, a);
  }
  const rows = [];
  const list = students || [...byUser.values()].map((a) => a.user);
  let k = 0;
  for (const u of list) {
    k++;
    const uid = String(u._id);
    const a = byUser.get(uid);
    const self = viewer && String(viewer._id) === uid;
    const name = anonymize && !self ? `Ученик ${k}` : (u.name || u.email?.split('@')[0] || 'Ученик');
    const row = { user: anonymize && !self ? null : uid, name, self, status: a ? a.status : 'none', tries: tries.get(uid) || 0 };
    if (a) {
      row.attempt = String(a._id);
      row.primary = a.primary; row.secondary = a.secondary; row.maxPrimary = a.maxPrimary; row.fullExam = a.fullExam;
      row.startedAt = a.startedAt; row.finishedAt = a.finishedAt;
      row.duration = a.finishedAt ? Math.round((a.finishedAt - a.startedAt) / 60000) : null;
      row.hints = a.items.reduce((s, it) => s + (it.hints?.length || 0), 0);
      row.rules = a.items.reduce((s, it) => s + (it.rules?.length || 0), 0);
      if (mode === 'full') {
        row.cells = a.items.map((it) => ({
          n: it.n, score: a.status === 'finished' || it.checked ? it.score : null, max: it.max,
          pending: !!it.pending,
          answered: !!it.answer, hints: it.hints?.length || 0, rules: it.rules?.length || 0,
        }));
      }
    }
    rows.push(row);
  }
  rows.sort((x, y) => (y.primary ?? -1) - (x.primary ?? -1));
  // средние по заданиям
  const avg = columns.map((c, i) => {
    const vals = rows.filter((r) => r.cells?.[i] && r.cells[i].score != null).map((r) => r.cells[i].score / (r.cells[i].max || 1));
    return vals.length ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) : null;
  });
  return { columns, rows, avg };
}
