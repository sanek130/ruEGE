import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

interface ApiState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
}

export function useApi<T>(path: string | null, deps: unknown[] = [], silent = false) {
  const [state, setState] = useState<ApiState<T>>({ data: null, error: null, loading: Boolean(path) });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) {
      setState({ data: null, error: null, loading: false });
      return;
    }
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));
    api<T>(path, { silent })
      .then((data) => { if (alive) setState({ data, error: null, loading: false }); })
      .catch((error) => { if (alive) setState({ data: null, error, loading: false }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, version, silent, ...deps]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { ...state, reload };
}
