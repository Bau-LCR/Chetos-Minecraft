import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getAdminApiUrl } from '../config/env';
import { errMsg } from '../lib/util';
import { AdminApi, type LifecycleAction } from '../services/adminApi';
import { writeAudit } from '../services/supabase';
import type { ServerState, ServerStatus } from '../types';
import { useAuth } from './auth';
import { useToast } from './toast';

export type Connection = 'unconfigured' | 'connecting' | 'connected' | 'error';
export type UiState = ServerState | 'connecting' | 'unavailable';

interface Ctx {
  api: AdminApi | null;
  apiUrl?: string;
  connection: Connection;
  status: ServerStatus | null;
  error?: string;
  uiState: UiState;
  lastCheck?: Date;
  busy: boolean;
  refresh: () => Promise<void>;
  reconfigure: () => void;
  run: (action: LifecycleAction) => Promise<void>;
}

const ServerCtx = createContext<Ctx | null>(null);

const ACTION_LABEL: Record<LifecycleAction, string> = { start: 'iniciar', stop: 'detener', restart: 'reiniciar', kill: 'forzar cierre' };

export function ServerProvider({ children }: { children: ReactNode }) {
  const { getAccessToken } = useAuth();
  const toast = useToast();
  const [cfgVersion, setCfgVersion] = useState(0);
  const [connection, setConnection] = useState<Connection>('unconfigured');
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [error, setError] = useState<string>();
  const [lastCheck, setLastCheck] = useState<Date>();
  const [busy, setBusy] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const apiUrl = useMemo(() => getAdminApiUrl(), [cfgVersion]);
  const api = useMemo(() => (apiUrl ? new AdminApi(apiUrl, getAccessToken) : null), [apiUrl, getAccessToken]);

  const refresh = useCallback(async () => {
    if (!api) return;
    try {
      const s = await api.status();
      setStatus(s);
      setConnection('connected');
      setError(undefined);
    } catch (e) {
      setStatus(null);
      setConnection('error');
      setError(errMsg(e));
    }
    setLastCheck(new Date());
  }, [api]);

  useEffect(() => {
    setStatus(null);
    setError(undefined);
    if (!api) { setConnection('unconfigured'); return; }
    setConnection('connecting');
    void refresh();
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 5000);
    return () => clearInterval(t);
  }, [api, refresh]);

  const run = useCallback(async (action: LifecycleAction) => {
    if (!api) { toast.warn('Pendiente de conexión: no se envió ninguna orden porque la API de administración no está configurada.'); return; }
    setBusy(true);
    try {
      await api.action(action);
      toast.success(`La API aceptó la orden «${ACTION_LABEL[action]}». El estado real se actualizará en unos segundos.`);
      void writeAudit(`server.${action}`);
      await refresh();
    } catch (e) {
      toast.error(`No se pudo ${ACTION_LABEL[action]}: ${errMsg(e)}`);
    } finally {
      setBusy(false);
    }
  }, [api, refresh, toast]);

  const uiState: UiState = !api ? 'unavailable'
    : connection === 'connecting' ? 'connecting'
    : connection === 'error' ? 'unavailable'
    : status?.state ?? 'connecting';

  const value = useMemo<Ctx>(() => ({
    api, apiUrl, connection, status, error, uiState, lastCheck, busy, refresh, reconfigure: () => setCfgVersion((v) => v + 1), run,
  }), [api, apiUrl, connection, status, error, uiState, lastCheck, busy, refresh, run]);
  return <ServerCtx.Provider value={value}>{children}</ServerCtx.Provider>;
}

export function useServer() {
  const c = useContext(ServerCtx);
  if (!c) throw new Error('useServer debe usarse dentro de ServerProvider');
  return c;
}
