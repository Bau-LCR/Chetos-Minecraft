import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getManualToken } from '../config/env';
import { errMsg } from '../lib/util';
import { getSupabase, supabaseConfig } from '../services/supabase';

export type AuthMode = 'disabled' | 'loading' | 'signedOut' | 'signedIn' | 'unauthorized' | 'error';

interface AuthCtx {
  mode: AuthMode;
  email?: string;
  role?: string;
  error?: string;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  getAccessToken: () => Promise<string | undefined>;
}

const Ctx = createContext<AuthCtx | null>(null);
const cfg = supabaseConfig();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(cfg.configured ? undefined : null);
  const [role, setRole] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!cfg.configured) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const sb = await getSupabase();
        if (!sb || cancelled) return;
        const { data } = await sb.auth.getSession();
        if (!cancelled) setSession(data.session);
        const { data: sub } = sb.auth.onAuthStateChange((_event, s) => setSession(s));
        unsub = () => sub.subscription.unsubscribe();
      } catch (e) {
        if (!cancelled) { setError(errMsg(e)); setSession(null); }
      }
    })();
    return () => { cancelled = true; unsub?.(); };
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!cfg.configured) return;
    setRole(undefined);
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const sb = await getSupabase();
        const { data, error: e } = await sb!.from('panel_members').select('role').eq('user_id', userId).maybeSingle();
        if (cancelled) return;
        if (e) { setError(`No se pudo comprobar tu autorización: ${e.message}`); setRole(null); }
        else { setError(undefined); setRole((data?.role as string | undefined) ?? null); }
      } catch (e) {
        if (!cancelled) { setError(errMsg(e)); setRole(null); }
      }
    })();
    return () => { cancelled = true; };
  }, [userId]);

  const signIn = useCallback(async (email: string, password: string) => {
    const sb = await getSupabase();
    if (!sb) return 'Supabase no está configurado.';
    const { error: e } = await sb.auth.signInWithPassword({ email, password });
    return e ? (e.status === 400 ? 'Correo o contraseña incorrectos.' : e.message) : null;
  }, []);

  const signOut = useCallback(async () => {
    const sb = await getSupabase();
    await sb?.auth.signOut();
  }, []);

  const getAccessToken = useCallback(async () => {
    if (cfg.configured) {
      const sb = await getSupabase();
      return (await sb?.auth.getSession())?.data.session?.access_token;
    }
    return getManualToken();
  }, []);

  const mode: AuthMode = !cfg.configured ? 'disabled'
    : session === undefined ? 'loading'
    : session === null ? 'signedOut'
    : role === undefined ? 'loading'
    : role === null ? (error ? 'error' : 'unauthorized')
    : 'signedIn';

  const value = useMemo<AuthCtx>(() => ({
    mode, email: session?.user.email ?? undefined, role: role ?? undefined, error, signIn, signOut, getAccessToken,
  }), [mode, session, role, error, signIn, signOut, getAccessToken]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return c;
}
