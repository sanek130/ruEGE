import { api } from './api';
import type { Attempt } from './types';

export async function createAttempt(body: Record<string, unknown>) {
  const result = await api<{ attempt: Attempt }>('/attempts', { method: 'POST', body });
  return result.attempt;
}
