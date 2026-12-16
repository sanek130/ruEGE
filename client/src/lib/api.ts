import { toast } from './toast';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  silent?: boolean;
  keepalive?: boolean;
}

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, silent = false, keepalive = false } = options;
  const response = await fetch('/api' + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    keepalive,
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Некоторые ответы могут быть пустыми
  }

  if (!response.ok) {
    const message = (data as { error?: string } | null)?.error || `Ошибка ${response.status}`;
    const error = new ApiError(message, response.status);
    if (!silent) toast(error.message, 'error');
    throw error;
  }

  return data as T;
}
