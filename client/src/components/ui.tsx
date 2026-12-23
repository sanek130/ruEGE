import { memo } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { markdownToHtml } from '../lib/markdown';
import { Icon } from './Icon';
import { cn } from '../lib/utils';

export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function Tag({ children, kind = '' }: { children: ReactNode; kind?: string }) {
  return <span className={cn('tag', kind && `tag-${kind}`)}>{children}</span>;
}

export function Empty({ title, text, action }: { title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name="file" size={26} /></div>
      <h3>{title}</h3>
      {text ? <p className="muted">{text}</p> : null}
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <div className="page-loading" role="status" aria-label="Загрузка">
      <div className="sk-wrap">
        <div className="sk sk-a" />
        <div className="sk sk-b" />
        <div className="sk sk-c" />
        <div className="sk sk-d" />
      </div>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const status = typeof error === 'object' && error && 'status' in error ? Number((error as { status?: number }).status) : 0;
  const message = error instanceof Error ? error.message : 'Попробуйте обновить страницу';
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={status === 401 ? 'lock' : 'alert'} size={28} /></div>
      <h2>{status === 401 ? 'Нужен вход' : 'Не получилось открыть страницу'}</h2>
      <p className="muted">{message}</p>
      {status === 401 ? <Link className="btn btn-primary" to={`/login?next=${encodeURIComponent(window.location.pathname)}`}>Войти</Link> : null}
      {onRetry ? <button className="btn btn-ghost" type="button" onClick={onRetry}>Повторить</button> : <Link className="btn btn-ghost" to="/">На главную</Link>}
    </div>
  );
}

export const Markdown = memo(function Markdown({ text, className = 'prose' }: { text: string; className?: string }) {
  // eslint-disable-next-line react/no-danger
  return <div className={className} dangerouslySetInnerHTML={{ __html: markdownToHtml(text) }} />;
});
