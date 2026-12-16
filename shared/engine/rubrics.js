// Универсальная студия рубрик для развёрнутых ответов.
// Критерий: { id, label, max, zeroIf?: [ids], requires?: [ids], manual?: boolean }
// scoreRubric считает баллы и применяет обнуление по зависимостям.

export function normalizeCriteria(criteria = []) {
  return criteria.map((c, i) => ({
    id: String(c.id || `k${i + 1}`),
    label: String(c.label || `Критерий ${i + 1}`),
    max: Math.max(0, Number(c.max) || 0),
    zeroIf: Array.isArray(c.zeroIf) ? c.zeroIf.map(String) : [],
    requires: Array.isArray(c.requires) ? c.requires.map(String) : [],
    manual: !!c.manual,
  }));
}

export function validateRubric(criteria = []) {
  const list = normalizeCriteria(criteria);
  const ids = new Set(list.map((c) => c.id));
  const errors = [];
  for (const c of list) {
    for (const dep of [...c.zeroIf, ...c.requires]) {
      if (!ids.has(dep)) errors.push(`Критерий ${c.id} ссылается на неизвестный ${dep}`);
    }
  }
  return { ok: !errors.length, errors, criteria: list };
}

/**
 * @param {Array} criteria
 * @param {Record<string, number>} marks  id -> выставленные баллы
 * @returns {{score:number,max:number,details:Array,errors:string[]}}
 */
export function scoreRubric(criteria, marks = {}) {
  const { ok, errors, criteria: list } = validateRubric(criteria);
  if (!ok) return { score: 0, max: 0, details: [], errors };
  const byId = new Map(list.map((c) => [c.id, c]));
  const details = list.map((c) => {
    let score = Math.max(0, Math.min(c.max, Number(marks[c.id]) || 0));
    for (const dep of c.zeroIf) {
      const d = byId.get(dep);
      if (d && (Number(marks[dep]) || 0) <= 0) score = 0;
    }
    for (const dep of c.requires) {
      const d = byId.get(dep);
      if (d && (Number(marks[dep]) || 0) <= 0 && score > 0) score = Math.max(0, score - 1);
    }
    return { id: c.id, label: c.label, max: c.max, score, zeroed: score === 0 && c.max > 0 && (Number(marks[c.id]) || 0) > 0 };
  });
  const max = list.reduce((s, c) => s + c.max, 0);
  const score = details.reduce((s, d) => s + d.score, 0);
  return { score, max, details, errors: [] };
}

export function rubricToEssayCriteria(criteria) {
  return normalizeCriteria(criteria).map((c) => [c.id, c.label, c.max]);
}
