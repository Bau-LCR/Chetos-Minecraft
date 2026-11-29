/* Modelos compartidos entre el panel y el contrato de la API de administración (ver docs/API_ADMINISTRACION.md). */

export type SoftwareId = 'vanilla' | 'paper' | 'purpur' | 'fabric' | 'forge' | 'neoforge' | 'quilt';
export type Difficulty = 'peaceful' | 'easy' | 'normal' | 'hard';
export type Gamemode = 'survival' | 'creative' | 'adventure' | 'spectator';

export interface RestartSchedule {
  enabled: boolean;
  /** Horas "HH:MM" en la zona horaria del servidor. */
  times: string[];
  /** Avisos previos en minutos (por ejemplo 10, 5, 1). */
  warnMinutes: number[];
  saveBeforeRestart: boolean;
}

export interface RecoveryPolicy {
  autoRecover: boolean;
  /** Intentos máximos seguidos: acotado a 1-5, nunca reinicios infinitos. */
  maxAttempts: number;
  cooldownMinutes: number;
}

/** Configuración deseada (borrador). Vive en el navegador hasta que se aplica mediante la API. */
export interface ServerDraft {
  name: string;
  description: string;
  mcVersion: string;
  software: SoftwareId;
  motd: string;
  maxPlayers: number;
  difficulty: Difficulty;
  gamemode: Gamemode;
  forceGamemode: boolean;
  hardcore: boolean;
  pvp: boolean;
  allowFlight: boolean;
  enableCommandBlock: boolean;
  whitelist: boolean;
  enforceWhitelist: boolean;
  onlineMode: boolean;
  enforceSecureProfile: boolean;
  opPermissionLevel: number;
  spawnProtection: number;
  viewDistance: number;
  simulationDistance: number;
  spawnMonsters: boolean;
  spawnAnimals: boolean;
  spawnNpcs: boolean;
  allowNether: boolean;
  generateStructures: boolean;
  entityBroadcastRange: number;
  levelName: string;
  levelSeed: string;
  levelType: string;
  maxWorldSize: number;
  maxTickTime: number;
  networkCompression: number;
  playerIdleTimeout: number;
  serverPort: number;
  resourcePackUrl: string;
  resourcePackSha1: string;
  resourcePackRequired: boolean;
  resourcePackPrompt: string;
  ramMb: number;
  schedule: RestartSchedule;
  recovery: RecoveryPolicy;
}

export type IssueLevel = 'error' | 'warn' | 'info';
export interface Issue {
  field: string;
  level: IssueLevel;
  message: string;
}

/* ---------- Modelos devueltos por la API de administración ---------- */

export type ServerState = 'offline' | 'starting' | 'online' | 'stopping' | 'restarting' | 'error';

export interface ServerEvent {
  id: string;
  at: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface ServerStatus {
  state: ServerState;
  mcVersion?: string;
  software?: string;
  softwareVersion?: string;
  address?: string;
  players?: { online: number; max: number; names?: string[] };
  uptimeSeconds?: number;
  ram?: { allocatedMb: number; usedMb?: number };
  cpuPercent?: number;
  world?: { name: string; seed?: string; sizeMb?: number; type?: string };
  events?: ServerEvent[];
  errors?: ServerEvent[];
  /** El backend solo debe declararlo `true` si implementa el cierre forzado de forma segura. */
  killSupported?: boolean;
  checkedAt?: string;
}

export interface HostInfo {
  os?: string;
  arch?: string;
  cpuCount?: number;
  totalMemoryMb: number;
  availableMemoryMb?: number;
  /** Máximo que el backend permite asignar a Minecraft (deja margen para el sistema). */
  maxServerRamMb: number;
  javaVersion?: string;
  diskTotalMb?: number;
  diskFreeMb?: number;
  backupQuotaMb?: number;
}

export interface Dependency {
  id: string;
  required: boolean;
  satisfied?: boolean;
}

export interface ExtensionItem {
  id: string;
  fileName: string;
  name?: string;
  version?: string;
  description?: string;
  enabled: boolean;
  loader?: string;
  dependencies?: Dependency[];
  warnings?: string[];
  sizeBytes?: number;
}

export interface PlayerRecord {
  uuid?: string;
  name: string;
  online: boolean;
  op: boolean;
  opLevel?: number;
  whitelisted: boolean;
  banned: boolean;
  banReason?: string;
  lastSeen?: string;
  history?: { at: string; action: string; by?: string }[];
}

export interface WorldInfo {
  id: string;
  name: string;
  active: boolean;
  seed?: string;
  sizeMb?: number;
  type?: string;
  lastModified?: string;
}

export interface FileEntry {
  name: string;
  path: string;
  type: 'file' | 'dir';
  sizeBytes?: number;
  modifiedAt?: string;
}

export interface BackupInfo {
  id: string;
  name: string;
  createdAt: string;
  sizeBytes: number;
  status: 'creating' | 'ready' | 'failed' | 'restoring';
}

export interface ModrinthHit {
  project_id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  categories: string[];
  downloads: number;
  icon_url?: string | null;
  project_type: string;
  versions: string[];
}
