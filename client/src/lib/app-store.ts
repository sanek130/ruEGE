import { useSyncExternalStore } from 'react';
import { api } from './api';
import type { Meta, User } from './types';

export interface AppState {
  status: 'loading' | 'ready' | 'error';
  user: User | null;
  meta: Meta | null;
  error: string | null;
}

let state: AppState = { status: 'loading', user: null, meta: null, error: null };
const listeners = new Set<() => void>();

function setState(next: AppState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeApp(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAppState() {
  return state;
}

export async function bootstrapApp(attempt = 1) {
  const MAX_ATTEMPTS = 3;
  try {
    const [meta, me] = await Promise.all([
      api<Meta>('/meta'),
      api<{ user: User | null }>('/auth/me', { silent: true }).catch(() => ({ user: null })),
    ]);
    setState({ status: 'ready', user: me.user, meta, error: null });
  } catch (error) {
    // Бесплатный хостинг может «просыпаться» до минуты — не сдаёмся сразу
    if (attempt < MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      return bootstrapApp(attempt + 1);
    }
    setState({
      status: 'error',
      user: null,
      meta: null,
      error: error instanceof Error ? error.message : 'Сервер недоступен',
    });
  }
}

export function retryBootstrap() {
  setState({ ...state, status: 'loading', error: null });
  void bootstrapApp();
}

export function setUser(user: User | null) {
  setState({ ...state, user });
}

export function useAppState() {
  return useSyncExternalStore(subscribeApp, getAppState, getAppState);
}

export const SUBJECT_STORAGE_KEY = 'ruege-subject';

export function currentSubjectSlug(meta = state.meta): string {
  try {
    const saved = localStorage.getItem(SUBJECT_STORAGE_KEY);
    if (saved && meta?.subjects.some((subject) => subject.slug === saved)) return saved;
  } catch {
    // localStorage может быть недоступен
  }
  return meta?.subjects[0]?.slug || 'russian';
}

export function subjectBySlug(slug?: string | null, meta = state.meta) {
  return meta?.subjects.find((item) => item.slug === (slug || currentSubjectSlug(meta)));
}

export function taskMetaByNumber(n: number | string, slug?: string | null, meta = state.meta) {
  return subjectBySlug(slug, meta)?.tasks.find((task) => task.n === Number(n));
}
