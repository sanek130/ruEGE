type ToastKind = 'info' | 'ok' | 'error';

export interface Toast {
  id: number;
  text: string;
  kind: ToastKind;
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToasts() {
  return toasts;
}

export function toast(text: string, kind: ToastKind = 'info') {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, text, kind }];
  emit();
  window.setTimeout(() => {
    toasts = toasts.filter((item) => item.id !== id);
    emit();
  }, 3700);
}
