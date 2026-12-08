import { api } from './core.js';
import { readLocal, writeLocal } from './bookmarks.js';
import { cohort, experimentName } from '/shared/experiments.js';

const preference = 'ruege:analytics-consent';
const identity = 'ruege:analytics-visitor';
export const analyticsAllowed = () => readLocal(preference, false) === true;
export function setAnalyticsConsent(value) {
  return writeLocal(preference, value === true);
}
function visitor() {
  let id = readLocal(identity, '');
  if (!/^[0-9a-f]{32}$/.test(id)) {
    id = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    if (!writeLocal(identity, id)) return null;
  }
  return id;
}
export async function homeVariation() {
  if (!analyticsAllowed()) return '';
  const id = visitor();
  if (!id) return '';
  try {
    const { homeExperiment } = await api('/analytics/config', { silent: true });
    return homeExperiment ? cohort(id) : '';
  } catch { return ''; }
}
export function event(name, experiment = false) {
  if (!analyticsAllowed()) return;
  const id = visitor();
  if (!id) return;
  api('/analytics/events', { method: 'POST', silent: true, keepalive: true,
    body: { event: name, visitor: id, experiment: experiment ? experimentName : undefined } }).catch(() => {});
}
