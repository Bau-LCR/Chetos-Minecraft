import type { Issue, ServerDraft } from '../types';

export const DIFFICULTIES = ['peaceful', 'easy', 'normal', 'hard'] as const;
export const GAMEMODES = ['survival', 'creative', 'adventure', 'spectator'] as const;
export const LEVEL_TYPES = ['minecraft:normal', 'minecraft:flat', 'minecraft:large_biomes', 'minecraft:amplified'] as const;

export const DEFAULT_DRAFT: ServerDraft = {
  name: 'Chetos Minecraft',
  description: '',
  mcVersion: '',
  software: 'paper',
  motd: 'Servidor privado de Chetos',
  maxPlayers: 10,
  difficulty: 'normal',
  gamemode: 'survival',
  forceGamemode: false,
  hardcore: false,
  pvp: true,
  allowFlight: false,
  enableCommandBlock: false,
  whitelist: true,
  enforceWhitelist: true,
  onlineMode: true,
  enforceSecureProfile: true,
  opPermissionLevel: 4,
  spawnProtection: 16,
  viewDistance: 10,
  simulationDistance: 10,
  spawnMonsters: true,
  spawnAnimals: true,
  spawnNpcs: true,
  allowNether: true,
  generateStructures: true,
  entityBroadcastRange: 100,
  levelName: 'world',
  levelSeed: '',
  levelType: 'minecraft:normal',
  maxWorldSize: 29999984,
  maxTickTime: 60000,
  networkCompression: 256,
  playerIdleTimeout: 0,
  serverPort: 25565,
  resourcePackUrl: '',
  resourcePackSha1: '',
  resourcePackRequired: false,
  resourcePackPrompt: '',
  ramMb: 2048,
  schedule: { enabled: false, times: ['05:00'], warnMinutes: [10, 5, 1], saveBeforeRestart: true },
  recovery: { autoRecover: false, maxAttempts: 3, cooldownMinutes: 5 },
};

type Primitive = 'string' | 'int' | 'bool';
interface PropDef {
  key: string;
  field: keyof ServerDraft;
  type: Primitive;
  enumValues?: readonly string[];
}

/** Tabla de propiedades de server.properties que este panel sabe generar. Para añadir una, basta una línea. */
export const PROPS: PropDef[] = [
  { key: 'motd', field: 'motd', type: 'string' },
  { key: 'max-players', field: 'maxPlayers', type: 'int' },
  { key: 'difficulty', field: 'difficulty', type: 'string', enumValues: DIFFICULTIES },
  { key: 'gamemode', field: 'gamemode', type: 'string', enumValues: GAMEMODES },
  { key: 'force-gamemode', field: 'forceGamemode', type: 'bool' },
  { key: 'hardcore', field: 'hardcore', type: 'bool' },
  { key: 'pvp', field: 'pvp', type: 'bool' },
  { key: 'allow-flight', field: 'allowFlight', type: 'bool' },
  { key: 'enable-command-block', field: 'enableCommandBlock', type: 'bool' },
  { key: 'white-list', field: 'whitelist', type: 'bool' },
  { key: 'enforce-whitelist', field: 'enforceWhitelist', type: 'bool' },
  { key: 'online-mode', field: 'onlineMode', type: 'bool' },
  { key: 'enforce-secure-profile', field: 'enforceSecureProfile', type: 'bool' },
  { key: 'op-permission-level', field: 'opPermissionLevel', type: 'int' },
  { key: 'spawn-protection', field: 'spawnProtection', type: 'int' },
  { key: 'view-distance', field: 'viewDistance', type: 'int' },
  { key: 'simulation-distance', field: 'simulationDistance', type: 'int' },
  { key: 'spawn-monsters', field: 'spawnMonsters', type: 'bool' },
  { key: 'spawn-animals', field: 'spawnAnimals', type: 'bool' },
  { key: 'spawn-npcs', field: 'spawnNpcs', type: 'bool' },
  { key: 'allow-nether', field: 'allowNether', type: 'bool' },
  { key: 'generate-structures', field: 'generateStructures', type: 'bool' },
  { key: 'entity-broadcast-range-percentage', field: 'entityBroadcastRange', type: 'int' },
  { key: 'level-name', field: 'levelName', type: 'string' },
  { key: 'level-seed', field: 'levelSeed', type: 'string' },
  { key: 'level-type', field: 'levelType', type: 'string', enumValues: LEVEL_TYPES },
  { key: 'max-world-size', field: 'maxWorldSize', type: 'int' },
  { key: 'max-tick-time', field: 'maxTickTime', type: 'int' },
  { key: 'network-compression-threshold', field: 'networkCompression', type: 'int' },
  { key: 'player-idle-timeout', field: 'playerIdleTimeout', type: 'int' },
  { key: 'server-port', field: 'serverPort', type: 'int' },
  { key: 'resource-pack', field: 'resourcePackUrl', type: 'string' },
  { key: 'resource-pack-sha1', field: 'resourcePackSha1', type: 'string' },
  { key: 'require-resource-pack', field: 'resourcePackRequired', type: 'bool' },
  { key: 'resource-pack-prompt', field: 'resourcePackPrompt', type: 'string' },
];

/** El panel usa "&" para códigos de color; Minecraft usa "§". */
export const motdToGame = (s: string) => s.replace(/&([0-9a-fk-orA-FK-OR])/g, '§$1');
export const motdFromGame = (s: string) => s.replace(/§/g, '&');
export const motdVisibleLength = (s: string) => s.replace(/&[0-9a-fk-orA-FK-OR]/g, '').length;

function rawValue(d: ServerDraft, def: PropDef): string {
  const v = d[def.field];
  if (def.field === 'motd' || def.field === 'resourcePackPrompt') return motdToGame(String(v));
  if (def.type === 'bool') return v ? 'true' : 'false';
  return String(v);
}

/** Pares clave/valor sin escapar, tal como se envían a la API. */
export function draftToProperties(d: ServerDraft): Record<string, string> {
  const out: Record<string, string> = {};
  for (const def of PROPS) out[def.key] = rawValue(d, def);
  return out;
}

export function escapeProp(v: string): string {
  let out = '';
  for (const ch of v) {
    const c = ch.codePointAt(0)!;
    if (ch === '\\') out += '\\\\';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (c < 0x20 || c > 0x7e) {
      for (let i = 0; i < ch.length; i++) out += '\\u' + ch.charCodeAt(i).toString(16).padStart(4, '0');
    } else out += ch;
  }
  return out.replace(/^ /, '\\ ');
}

export function unescapeProp(v: string): string {
  return v.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_m, g: string) => {
    if (g.length === 5) return String.fromCharCode(parseInt(g.slice(1), 16));
    if (g === 'n') return '\n';
    if (g === 't') return '\t';
    if (g === 'r') return '\r';
    return g;
  });
}

export function serializeServerProperties(d: ServerDraft): string {
  const lines = ['#Minecraft server properties', '#Generado por Chetos Minecraft (borrador). Revisa los valores antes de aplicarlos.'];
  for (const [k, v] of Object.entries(draftToProperties(d))) lines.push(`${k}=${escapeProp(v)}`);
  return lines.join('\n') + '\n';
}

export function parseProperties(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.replace(/^\s+/, '');
    if (!t || t.startsWith('#') || t.startsWith('!')) continue;
    const m = /^((?:\\.|[^=:\\])+?)\s*[=:]\s*(.*)$/.exec(t);
    if (!m) continue;
    out[unescapeProp(m[1].trim())] = unescapeProp(m[2]);
  }
  return out;
}

/** Aplica propiedades (de un server.properties o de la API) sobre un borrador, ignorando valores inválidos. */
export function draftFromProperties(base: ServerDraft, props: Record<string, string>) {
  const next: Record<string, unknown> = { ...base };
  const applied: string[] = [];
  const skipped: string[] = [];
  for (const def of PROPS) {
    if (!(def.key in props)) continue;
    const raw = props[def.key];
    let value: unknown;
    if (def.type === 'bool') {
      if (raw !== 'true' && raw !== 'false') { skipped.push(def.key); continue; }
      value = raw === 'true';
    } else if (def.type === 'int') {
      const n = Number(raw);
      if (raw.trim() === '' || !Number.isInteger(n)) { skipped.push(def.key); continue; }
      value = n;
    } else {
      if (def.enumValues && !def.enumValues.includes(raw)) { skipped.push(def.key); continue; }
      value = def.field === 'motd' || def.field === 'resourcePackPrompt' ? motdFromGame(raw) : raw;
    }
    next[def.field] = value;
    applied.push(def.key);
  }
  return { draft: next as unknown as ServerDraft, applied, skipped };
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

export function validateDraft(d: ServerDraft): Issue[] {
  const out: Issue[] = [];
  const add = (field: string, level: Issue['level'], message: string) => out.push({ field, level, message });
  const range = (field: keyof ServerDraft, label: string, min: number, max: number) => {
    const v = d[field];
    if (!isInt(v) || v < min || v > max) add(field, 'error', `${label} debe ser un entero entre ${min} y ${max}.`);
  };

  if (!d.name.trim()) add('name', 'error', 'El nombre del servidor es obligatorio.');
  else if (d.name.length > 60) add('name', 'error', 'El nombre admite hasta 60 caracteres.');
  if (!d.mcVersion) add('mcVersion', 'warn', 'Aún no elegiste una versión de Minecraft (sección Software).');
  else if (!/^\d+(\.\d+){1,2}$/.test(d.mcVersion)) add('mcVersion', 'error', 'La versión no tiene un formato válido (por ejemplo 1.21.1).');
  if (motdVisibleLength(d.motd) > 59) add('motd', 'warn', 'El MOTD supera ~59 caracteres visibles y el cliente podría recortarlo.');
  range('maxPlayers', 'El límite de jugadores', 1, 1000);
  range('viewDistance', 'La distancia de renderizado', 3, 32);
  range('simulationDistance', 'La distancia de simulación', 3, 32);
  range('spawnProtection', 'La protección de spawn', 0, 256);
  range('opPermissionLevel', 'El nivel de permisos OP', 0, 4);
  range('entityBroadcastRange', 'El rango de entidades (%)', 10, 1000);
  range('maxWorldSize', 'El tamaño máximo del mundo', 1, 29999984);
  range('serverPort', 'El puerto', 1024, 65535);
  range('playerIdleTimeout', 'El tiempo de inactividad', 0, 100000);
  if (!isInt(d.maxTickTime) || d.maxTickTime < -1) add('maxTickTime', 'error', 'max-tick-time debe ser -1 (desactivado) o un entero positivo.');
  if (!isInt(d.networkCompression) || d.networkCompression < -1) add('networkCompression', 'error', 'La compresión debe ser -1 (desactivada) o un entero positivo.');
  if (!/^[A-Za-z0-9_\-. ]{1,64}$/.test(d.levelName) || d.levelName === '.' || d.levelName === '..')
    add('levelName', 'error', 'El nombre de carpeta del mundo solo admite letras, números, espacios, "_", "-" y "." (máx. 64).');
  if (d.viewDistance > 16) add('viewDistance', 'warn', 'Distancias de renderizado altas aumentan mucho el uso de RAM y CPU.');
  if (d.maxTickTime === -1) add('maxTickTime', 'warn', 'Con -1 se desactiva el vigilante que cierra el servidor si se cuelga.');

  if (!d.onlineMode)
    add('onlineMode', 'warn', 'Con online-mode desactivado cualquiera puede entrar con el nombre de otro jugador. Úsalo solo si entiendes el riesgo.');
  if (!d.onlineMode && !d.whitelist)
    add('whitelist', 'warn', 'Sin autenticación oficial y sin whitelist, el servidor queda abierto a suplantaciones.');
  if (d.enforceWhitelist && !d.whitelist) add('enforceWhitelist', 'info', 'enforce-whitelist solo tiene efecto si la whitelist está activada.');
  if (d.hardcore && d.difficulty !== 'hard') add('difficulty', 'info', 'En modo hardcore el juego fuerza la dificultad "difícil".');

  const url = d.resourcePackUrl.trim();
  if (url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') add('resourcePackUrl', 'error', 'La URL debe empezar por https:// (o http://).');
      else if (u.protocol === 'http:') add('resourcePackUrl', 'warn', 'Se recomienda HTTPS para el resource pack.');
    } catch {
      add('resourcePackUrl', 'error', 'La URL del resource pack no es válida.');
    }
    if (url.length > 255) add('resourcePackUrl', 'warn', 'Algunas versiones limitan la URL a 255 caracteres.');
    if (!d.resourcePackSha1) add('resourcePackSha1', 'warn', 'Sin hash SHA-1 los clientes no pueden verificar ni cachear el pack correctamente.');
  } else if (d.resourcePackRequired) add('resourcePackUrl', 'error', 'No puedes exigir un resource pack sin indicar su URL.');
  if (d.resourcePackSha1 && !/^[0-9a-f]{40}$/i.test(d.resourcePackSha1)) add('resourcePackSha1', 'error', 'El hash SHA-1 debe tener 40 caracteres hexadecimales.');

  if (!isInt(d.ramMb) || d.ramMb < 512) add('ramMb', 'error', 'La RAM asignada debe ser un entero de al menos 512 MB.');
  else if (d.ramMb < 1024) add('ramMb', 'warn', 'Menos de 1 GB suele ser insuficiente incluso para Vanilla con varios jugadores.');

  if (d.schedule.enabled) {
    if (d.schedule.times.length === 0) add('schedule', 'error', 'Añade al menos una hora para el reinicio programado.');
    if (d.schedule.times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) add('schedule', 'error', 'Las horas deben tener formato HH:MM.');
  }
  if (!isInt(d.recovery.maxAttempts) || d.recovery.maxAttempts < 1 || d.recovery.maxAttempts > 5)
    add('recovery', 'error', 'Los intentos de recuperación deben estar entre 1 y 5 (no se permiten reinicios infinitos).');
  return out;
}

export const hasErrors = (issues: Issue[]) => issues.some((i) => i.level === 'error');
export const issuesFor = (issues: Issue[], field: string) => issues.filter((i) => i.field === field);
