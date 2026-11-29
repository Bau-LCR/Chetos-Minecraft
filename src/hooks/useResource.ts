import { useCallback, useEffect, useState } from 'react';
import { errMsg } from '../lib/util';
import type { AdminApi } from '../services/adminApi';
import { useServer } from '../state/server';

export type ResourceState<T> =
  | { status: 'unavailable' }
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; data: T };

/** Carga datos reales desde la API de administración. Sin API configurada devuelve "unavailable" (nunca datos inventados). */
export function useAdminResource<T>(load: (api: AdminApi, signal: AbortSignal) => Promise<T>, deps: unknown[] = []) {
  const { api } = useServer();
  const [state, setState] = useState<ResourceState<T>>(api ? { status: 'loading' } : { status: 'unavailable' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!api) { setState({ status: 'unavailable' }); return; }
    const ctrl = new AbortController();
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }));
    load(api, ctrl.signal)
      .then((data) => { if (!ctrl.signal.aborted) setState({ status: 'ready', data }); })
      .catch((e) => { if (!ctrl.signal.aborted) setState({ status: 'error', error: errMsg(e) }); });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, tick, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { state, reload };
}
