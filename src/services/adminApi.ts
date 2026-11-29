import type {
  BackupInfo, ExtensionItem, FileEntry, HostInfo, PlayerRecord, RecoveryPolicy, RestartSchedule, ServerStatus, WorldInfo,
} from '../types';

export class AdminApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export type LifecycleAction = 'start' | 'stop' | 'restart' | 'kill';
export type ExtensionKind = 'mods' | 'plugins';
export type PlayerAction = 'whitelist-add' | 'whitelist-remove' | 'op' | 'deop' | 'kick' | 'ban' | 'unban';

interface ReqOpts {
  query?: Record<string, string | undefined>;
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
}

/**
 * Cliente de la API de administración. Contrato completo en docs/API_ADMINISTRACION.md.
 * El navegador nunca recibe credenciales de la máquina: solo habla con esta API mediante HTTPS y un token de sesión.
 */
export class AdminApi {
  private base: string;
  constructor(baseUrl: string, private getToken: () => Promise<string | undefined>) {
    this.base = baseUrl.replace(/\/+$/, '');
  }

  private async fetchRaw(method: string, path: string, opts: ReqOpts = {}): Promise<Response> {
    const url = new URL(this.base + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, v);
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = await this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (opts.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.json);
    } else if (opts.form) body = opts.form;
    let res: Response;
    try {
      res = await fetch(url, { method, headers, body, signal: opts.signal, credentials: 'omit' });
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      throw new AdminApiError('No se pudo contactar con la API de administración (red, CORS o certificado).');
    }
    if (!res.ok) {
      let msg = `La API respondió con el estado ${res.status}.`;
      try {
        const j = (await res.json()) as { error?: { message?: string } };
        if (j?.error?.message) msg = j.error.message;
      } catch { /* cuerpo no JSON */ }
      throw new AdminApiError(msg, res.status);
    }
    return res;
  }

  private async req<T>(method: string, path: string, opts?: ReqOpts): Promise<T> {
    const res = await this.fetchRaw(method, path, opts);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  /** Descarga un archivo (con cabecera Authorization) y lo guarda mediante el navegador. */
  async download(path: string, query: Record<string, string>, filename: string) {
    const res = await this.fetchRaw('GET', path, { query });
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  health = (signal?: AbortSignal) => this.req<{ ok: boolean; version?: string; apiVersion?: string }>('GET', '/v1/health', { signal });
  status = (signal?: AbortSignal) => this.req<ServerStatus>('GET', '/v1/server/status', { signal });
  action = (a: LifecycleAction) => this.req<void>('POST', `/v1/server/${a}`);
  host = (signal?: AbortSignal) => this.req<HostInfo>('GET', '/v1/host', { signal });

  getConfig = (signal?: AbortSignal) =>
    this.req<{ properties: Record<string, string>; software?: string; mcVersion?: string; ramMb?: number }>('GET', '/v1/server/config', { signal });
  applyConfig = (payload: {
    properties: Record<string, string>; software: string; mcVersion: string; ramMb: number; applyMode: 'on-next-restart' | 'restart-now';
  }) => this.req<{ restartRequired?: boolean }>('PUT', '/v1/server/config', { json: payload });
  applyLifecycle = (payload: { schedule: RestartSchedule; recovery: RecoveryPolicy }) => this.req<void>('PUT', '/v1/server/lifecycle', { json: payload });
  getLifecycle = (signal?: AbortSignal) => this.req<{ schedule: RestartSchedule; recovery: RecoveryPolicy }>('GET', '/v1/server/lifecycle', { signal });

  catalogVersions = (software: string, signal?: AbortSignal) =>
    this.req<{ versions: string[] }>('GET', `/v1/catalog/${encodeURIComponent(software)}/versions`, { signal });

  listExtensions = (kind: ExtensionKind, signal?: AbortSignal) => this.req<ExtensionItem[]>('GET', `/v1/${kind}`, { signal });
  uploadExtension = (kind: ExtensionKind, file: File) => {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.req<ExtensionItem>('POST', `/v1/${kind}`, { form });
  };
  setExtensionEnabled = (kind: ExtensionKind, id: string, enabled: boolean) => this.req<void>('PATCH', `/v1/${kind}/${encodeURIComponent(id)}`, { json: { enabled } });
  removeExtension = (kind: ExtensionKind, id: string) => this.req<void>('DELETE', `/v1/${kind}/${encodeURIComponent(id)}`);
  /** El backend resuelve la versión, descarga desde Modrinth y verifica el hash. El panel nunca envía URLs de descarga. */
  installFromModrinth = (kind: ExtensionKind, p: { projectId: string; loader?: string; gameVersion?: string }) =>
    this.req<ExtensionItem>('POST', `/v1/${kind}/install`, { json: { source: 'modrinth', ...p } });

  players = (signal?: AbortSignal) => this.req<PlayerRecord[]>('GET', '/v1/players', { signal });
  playerAction = (name: string, action: PlayerAction, reason?: string) =>
    this.req<void>('POST', `/v1/players/${encodeURIComponent(name)}/${action}`, { json: reason ? { reason } : {} });

  consoleTicket = () => this.req<{ url: string; ticket: string }>('POST', '/v1/console/ticket');
  consoleHistory = (lines: number, signal?: AbortSignal) => this.req<{ lines: string[] }>('GET', '/v1/console/history', { query: { lines: String(lines) }, signal });
  sendCommand = (command: string) => this.req<void>('POST', '/v1/console/command', { json: { command } });

  worlds = (signal?: AbortSignal) => this.req<WorldInfo[]>('GET', '/v1/worlds', { signal });
  importWorld = (file: File, name: string) => {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('name', name);
    return this.req<WorldInfo>('POST', '/v1/worlds/import', { form });
  };
  deleteWorld = (id: string) => this.req<void>('DELETE', `/v1/worlds/${encodeURIComponent(id)}`);
  downloadWorld = (id: string, name: string) => this.download(`/v1/worlds/${encodeURIComponent(id)}/download`, {}, `${name}.zip`);

  listFiles = (path: string, signal?: AbortSignal) => this.req<FileEntry[]>('GET', '/v1/files', { query: { path }, signal });
  readFile = (path: string) => this.req<{ content: string }>('GET', '/v1/files/content', { query: { path } });
  writeFile = (path: string, content: string) => this.req<void>('PUT', '/v1/files/content', { json: { path, content } });
  uploadFile = (dir: string, file: File) => {
    const form = new FormData();
    form.append('path', dir);
    form.append('file', file, file.name);
    return this.req<void>('POST', '/v1/files/upload', { form });
  };
  mkdir = (path: string) => this.req<void>('POST', '/v1/files/mkdir', { json: { path } });
  rename = (from: string, to: string) => this.req<void>('POST', '/v1/files/rename', { json: { from, to } });
  deleteFile = (path: string) => this.req<void>('DELETE', '/v1/files', { query: { path } });
  downloadFile = (path: string, name: string) => this.download('/v1/files/download', { path }, name);

  backups = (signal?: AbortSignal) => this.req<BackupInfo[]>('GET', '/v1/backups', { signal });
  createBackup = (name?: string) => this.req<BackupInfo>('POST', '/v1/backups', { json: { name } });
  deleteBackup = (id: string) => this.req<void>('DELETE', `/v1/backups/${encodeURIComponent(id)}`);
  restoreBackup = (id: string) => this.req<void>('POST', `/v1/backups/${encodeURIComponent(id)}/restore`);
  downloadBackup = (id: string, name: string) => this.download(`/v1/backups/${encodeURIComponent(id)}/download`, {}, `${name}.zip`);
}
