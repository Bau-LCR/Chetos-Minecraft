import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';
import type { ServerDraft } from '../types';

/** Rechaza claves privilegiadas: jamás deben estar en el frontend. */
export function keyLooksPrivileged(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as { role?: string };
      return payload.role === 'service_role';
    } catch { /* no es un JWT */ }
  }
  return false;
}

export interface SupabaseConfigState {
  configured: boolean;
  error?: string;
}

export function supabaseConfig(): SupabaseConfigState {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return { configured: false };
  if (keyLooksPrivileged(env.supabaseAnonKey))
    return { configured: false, error: 'La clave configurada parece privilegiada (service_role/secret). Se ignora: usa solo la clave anon/publishable.' };
  try {
    const u = new URL(env.supabaseUrl);
    if (u.protocol !== 'https:') return { configured: false, error: 'La URL de Supabase debe ser HTTPS.' };
  } catch {
    return { configured: false, error: 'La URL de Supabase no es válida.' };
  }
  return { configured: true };
}

let client: SupabaseClient | null = null;

export async function getSupabase(): Promise<SupabaseClient | null> {
  if (!supabaseConfig().configured) return null;
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(env.supabaseUrl!, env.supabaseAnonKey!, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  return client;
}

export async function saveCloudDraft(draft: ServerDraft): Promise<void> {
  const sb = await getSupabase();
  if (!sb) throw new Error('Supabase no está configurado.');
  const { data } = await sb.auth.getUser();
  const { error } = await sb.from('server_settings').upsert({ id: 1, draft, updated_by: data.user?.id, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function loadCloudDraft(): Promise<ServerDraft | null> {
  const sb = await getSupabase();
  if (!sb) throw new Error('Supabase no está configurado.');
  const { data, error } = await sb.from('server_settings').select('draft').eq('id', 1).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.draft as ServerDraft | undefined) ?? null;
}

/** Registro de auditoría "best effort": un fallo aquí nunca debe bloquear la acción del usuario. */
export async function writeAudit(action: string, detail?: Record<string, unknown>): Promise<void> {
  try {
    const sb = await getSupabase();
    if (!sb) return;
    const { data } = await sb.auth.getUser();
    if (!data.user) return;
    await sb.from('audit_log').insert({ user_id: data.user.id, action, detail: detail ?? {} });
  } catch { /* ignorar */ }
}
