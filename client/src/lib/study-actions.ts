import type { NavigateFunction } from 'react-router-dom';
import { createAttempt } from './attempts';

export async function startStudy(body: Record<string, unknown>, navigate: NavigateFunction, from = window.location.pathname + window.location.search) {
  const attempt = await createAttempt(body);
  const suffix = /^(?:\/bank|\/train|\/trainer)(?:\?|$)/.test(from) ? `?from=${encodeURIComponent(from)}` : '';
  navigate(`/solve/${attempt._id}${suffix}`);
}
