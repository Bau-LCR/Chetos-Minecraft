import { useMemo, useRef, useState } from 'react';
import { ExternalLink, FileSearch, PackagePlus, Puzzle, Search, Trash2, TriangleAlert, Upload } from 'lucide-react';
import { ConfirmDialog } from '../components/Modal';
import { Resource } from '../components/Resource';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Spinner, Tabs } from '../components/ui';
import { useAdminResource } from '../hooks/useResource';
import { analyzeExtension, checkExtensionCompat, type CompatResult, type ExtensionAnalysis } from '../lib/analyze';
import { getSoftware } from '../lib/software';
import { errMsg, formatBytes } from '../lib/util';
import type { ExtensionKind } from '../services/adminApi';
import { modrinthUrl, searchModrinth } from '../services/modrinth';
import { writeAudit } from '../services/supabase';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { ExtensionItem, ModrinthHit } from '../types';

type Tab = 'instalados' | 'analizar' | 'modrinth';
type Filter = 'all' | 'enabled' | 'disabled' | 'warn';

const COPY = {
  mods: { title: 'Mods', singular: 'mod', desc: 'Modifican el juego y se cargan con Fabric, Quilt, Forge o NeoForge. Requieren que los jugadores instalen los mods de cliente cuando corresponda.', endpoint: 'GET /v1/mods' },
  plugins: { title: 'Plugins', singular: 'plugin', desc: 'Extienden el servidor (Bukkit/Spigot/Paper). No necesitan instalación en el cliente. No son lo mismo que los mods.', endpoint: 'GET /v1/plugins' },
} as const;

const PLATFORM = new Set(['minecraft', 'java']);

/** Loaders de Modrinth aceptados por cada software (grupo OR). */
function loadersFor(kind: ExtensionKind, software: string): string[] {
  if (kind === 'plugins') return software === 'paper' ? ['paper', 'spigot', 'bukkit'] : software === 'purpur' ? ['purpur', 'paper', 'spigot', 'bukkit'] : [];
  return software === 'fabric' ? ['fabric'] : software === 'quilt' ? ['quilt', 'fabric'] : software === 'forge' ? ['forge'] : software === 'neoforge' ? ['neoforge'] : [];
}

export default function Extensions({ kind }: { kind: ExtensionKind }) {
  const copy = COPY[kind];
  const { draft } = useDraft();
  const sw = getSoftware(draft.software);
  const supported = kind === 'mods' ? sw.mods !== 'none' : sw.plugins;
  const [tab, setTab] = useState<Tab>('instalados');
  const { state, reload } = useAdminResource((api, s) => api.listExtensions(kind, s), [kind]);
  const installed = state.status === 'ready' ? state.data : null;

  return (
    <>
      <PageHeader title={copy.title} description={copy.desc} />
      {!supported && (
        <Notice level="warn" title={`${sw.name} no admite ${copy.title.toLowerCase()}`}>
          {kind === 'mods' ? 'Para usar mods necesitas Fabric, Quilt, Forge o NeoForge.' : 'Para usar plugins necesitas Paper o Purpur.'} Cambia el software en la sección Software; mientras tanto no se instalará nada automáticamente.
        </Notice>
      )}
      <Tabs<Tab> tabs={[{ id: 'instalados', label: 'Instalados' }, { id: 'analizar', label: 'Analizar y subir' }, { id: 'modrinth', label: 'Buscar en Modrinth' }]} value={tab} onChange={setTab} />

      {tab === 'instalados' && (
        <Resource state={state} reload={reload} pending={{
          title: `${copy.title} instalados`, endpoint: `${copy.endpoint} · PATCH/DELETE /v1/${kind}/{id}`,
          description: `Aquí verás cada ${copy.singular} instalado con su versión, estado, dependencias y advertencias, y podrás activarlo, desactivarlo o desinstalarlo.`,
          needs: ['API de administración conectada'],
        }}>
          {(items) => <InstalledList kind={kind} items={items} reload={reload} />}
        </Resource>
      )}
      {tab === 'analizar' && <Analyzer kind={kind} installed={installed} supported={supported} reload={reload} />}
      {tab === 'modrinth' && <ModrinthSearch kind={kind} supported={supported} />}
    </>
  );
}

function InstalledList({ kind, items, reload }: { kind: ExtensionKind; items: ExtensionItem[]; reload: () => void }) {
  const { api } = useServer();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [removing, setRemoving] = useState<ExtensionItem | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = useMemo(() => new Set(items.map((i) => (i.id ?? '').toLowerCase())), [items]);

  const list = items.filter((i) => {
    const text = `${i.name ?? ''} ${i.fileName} ${i.id}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    const missing = (i.dependencies ?? []).some((d) => d.required && (d.satisfied === false || (d.satisfied === undefined && !ids.has(d.id.toLowerCase()) && !PLATFORM.has(d.id))));
    return filter === 'all' ? true : filter === 'enabled' ? i.enabled : filter === 'disabled' ? !i.enabled : Boolean(i.warnings?.length) || missing;
  }).sort((a, b) => (a.name ?? a.fileName).localeCompare(b.name ?? b.fileName));

  async function toggle(i: ExtensionItem) {
    try { await api!.setExtensionEnabled(kind, i.id, !i.enabled); toast.success(`${i.name ?? i.fileName} ${i.enabled ? 'desactivado' : 'activado'}. Requiere reiniciar el servidor.`); void writeAudit(`${kind}.toggle`, { id: i.id }); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  }
  async function remove() {
    if (!removing) return;
    setBusy(true);
    try { await api!.removeExtension(kind, removing.id); toast.success('Desinstalado. Requiere reiniciar el servidor.'); void writeAudit(`${kind}.remove`, { id: removing.id }); setRemoving(null); reload(); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  }

  return (
    <>
      <div className="row">
        <div className="search"><Search size={16} aria-hidden /><input className="input" aria-label="Buscar" placeholder="Buscar por nombre o archivo" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="chip-row" role="group" aria-label="Filtrar">
          {([['all', 'Todos'], ['enabled', 'Activos'], ['disabled', 'Desactivados'], ['warn', 'Con advertencias']] as [Filter, string][]).map(([f, l]) => (
            <button key={f} className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{l}</button>
          ))}
        </div>
      </div>
      <Card>
        {list.length === 0 ? <EmptyState icon={<Puzzle size={22} />} title={items.length ? 'Nada coincide con el filtro' : `Aún no hay ${kind === 'mods' ? 'mods' : 'plugins'} instalados`}>Sube un archivo desde «Analizar y subir» o instala uno desde Modrinth.</EmptyState> : (
          <div>
            {list.map((i) => {
              const missing = (i.dependencies ?? []).filter((d) => d.required && (d.satisfied === false || (d.satisfied === undefined && !ids.has(d.id.toLowerCase()) && !PLATFORM.has(d.id))));
              return (
                <div className="ext-card" key={i.id}>
                  <div className="ext-icon" aria-hidden><Puzzle size={20} /></div>
                  <div className="stack-sm">
                    <div className="row" style={{ gap: 8 }}><strong>{i.name ?? i.fileName}</strong>{i.version && <span className="faint small">v{i.version}</span>}<Badge tone={i.enabled ? 'green' : 'neutral'}>{i.enabled ? 'Activo' : 'Desactivado'}</Badge>{i.loader && <Badge tone="violet">{i.loader}</Badge>}</div>
                    {i.description && <p className="muted small">{i.description}</p>}
                    <p className="faint small mono">{i.fileName}{i.sizeBytes ? ` · ${formatBytes(i.sizeBytes)}` : ''}</p>
                    {(i.dependencies?.length ?? 0) > 0 && <p className="small muted">Dependencias: {i.dependencies!.map((d) => `${d.id}${d.required ? '' : ' (opcional)'}`).join(', ')}</p>}
                    {missing.length > 0 && <p className="small issue-error"><TriangleAlert size={13} style={{ verticalAlign: '-2px' }} /> Faltan dependencias obligatorias: {missing.map((d) => d.id).join(', ')}</p>}
                    {i.warnings?.map((w) => <p key={w} className="small issue-warn">{w}</p>)}
                  </div>
                  <div className="row">
                    <Button size="sm" onClick={() => void toggle(i)}>{i.enabled ? 'Desactivar' : 'Activar'}</Button>
                    <Button size="sm" variant="danger" icon={<Trash2 size={15} />} aria-label={`Desinstalar ${i.name ?? i.fileName}`} onClick={() => setRemoving(i)} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {removing && (
        <ConfirmDialog title="Desinstalar" confirmLabel="Desinstalar" danger busy={busy} onCancel={() => setRemoving(null)} onConfirm={() => void remove()}>
          <p>Se eliminará <strong>{removing.name ?? removing.fileName}</strong> del servidor. Otros {kind === 'mods' ? 'mods' : 'plugins'} que dependan de él dejarán de funcionar. Haz un backup si no estás seguro.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function Analyzer({ kind, installed, supported, reload }: { kind: ExtensionKind; installed: ExtensionItem[] | null; supported: boolean; reload: () => void }) {
  const { draft } = useDraft();
  const { api } = useServer();
  const toast = useToast();
  const sw = getSoftware(draft.software);
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<ExtensionAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function pick(f: File) {
    setFile(f); setAnalysis(null); setBusy(true);
    setAnalysis(await analyzeExtension(f));
    setBusy(false);
  }

  const compat: CompatResult[] = analysis ? checkExtensionCompat(analysis, draft.software) : [];
  const kindMismatch = analysis && ((kind === 'mods' && analysis.kind === 'plugin') || (kind === 'plugins' && analysis.kind === 'mod'));
  const hasError = Boolean(analysis?.errors.length) || compat.some((c) => c.level === 'error') || kindMismatch || !supported;
  const ids = new Set((installed ?? []).map((i) => i.id.toLowerCase()));
  const reason = !api ? 'Pendiente de conexión: la API de administración no está configurada.' : hasError ? 'Resuelve los errores del análisis antes de subir.' : null;

  async function upload() {
    if (!api || !file) return;
    setUploading(true);
    try { await api.uploadExtension(kind, file); toast.success('Archivo subido. Se activará tras reiniciar el servidor.'); void writeAudit(`${kind}.upload`, { file: file.name }); setFile(null); setAnalysis(null); setConfirm(false); reload(); }
    catch (e) { toast.error(errMsg(e)); }
    setUploading(false);
  }

  return (
    <Card title="Analizar un archivo antes de subirlo" subtitle="El análisis ocurre en tu navegador: el archivo no se envía a ningún sitio hasta que decidas subirlo.">
      <div className="dropzone">
        <input ref={inputRef} type="file" accept=".jar" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ''; }} />
        <Button icon={<FileSearch size={16} />} onClick={() => inputRef.current?.click()}>Elegir archivo .jar</Button>
        <span className="small muted">Se leen los metadatos (fabric.mod.json, mods.toml, plugin.yml…) y se comprueba la compatibilidad con <strong>{sw.name}</strong>.</span>
      </div>
      {busy && <Spinner label="Analizando archivo…" />}
      {analysis && (
        <div className="analysis">
          <div className="row" style={{ gap: 8 }}><strong>{analysis.name ?? analysis.fileName}</strong>{analysis.version && <span className="faint small">v{analysis.version}</span>}<Badge tone={analysis.kind === 'unknown' ? 'red' : 'violet'}>{analysis.kind === 'mod' ? 'Mod' : analysis.kind === 'plugin' ? 'Plugin' : analysis.kind === 'proxy-plugin' ? 'Plugin de proxy' : 'Desconocido'}</Badge>{analysis.loaders.map((l) => <Badge key={l}>{l}</Badge>)}</div>
          <dl className="kv"><dt>Archivo</dt><dd>{analysis.fileName} · {formatBytes(analysis.sizeBytes)}</dd>{analysis.id && <><dt>Identificador</dt><dd>{analysis.id}</dd></>}{analysis.description && <><dt>Descripción</dt><dd>{analysis.description}</dd></>}</dl>
          {analysis.deps.length > 0 && (
            <div className="small"><strong>Dependencias declaradas</strong>
              <ul className="plain-list">{analysis.deps.map((d) => {
                const known = installed ? ids.has(d.id.toLowerCase()) : undefined;
                return <li key={d.id}>{d.id}{d.required ? '' : ' (opcional)'} — {known === undefined ? 'no verificable sin la API conectada' : known ? <span style={{ color: 'var(--green-strong)' }}>ya instalada</span> : <span className="issue-warn">no instalada</span>}</li>;
              })}</ul>
            </div>
          )}
          {kindMismatch && <Notice level="error">Este archivo es un {analysis.kind === 'plugin' ? 'plugin' : 'mod'}, pero estás en la sección de {kind === 'mods' ? 'mods' : 'plugins'}. Los plugins y los mods no son intercambiables.</Notice>}
          {analysis.errors.map((m) => <Notice key={m} level="error">{m}</Notice>)}
          {analysis.warnings.map((m) => <Notice key={m} level="warn">{m}</Notice>)}
          {compat.map((c) => <Notice key={c.message} level={c.level === 'ok' ? 'success' : c.level}>{c.message}</Notice>)}
          {reason && <Notice level="info">{reason}</Notice>}
          <div className="row"><Button variant="primary" icon={<Upload size={16} />} disabled={Boolean(reason)} onClick={() => setConfirm(true)}>Subir al servidor…</Button></div>
        </div>
      )}
      {confirm && file && (
        <ConfirmDialog title="Subir al servidor" confirmLabel="Subir" busy={uploading} onCancel={() => setConfirm(false)} onConfirm={() => void upload()}>
          <p>Se subirá <strong>{file.name}</strong> a la carpeta de {kind} del servidor. La API volverá a validar el archivo. Los cambios se aplican al reiniciar.</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

function ModrinthSearch({ kind, supported }: { kind: ExtensionKind; supported: boolean }) {
  const { draft } = useDraft();
  const { api } = useServer();
  const toast = useToast();
  const sw = getSoftware(draft.software);
  const loaders = loadersFor(kind, draft.software);
  const [q, setQ] = useState('');
  const [filtered, setFiltered] = useState(true);
  const [hits, setHits] = useState<ModrinthHit[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [installing, setInstalling] = useState<ModrinthHit | null>(null);
  const [busy, setBusy] = useState(false);

  async function search() {
    setLoading(true); setError(undefined);
    try {
      const r = await searchModrinth({ query: q.trim(), kind, loaders: filtered ? loaders : undefined, gameVersion: filtered && draft.mcVersion ? draft.mcVersion : undefined });
      setHits(r.hits); setTotal(r.total);
    } catch (e) { setError(errMsg(e)); }
    setLoading(false);
  }

  async function install() {
    if (!api || !installing) return;
    setBusy(true);
    try {
      await api.installFromModrinth(kind, { projectId: installing.project_id, loader: loaders[0], gameVersion: draft.mcVersion || undefined });
      toast.success(`La API instalará «${installing.title}» verificando su compatibilidad y su hash.`);
      void writeAudit(`${kind}.install`, { project: installing.slug });
      setInstalling(null);
    } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  }

  return (
    <Card title="Catálogo de Modrinth" subtitle="Se consulta la API pública oficial de Modrinth solo cuando pulsas «Buscar». Los resultados son reales; no hay catálogo local.">
      {!supported && <Notice level="warn">El software elegido ({sw.name}) no admite {kind}. Puedes explorar, pero no instalar.</Notice>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <div className="search"><Search size={16} aria-hidden /><input className="input" aria-label="Buscar en Modrinth" placeholder={`Buscar ${kind === 'mods' ? 'mods' : 'plugins'}`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Button type="submit" variant="primary" loading={loading}>Buscar</Button>
      </form>
      <label className="row small muted"><input type="checkbox" checked={filtered} onChange={(e) => setFiltered(e.target.checked)} /> Filtrar por mi software ({sw.name}{draft.mcVersion ? ` · ${draft.mcVersion}` : ', sin versión elegida'})</label>
      {error && <Notice level="error" title="No se pudo consultar Modrinth">{error}</Notice>}
      {hits && hits.length === 0 && <EmptyState icon={<Search size={22} />} title="Sin resultados">Prueba con otros términos o desactiva el filtro.</EmptyState>}
      {hits && hits.length > 0 && (
        <div>
          <p className="small muted">{total} resultados (mostrando {hits.length})</p>
          {hits.map((h) => (
            <div className="ext-card" key={h.project_id}>
              {h.icon_url ? <img className="ext-icon" src={h.icon_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <div className="ext-icon"><Puzzle size={20} /></div>}
              <div className="stack-sm">
                <div className="row" style={{ gap: 8 }}><strong>{h.title}</strong><span className="faint small">de {h.author}</span></div>
                <p className="muted small">{h.description}</p>
                <div className="row" style={{ gap: 6 }}>{h.categories.slice(0, 5).map((c) => <Badge key={c}>{c}</Badge>)}<span className="faint small">{h.downloads.toLocaleString('es')} descargas</span></div>
              </div>
              <div className="row">
                <a className="btn btn-ghost btn-sm" href={modrinthUrl(h)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />Ver</a>
                <Button size="sm" icon={<PackagePlus size={15} />} disabled={!api || !supported} title={!api ? 'Pendiente de conexión con la API' : undefined} onClick={() => setInstalling(h)}>Instalar</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {!api && <p className="small faint">«Instalar» requiere la API de administración: ella descarga el archivo desde Modrinth y verifica su hash. El panel nunca descarga ni envía archivos de origen desconocido.</p>}
      {installing && (
        <ConfirmDialog title="Instalar desde Modrinth" confirmLabel="Instalar" busy={busy} onCancel={() => setInstalling(null)} onConfirm={() => void install()}>
          <p>Se pedirá a la API instalar <strong>{installing.title}</strong> para {sw.name}{draft.mcVersion ? ` ${draft.mcVersion}` : ''}. La API elegirá una versión compatible y rechazará la instalación si no encuentra ninguna. No se instalan dependencias ni versiones incompatibles automáticamente.</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}
