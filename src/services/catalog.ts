import { compareVersions } from '../lib/util';
import type { SoftwareDef } from '../lib/software';
import type { AdminApi } from './adminApi';

export interface CatalogResult {
  versions: string[];
  source: string;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error(`No se pudo consultar ${new URL(url).host} (red o bloqueo CORS).`);
  }
  if (!res.ok) throw new Error(`${new URL(url).host} respondió con el estado ${res.status}.`);
  return (await res.json()) as T;
}

const sortDesc = (v: string[]) => [...new Set(v)].sort((a, b) => compareVersions(b, a));

export async function fetchMojangReleases(signal?: AbortSignal): Promise<CatalogResult> {
  const j = await getJson<{ versions?: { id: string; type: string }[] }>('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json', signal);
  if (!Array.isArray(j.versions)) throw new Error('Respuesta inesperada del catálogo de Mojang.');
  return { versions: sortDesc(j.versions.filter((v) => v.type === 'release').map((v) => v.id)), source: 'Mojang (piston-meta.mojang.com)' };
}

async function fetchLoaderGames(url: string, source: string, signal?: AbortSignal): Promise<CatalogResult> {
  const j = await getJson<{ version: string; stable?: boolean }[]>(url, signal);
  if (!Array.isArray(j)) throw new Error(`Respuesta inesperada de ${source}.`);
  return { versions: sortDesc(j.filter((v) => v.stable !== false && /^\d+(\.\d+){1,2}$/.test(v.version)).map((v) => v.version)), source };
}

/** Carga el catálogo real de un software. Nunca devuelve datos inventados: si falla, lanza un error. */
export async function loadSoftwareCatalog(sw: SoftwareDef, api: AdminApi | null, signal?: AbortSignal): Promise<CatalogResult> {
  if (sw.catalog.kind === 'browser') {
    switch (sw.catalog.source) {
      case 'mojang': return fetchMojangReleases(signal);
      case 'fabric': return fetchLoaderGames('https://meta.fabricmc.net/v2/versions/game', 'Fabric Meta (meta.fabricmc.net)', signal);
      case 'quilt': return fetchLoaderGames('https://meta.quiltmc.org/v3/versions/game', 'Quilt Meta (meta.quiltmc.org)', signal);
    }
  }
  if (!api) throw new Error(`El catálogo de ${sw.name} lo resuelve la API de administración, que aún no está conectada.`);
  const r = await api.catalogVersions(sw.id, signal);
  return { versions: sortDesc(r.versions), source: 'API de administración' };
}
