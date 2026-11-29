import type { ModrinthHit } from '../types';

const API = 'https://api.modrinth.com/v2';

export interface ModrinthQuery {
  query: string;
  kind: 'mods' | 'plugins';
  /** Loaders aceptados (grupo OR), por ejemplo ['paper','spigot','bukkit']. */
  loaders?: string[];
  gameVersion?: string;
  offset?: number;
}

/** Búsqueda en la API pública oficial de Modrinth. Solo se ejecuta cuando el usuario pulsa "Buscar". */
export async function searchModrinth(q: ModrinthQuery, signal?: AbortSignal): Promise<{ hits: ModrinthHit[]; total: number }> {
  const facets: string[][] = [q.kind === 'mods' ? ['project_type:mod'] : ['project_type:plugin', 'project_type:mod']];
  if (q.loaders?.length) facets.push(q.loaders.map((l) => `categories:${l}`));
  if (q.gameVersion) facets.push([`versions:${q.gameVersion}`]);
  facets.push(['server_side:required', 'server_side:optional']);
  const url = new URL(`${API}/search`);
  url.searchParams.set('query', q.query);
  url.searchParams.set('facets', JSON.stringify(facets));
  url.searchParams.set('limit', '20');
  url.searchParams.set('offset', String(q.offset ?? 0));
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error('No se pudo consultar Modrinth (red o bloqueo del navegador).');
  }
  if (!res.ok) throw new Error(`Modrinth respondió con el estado ${res.status}.`);
  const j = (await res.json()) as { hits?: ModrinthHit[]; total_hits?: number };
  return { hits: j.hits ?? [], total: j.total_hits ?? 0 };
}

export const modrinthUrl = (hit: ModrinthHit) => `https://modrinth.com/${hit.project_type}/${encodeURIComponent(hit.slug)}`;
