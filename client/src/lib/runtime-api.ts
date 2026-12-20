// client/src/lib/runtime-api.ts
// Клиент-обёртка над API sandbox-runner'а и ActivityLog.
// Статус: ГОТОВО — используется CodeEditorWidget и VideoHint.
//
// TODO (слабая модель): заменить прямой fetch на общий api() из client/src/lib/api.ts,
// когда тот появится — здесь только точка интеграции.

import type { RunResult } from '../components/engine/CodeEditorWidget';

const RUNNER_BASE = import.meta.env.VITE_RUNNER_URL || ''; // '' = тот же origin (через прокси)

export interface RunPayload {
  taskId: string;
  lang: 'python' | 'sympy';
  code: string;
  stdin?: string;
  examMode?: boolean;
  tests?: { id: string; stdin?: string; expectedStdout?: string; hidden?: boolean }[];
}

/** Запуск кода в песочнице. Бросает Error при HTTP-ошибке (сообщение берём из тела). */
export async function runCode(payload: RunPayload): Promise<RunResult & { runId: string; cached?: boolean }> {
  const res = await fetch(`${RUNNER_BASE}/api/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: currentUserId(), ...payload }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return res.json();
}

/** Логирование событий обучения (code_run, video_open, …) в основной сервер. */
export async function logStudyEvent(event: Record<string, unknown>): Promise<void> {
  try {
    await fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ at: Date.now(), ...event }),
    });
  } catch {
    // Логирование не должно ронять UI — молча пропускаем
  }
}

function currentUserId(): string | undefined {
  // TODO: взять из авторизованного пользователя (auth-context / localStorage session)
  try {
    const raw = localStorage.getItem('ruege_session');
    return raw ? JSON.parse(raw)?.userId : undefined;
  } catch {
    return undefined;
  }
}