import type { SoftwareId } from '../types';
import { errMsg } from './util';
import { getSoftware } from './software';
import { isUnsafeEntryName, readZipEntries, readZipEntryText, type ZipEntry } from './zip';

export type Loader = 'fabric' | 'quilt' | 'forge' | 'neoforge' | 'bukkit' | 'paper' | 'velocity' | 'bungee';

export interface ExtensionAnalysis {
  fileName: string;
  sizeBytes: number;
  kind: 'mod' | 'plugin' | 'proxy-plugin' | 'unknown';
  loaders: Loader[];
  id?: string;
  name?: string;
  version?: string;
  description?: string;
  apiVersion?: string;
  environment?: string;
  deps: { id: string; required: boolean }[];
  warnings: string[];
  errors: string[];
}

export interface CompatResult {
  level: 'ok' | 'warn' | 'error';
  message: string;
}

const PLATFORM_IDS = new Set(['minecraft', 'java', 'fabricloader', 'fabric-loader', 'forge', 'neoforge', 'quilt_loader', 'quilt-loader']);
const clean = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() && !v.includes('${') ? v.trim() : undefined);

function yamlScalar(text: string, key: string): string | undefined {
  const m = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(text);
  return m ? clean(m[1].replace(/^['"]|['"]$/g, '')) : undefined;
}

function yamlList(text: string, key: string): string[] {
  const inline = new RegExp(`^${key}:\\s*\\[(.*)\\]`, 'm').exec(text);
  if (inline) return inline[1].split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  const block = new RegExp(`^${key}:\\s*\\n((?:[ \\t]+-[ \\t]*.+\\n?)+)`, 'm').exec(text);
  if (block) return block[1].split('\n').map((l) => l.replace(/^[ \t]+-[ \t]*/, '').trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  const single = yamlScalar(text, key);
  return single ? [single] : [];
}

export async function analyzeExtension(file: File): Promise<ExtensionAnalysis> {
  const a: ExtensionAnalysis = { fileName: file.name, sizeBytes: file.size, kind: 'unknown', loaders: [], deps: [], warnings: [], errors: [] };
  if (!/\.jar$/i.test(file.name)) a.errors.push('Solo se aceptan archivos .jar.');
  let entries: ZipEntry[];
  try {
    entries = await readZipEntries(file);
  } catch (e) {
    a.errors.push(errMsg(e));
    return a;
  }
  const unsafe = entries.find((e) => isUnsafeEntryName(e.name));
  if (unsafe) a.errors.push(`El archivo contiene una ruta peligrosa: ${unsafe.name}`);
  const get = async (name: string) => {
    const e = entries.find((x) => x.name === name);
    return e ? readZipEntryText(file, e) : undefined;
  };

  try {
    const fabric = await get('fabric.mod.json');
    if (fabric) {
      a.loaders.push('fabric');
      const j = JSON.parse(fabric) as Record<string, unknown>;
      a.id ??= clean(j.id); a.name ??= clean(j.name); a.version ??= clean(j.version); a.description ??= clean(j.description);
      a.environment = clean(j.environment);
      if (j.depends && typeof j.depends === 'object') for (const k of Object.keys(j.depends)) if (!PLATFORM_IDS.has(k)) a.deps.push({ id: k, required: true });
    }
    const quilt = await get('quilt.mod.json');
    if (quilt) {
      a.loaders.push('quilt');
      const q = (JSON.parse(quilt) as { quilt_loader?: Record<string, unknown> }).quilt_loader ?? {};
      const meta = (q.metadata ?? {}) as Record<string, unknown>;
      a.id ??= clean(q.id); a.version ??= clean(q.version); a.name ??= clean(meta.name); a.description ??= clean(meta.description);
      if (Array.isArray(q.depends))
        for (const d of q.depends) {
          const id = typeof d === 'string' ? d : clean((d as Record<string, unknown>).id);
          if (id && !PLATFORM_IDS.has(id)) a.deps.push({ id, required: true });
        }
    }
    for (const [file_, loader] of [['META-INF/neoforge.mods.toml', 'neoforge'], ['META-INF/mods.toml', 'forge']] as const) {
      const toml = await get(file_);
      if (!toml) continue;
      a.loaders.push(loader);
      const [head, ...depChunks] = toml.split(/\[\[dependencies\.[^\]]+\]\]/);
      a.id ??= clean(/^\s*modId\s*=\s*"([^"]+)"/m.exec(head)?.[1]);
      a.version ??= clean(/^\s*version\s*=\s*"([^"]+)"/m.exec(head)?.[1]);
      a.name ??= clean(/^\s*displayName\s*=\s*"([^"]+)"/m.exec(head)?.[1]);
      for (const chunk of depChunks) {
        const id = /^\s*modId\s*=\s*"([^"]+)"/m.exec(chunk)?.[1];
        if (!id || PLATFORM_IDS.has(id)) continue;
        a.deps.push({ id, required: /mandatory\s*=\s*true/.test(chunk) || /type\s*=\s*"required"/.test(chunk) });
      }
    }
    for (const [file_, loader] of [['paper-plugin.yml', 'paper'], ['plugin.yml', 'bukkit']] as const) {
      const yml = await get(file_);
      if (!yml) continue;
      a.loaders.push(loader);
      a.name ??= yamlScalar(yml, 'name'); a.id ??= a.name?.toLowerCase();
      a.version ??= yamlScalar(yml, 'version'); a.apiVersion ??= yamlScalar(yml, 'api-version'); a.description ??= yamlScalar(yml, 'description');
      for (const d of yamlList(yml, 'depend')) a.deps.push({ id: d, required: true });
    }
    const velocity = await get('velocity-plugin.json');
    if (velocity) {
      a.loaders.push('velocity');
      const v = JSON.parse(velocity) as Record<string, unknown>;
      a.id ??= clean(v.id); a.name ??= clean(v.name); a.version ??= clean(v.version);
    }
    const bungee = await get('bungee.yml');
    if (bungee) {
      a.loaders.push('bungee');
      a.name ??= yamlScalar(bungee, 'name'); a.version ??= yamlScalar(bungee, 'version');
    }
  } catch (e) {
    a.warnings.push(`No se pudieron leer todos los metadatos: ${errMsg(e)}`);
  }

  const has = (l: Loader) => a.loaders.includes(l);
  if (has('fabric') || has('quilt') || has('forge') || has('neoforge')) a.kind = 'mod';
  else if (has('paper') || has('bukkit')) a.kind = 'plugin';
  else if (has('velocity') || has('bungee')) a.kind = 'proxy-plugin';
  else a.errors.push('No se encontraron metadatos de mod ni de plugin (fabric.mod.json, mods.toml, plugin.yml…).');
  if (a.kind !== 'unknown' && !a.version) a.warnings.push('No se pudo determinar la versión (puede definirse al compilar).');
  return a;
}

const MOD_LOADERS_ACCEPTED: Record<string, Loader[]> = { fabric: ['fabric'], quilt: ['quilt', 'fabric'], forge: ['forge'], neoforge: ['neoforge'] };

export function checkExtensionCompat(a: ExtensionAnalysis, software: SoftwareId): CompatResult[] {
  const def = getSoftware(software);
  const out: CompatResult[] = [];
  if (a.kind === 'unknown') return [{ level: 'error', message: 'No se reconoce como mod ni como plugin.' }];
  if (a.kind === 'proxy-plugin') return [{ level: 'error', message: 'Es un plugin de proxy (Velocity/BungeeCord), no de un servidor Minecraft.' }];

  if (a.kind === 'plugin') {
    if (!def.plugins) out.push({ level: 'error', message: `${def.name} no ejecuta plugins de Bukkit/Paper.` });
    else if (a.loaders.includes('paper') && !a.loaders.includes('bukkit') && software !== 'paper' && software !== 'purpur')
      out.push({ level: 'warn', message: 'Usa paper-plugin.yml: requiere Paper o un derivado.' });
    else out.push({ level: 'ok', message: `Compatible en principio con ${def.name}.` });
  } else {
    const accepted = MOD_LOADERS_ACCEPTED[def.mods] ?? [];
    if (def.mods === 'none') out.push({ level: 'error', message: `${def.name} no admite mods.` });
    else if (a.loaders.some((l) => accepted.includes(l)) && a.loaders.includes(def.mods as Loader)) out.push({ level: 'ok', message: `Declara soporte para ${def.name}.` });
    else if (a.loaders.some((l) => accepted.includes(l)))
      out.push({ level: 'warn', message: `Es un mod de ${a.loaders.join('/')}; ${def.name} suele cargarlo, pero no está garantizado. Haz un backup antes.` });
    else out.push({ level: 'error', message: `Es un mod de ${a.loaders.join('/')} y ${def.name} carga mods de ${def.mods}.` });
  }
  if (a.environment === 'client') out.push({ level: 'warn', message: 'El mod se declara solo de cliente: no debería instalarse en el servidor.' });
  out.push({ level: 'warn', message: 'La compatibilidad con la versión de Minecraft no se puede verificar solo con el archivo; revisa la página del proyecto.' });
  return out;
}

/* ---------------- Mundos ---------------- */

export interface WorldAnalysis {
  fileName: string;
  sizeBytes: number;
  ok: boolean;
  rootFolder?: string;
  hasLevelDat: boolean;
  hasRegion: boolean;
  hasNether: boolean;
  hasEnd: boolean;
  hasDatapacks: boolean;
  entryCount: number;
  uncompressedBytes: number;
  warnings: string[];
  errors: string[];
}

export async function analyzeWorld(file: File): Promise<WorldAnalysis> {
  const w: WorldAnalysis = {
    fileName: file.name, sizeBytes: file.size, ok: false, hasLevelDat: false, hasRegion: false, hasNether: false, hasEnd: false,
    hasDatapacks: false, entryCount: 0, uncompressedBytes: 0, warnings: [], errors: [],
  };
  if (!/\.zip$/i.test(file.name)) w.errors.push('El paquete del mundo debe ser un archivo .zip.');
  let entries: ZipEntry[];
  try {
    entries = await readZipEntries(file);
  } catch (e) {
    w.errors.push(errMsg(e));
    return w;
  }
  w.entryCount = entries.length;
  w.uncompressedBytes = entries.reduce((s, e) => s + e.size, 0);
  const unsafe = entries.find((e) => isUnsafeEntryName(e.name));
  if (unsafe) w.errors.push(`El ZIP contiene una ruta peligrosa: ${unsafe.name}`);

  const levelDats = entries.filter((e) => /^([^/]+\/)?level\.dat$/.test(e.name));
  if (levelDats.length === 0) w.errors.push('No se encontró level.dat: no parece un mundo de Minecraft (debe estar en la raíz o en una única carpeta).');
  else {
    w.hasLevelDat = true;
    if (levelDats.length > 1) w.warnings.push('El ZIP contiene varios level.dat (varios mundos). Solo debería importarse uno por paquete.');
    const root = levelDats[0].name.slice(0, -'level.dat'.length);
    w.rootFolder = root.replace(/\/$/, '') || undefined;
    const under = (p: string) => entries.some((e) => e.name.startsWith(root + p));
    w.hasRegion = entries.some((e) => e.name.startsWith(root + 'region/') && e.name.endsWith('.mca'));
    w.hasNether = under('DIM-1/') || under('dimensions/minecraft/the_nether/');
    w.hasEnd = under('DIM1/') || under('dimensions/minecraft/the_end/');
    w.hasDatapacks = under('datapacks/');
    if (!w.hasRegion) w.warnings.push('No se encontraron regiones (region/*.mca). El mundo podría estar vacío o usar una estructura más nueva.');
  }
  const risky = entries.filter((e) => /\.(jar|exe|dll|sh|bat|cmd)$/i.test(e.name));
  if (risky.length) w.warnings.push(`El paquete contiene ${risky.length} archivo(s) ejecutables (.jar/.exe/.sh…) que no forman parte de un mundo. Revísalos antes de importar.`);
  w.ok = w.errors.length === 0;
  return w;
}
