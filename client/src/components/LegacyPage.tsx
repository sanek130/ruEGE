import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as legacyCore from '../../../public/js/core.js';
import { useAppState } from '../lib/app-store';
import type { LegacyLoader } from '../lib/legacy-pages';
import { Loading } from './ui';

type LegacyNavigate = (to: string, options?: { replace?: boolean }) => void;

export function LegacyPage({ loader }: { loader: LegacyLoader }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const params = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, meta } = useAppState();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let alive = true;
    const reactWindow = window as unknown as { __ruegeReactNavigate?: LegacyNavigate };
    reactWindow.__ruegeReactNavigate = (to, options) => navigate(to, { replace: options?.replace });

    const legacyStore = legacyCore.store as { user: unknown; meta: unknown; ruleMap: Record<string, unknown> };
    legacyStore.user = user;
    legacyStore.meta = meta;
    const ruleRows = Object.values((meta?.rules || {}) as Record<string, Array<{ key: string }>>).flat();
    legacyStore.ruleMap = Object.fromEntries(ruleRows.map((rule) => [rule.key, rule]));

    container.replaceChildren(legacyCore.pageLoading());
    const query = Object.fromEntries(searchParams.entries());
    loader.load()
      .then((module) => {
        const handler = module[loader.name] as ((context: { params: Record<string, string>; query: Record<string, string> }) => unknown) | undefined;
        if (!handler) throw new Error(`Legacy export ${loader.name} not found`);
        return handler({ params: params as Record<string, string>, query });
      })
      .then((element) => {
        if (!alive || !container.isConnected) return;
        container.replaceChildren(element || legacyCore.h('div'));
      })
      .catch((error) => {
        if (!alive || !container.isConnected) return;
        container.replaceChildren(legacyCore.errorState(error));
      });

    return () => {
      alive = false;
      legacyCore.disposeRoute();
      delete reactWindow.__ruegeReactNavigate;
      container.replaceChildren();
      document.querySelectorAll('.modal-wrap, .popover, .toasts').forEach((element) => element.remove());
    };
  }, [loader, location.key, navigate, params, searchParams, user, meta]);

  return <div ref={containerRef} className="legacy-page"><Loading /></div>;
}
