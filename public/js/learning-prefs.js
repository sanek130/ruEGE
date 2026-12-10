export const readLocal = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value == null ? fallback : value;
  } catch { return fallback; }
};

export const writeLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
};

export const planKey = (uid) => `ruege:study-plan:${uid}`;
export const onboardingKey = (uid) => `ruege:onboarding:${uid}`;
export const guideKey = (uid) => `ruege:guide:${uid}`;
export const guideStepKey = (uid) => `${guideKey(uid)}:step`;

export function localState(uid) {
  return {
    onboarding: readLocal(onboardingKey(uid), null),
    guide: readLocal(guideKey(uid), null),
    guideStep: Number(readLocal(guideStepKey(uid), 0)) || 0,
    plan: readLocal(planKey(uid), null),
  };
}

export function hydrateLocal(uid, data) {
  if (!data) return false;
  let changed = false;
  const apply = (key, value, condition = true) => {
    if (!condition) return;
    const current = readLocal(key, null);
    if (current && value && current.updatedAt === value.updatedAt) return;
    if (current && current.version >= value?.version) return;
    writeLocal(key, value);
    changed = true;
  };
  const onboarding = data.onboarding || data.preferences?.onboarding;
  const guide = data.guide || data.preferences?.guide;
  const plan = data.plan || data.preferences?.plan;
  if (onboarding) apply(onboardingKey(uid), onboarding);
  if (guide) {
    const guideValue = { ...guide, version: 1 };
    writeLocal(guideKey(uid), guideValue);
    if (guide.step != null) writeLocal(guideStepKey(uid), String(guide.step));
    changed = true;
  }
  if (plan) apply(planKey(uid), { ...plan, version: 1 });
  return changed;
}
