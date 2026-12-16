import type { ReactNode } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAppState } from '../lib/app-store';
import { LoginPage, RegisterPage } from './Auth';

export { LoginPage, RegisterPage };

function safeNext(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

export function AuthGuardPublic({ children }: { children: ReactNode }) {
  const { status, user } = useAppState();
  const [params] = useSearchParams();
  if (status === 'loading') return <div className="page-loading" />;
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  return <>{children}</>;
}
