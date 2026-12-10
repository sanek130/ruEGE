import { api, store } from './core.js';
import { onboardingKey, planKey, guideKey, guideStepKey, readLocal, writeLocal } from './learning-prefs.js';

const uid = () => store.user?._id || 'guest';
let loadedUser = null;

function remoteValues(data) {
  return {
    onboarding: data?.onboarding || null,
    guide: data?.guide || null,
    plan: data?.plan || null,
  };
}

function mergeObject(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const merged = { ...local };
  for (const [key, value] of Object.entries(remote)) {
    if (value != null) merged[key] = value;
  }
  return merged;
}

export async function loadLearningPrefs() {
  if (!store.user) { loadedUser = null; return; }
  if (loadedUser === store.user._id) return;
  try {
    const data = await api('/account-tools/preferences', { silent: true });
    const values = remoteValues(data);
    const user = uid();
    const localOnboarding = readLocal(onboardingKey(user), null);
    const localPlan = readLocal(planKey(user), null);
    const localGuide = readLocal(guideKey(user), null);
    writeLocal(onboardingKey(user), mergeObject(localOnboarding, values.onboarding));
    writeLocal(planKey(user), mergeObject(localPlan, values.plan));
    if (values.guide) {
      writeLocal(guideKey(user), values.guide);
      if (values.guide.step != null) writeLocal(guideStepKey(user), String(values.guide.step));
    } else if (!localGuide?.done) {
      writeLocal(guideKey(user), localGuide || null);
    }
    loadedUser = store.user._id;
  } catch { /* offline: keep local values */ }
}

let pending = null;
function queueSave(values) {
  if (!store.user) return Promise.resolve();
  pending = (pending || Promise.resolve()).then(async () => {
    try {
      const clean = {};
      for (const [key, value] of Object.entries(values)) if (value) clean[key] = value;
      if (Object.keys(clean).length) await api('/account-tools/preferences', { method: 'PUT', silent: true, body: { preferences: clean } });
    } catch { /* local remains available */ }
  });
  return pending;
}

export function saveLearningPrefs(values) {
  return queueSave(values);
}
