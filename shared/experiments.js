export const experimentName = 'home_cta_v1';
export const events = ['home.view', 'home.cta', 'trainer.filters', 'search.use', 'onboarding.finish', 'essay.save'];

export function cohort(key) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % 2 ? 'b' : 'a';
}

export function twoProportions(a, b) {
  const valid = [a, b].every(({ seen, converted }) => Number.isInteger(seen) && Number.isInteger(converted) &&
    seen >= 30 && converted > 4 && seen - converted > 4);
  if (!valid) return null;
  const pooled = (a.converted + b.converted) / (a.seen + b.seen);
  const stderr = Math.sqrt(pooled * (1 - pooled) * (1 / a.seen + 1 / b.seen));
  if (!stderr) return null;
  const z = (b.converted / b.seen - a.converted / a.seen) / stderr;
  return { z, significant95: Math.abs(z) >= 1.96 };
}
