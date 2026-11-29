const clean = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

/** Variables públicas definidas en tiempo de compilación (nunca secretos). */
export const env = {
  adminApiUrl: clean(import.meta.env.VITE_ADMIN_API_URL)?.replace(/\/+$/, ''),
  supabaseUrl: clean(import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: clean(import.meta.env.VITE_SUPABASE_ANON_KEY),
  serverAddress: clean(import.meta.env.VITE_SERVER_ADDRESS),
};

const API_URL_KEY = 'chetos.adminApiUrl';
const TOKEN_KEY = 'chetos.adminToken';

/** Devuelve un mensaje de error o null si la URL es aceptable. */
export function validateApiUrl(value: string): string | null {
  let u: URL;
  try {
    u = new URL(value.trim());
  } catch {
    return 'La URL no es válida.';
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol === 'https:') return null;
  if (u.protocol === 'http:' && local) return null;
  return 'Usa una URL HTTPS. Desde GitHub Pages (HTTPS) el navegador bloquea llamadas HTTP a otros servidores.';
}

export function getAdminApiUrl(): string | undefined {
  try {
    const stored = localStorage.getItem(API_URL_KEY);
    if (stored && validateApiUrl(stored) === null) return stored.replace(/\/+$/, '');
  } catch { /* almacenamiento no disponible */ }
  return env.adminApiUrl;
}

export function setAdminApiUrl(url: string | null) {
  try {
    if (url) localStorage.setItem(API_URL_KEY, url.trim().replace(/\/+$/, ''));
    else localStorage.removeItem(API_URL_KEY);
  } catch { /* ignorar */ }
}

export const hasApiUrlOverride = () => {
  try { return Boolean(localStorage.getItem(API_URL_KEY)); } catch { return false; }
};

/** Token manual de sesión (solo si no usas Supabase). Se guarda en sessionStorage y se pierde al cerrar la pestaña. */
export const getManualToken = () => {
  try { return sessionStorage.getItem(TOKEN_KEY) ?? undefined; } catch { return undefined; }
};
export const setManualToken = (t: string | null) => {
  try { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignorar */ }
};
