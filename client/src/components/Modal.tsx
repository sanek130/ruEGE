import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Modal({ title, children, actions, wide = false, onClose }: {
  title: ReactNode;
  children: ReactNode;
  actions?: Array<{ label: ReactNode; onClick?: () => void | Promise<void>; primary?: boolean; danger?: boolean; disabled?: boolean }>;
  wide?: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-wrap" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Окно'}>
        <div className="modal-head">
          <h2 className="modal-title">{title}</h2>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Закрыть"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {actions?.length ? (
          <div className="modal-actions">
            {actions.map((action, index) => (
              <button
                key={index}
                type="button"
                className={`btn ${action.primary ? 'btn-primary' : action.danger ? 'btn-danger' : 'btn-ghost'}`}
                disabled={action.disabled}
                onClick={async () => { await action.onClick?.(); onClose(); }}
              >
                {action.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
