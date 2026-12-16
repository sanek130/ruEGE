import { useSyncExternalStore } from 'react';
import { getToasts, subscribeToasts } from '../lib/toast';

export function ToastHost() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getToasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast toast-${item.kind}`}>{item.text}</div>
      ))}
    </div>
  );
}
