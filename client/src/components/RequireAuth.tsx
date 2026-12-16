import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppState } from '../lib/app-store';
import { Loading } from './ui';

export function RequireAuth() {
  const { status, user } = useAppState();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (!user) {
    const next = location.pathname + location.search;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return <Outlet />;
}
