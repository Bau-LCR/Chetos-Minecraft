import { useRef, useState } from 'react';
import { Download, FileSearch, Globe, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from '../components/Modal';
import { Resource } from '../components/Resource';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Spinner, TextInput } from '../components/ui';
import { useAdminResource } from '../hooks/useResource';
import { analyzeWorld, type WorldAnalysis } from '../lib/analyze';
import { errMsg, formatBytes, formatDate, formatMb } from '../lib/util';
import { writeAudit } from '../services/supabase';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { WorldInfo } from '../types';

const NAME_RE = /^[A-Za-z0-9_\-. ]{1,64}$/;

export default function Worlds() {
  const { state, reload } = useAdminResource((api, s) => api.worlds(s));
  const { status } = useServer();
  const { draft } = useDraft();
  return (
    <>
      <PageHeader title="Mundos" description="Mundo activo, importación validada, descarga y eliminación con confirmación." />
      <Card title="Mundo activo">
        {status?.world ? (
          <dl className="kv"><dt>Nombre</dt><dd>{status.world.name}</dd><dt>Semilla</dt><dd>{status.world.seed ?? '—'}</dd><dt>Tipo</dt><dd>{status.world.type ?? '—'}</dd><dt>Tamaño</dt><dd>{formatMb(status.world.sizeMb)}</dd></dl>
        ) : <p className="muted small">Sin información real del mundo (requiere la API conectada). Carpeta configurada en el borrador: <code>{draft.levelName}</code>. Se cambia en Configuración → Mundo y spawn.</p>}
      </Card>
      <Importer reload={reload} />
      <Card title="Mundos del servidor">
        <Resource state={state} reload={reload} pending={{
          title: 'Mundos', endpoint: 'GET /v1/worlds · POST /v1/worlds/import · GET /v1/worlds/{id}/download',
          description: 'Listará los mundos del servidor con su tamaño y estado, y permitirá descargarlos o eliminarlos.', needs: ['API de administración conectada'],
        }}>
          {(worlds) => <WorldList worlds={worlds} reload={reload} />}
        </Resource>
      </Card>
    </>
  );
}

function Importer({ reload }: { reload: () => void }) {
  const { api } = useServer();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [a, setA] = useState<WorldAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function pick(f: File) {
    setFile(f); setA(null); setBusy(true);
    const r = await analyzeWorld(f);
    setA(r); setName((r.rootFolder ?? f.name.replace(/\.zip$/i, '')).replace(/[^A-Za-z0-9_\-. ]/g, '_').slice(0, 64));
    setBusy(false);
  }

  const nameBad = !NAME_RE.test(name) || name === '.' || name === '..';
  const reason = !api ? 'Pendiente de conexión: la API de administración no está configurada.' : !a?.ok ? 'El paquete no superó la validación.' : nameBad ? 'Indica un nombre de carpeta válido.' : null;

  async function upload() {
    if (!api || !file) return;
    setUploading(true);
    try { await api.importWorld(file, name); toast.success('Mundo enviado. La API lo validará y lo importará sin sobrescribir mundos existentes.'); void writeAudit('world.import', { name }); setFile(null); setA(null); setConfirm(false); reload(); }
    catch (e) { toast.error(errMsg(e)); }
    setUploading(false);
  }

  return (
    <Card title="Importar un mundo" subtitle="Valida el paquete en tu navegador antes de enviarlo. Importar nunca reemplaza un mundo existente.">
      <div className="dropzone">
        <input ref={ref} type="file" accept=".zip" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ''; }} />
        <Button icon={<FileSearch size={16} />} onClick={() => ref.current?.click()}>Elegir mundo (.zip)</Button>
        <span className="small muted">El ZIP debe contener <code>level.dat</code> en la raíz o dentro de una única carpeta.</span>
      </div>
      {busy && <Spinner label="Validando paquete…" />}
      {a && (
        <div className="analysis">
          <div className="row" style={{ gap: 8 }}><strong>{a.fileName}</strong><span className="faint small">{formatBytes(a.sizeBytes)} · {a.entryCount} entradas · {formatBytes(a.uncompressedBytes)} descomprimido</span><Badge tone={a.ok ? 'green' : 'red'}>{a.ok ? 'Válido' : 'No válido'}</Badge></div>
          {a.hasLevelDat && <div className="row" style={{ gap: 6 }}><Badge tone="green">level.dat</Badge>{a.hasRegion && <Badge tone="green">Regiones</Badge>}{a.hasNether && <Badge>Nether</Badge>}{a.hasEnd && <Badge>End</Badge>}{a.hasDatapacks && <Badge>Datapacks</Badge>}{a.rootFolder && <Badge>Carpeta: {a.rootFolder}</Badge>}</div>}
          {a.errors.map((m) => <Notice key={m} level="error">{m}</Notice>)}
          {a.warnings.map((m) => <Notice key={m} level="warn">{m}</Notice>)}
          {a.ok && <TextInput label="Nombre de la carpeta del mundo" value={name} onChange={(e) => setName(e.target.value)} hint="Solo letras, números, espacios, _ - ." issues={nameBad ? [{ field: 'n', level: 'error', message: 'Nombre no válido.' }] : []} field="n" />}
          {reason && <Notice level="info">{reason}</Notice>}
          <div className="row"><Button variant="primary" icon={<Upload size={16} />} disabled={Boolean(reason)} onClick={() => setConfirm(true)}>Importar…</Button></div>
        </div>
      )}
      {confirm && (
        <ConfirmDialog title="Importar mundo" confirmLabel="Importar" busy={uploading} onCancel={() => setConfirm(false)} onConfirm={() => void upload()}>
          <p>Se enviará <strong>{file?.name}</strong> y se creará la carpeta <code>{name}</code>. Para jugar en él tendrás que cambiar <code>level-name</code> y reiniciar; haz un backup antes.</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

function WorldList({ worlds, reload }: { worlds: WorldInfo[]; reload: () => void }) {
  const { api } = useServer();
  const toast = useToast();
  const [del, setDel] = useState<WorldInfo | null>(null);
  const [busy, setBusy] = useState(false);
  if (worlds.length === 0) return <EmptyState icon={<Globe size={22} />} title="El servidor aún no tiene mundos">Se crearán al iniciar el servidor por primera vez o al importar uno.</EmptyState>;
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Mundo</th><th>Estado</th><th>Tamaño</th><th>Modificado</th><th className="actions">Acciones</th></tr></thead>
          <tbody>{worlds.map((w) => (
            <tr key={w.id}>
              <td><strong>{w.name}</strong>{w.seed && <div className="small faint">Semilla: {w.seed}</div>}</td>
              <td>{w.active ? <Badge tone="green">Activo</Badge> : <Badge>Inactivo</Badge>}</td>
              <td>{formatMb(w.sizeMb)}</td><td>{formatDate(w.lastModified)}</td>
              <td className="actions"><div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                <Button size="sm" icon={<Download size={15} />} onClick={() => void api!.downloadWorld(w.id, w.name).catch((e) => toast.error(errMsg(e)))}>Descargar</Button>
                <Button size="sm" variant="danger" icon={<Trash2 size={15} />} disabled={w.active} title={w.active ? 'No se puede eliminar el mundo activo' : undefined} aria-label={`Eliminar ${w.name}`} onClick={() => setDel(w)} />
              </div></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {del && (
        <ConfirmDialog title="Eliminar mundo" confirmLabel="Eliminar definitivamente" danger requireText={del.name} busy={busy} onCancel={() => setDel(null)}
          onConfirm={async () => { setBusy(true); try { await api!.deleteWorld(del.id); void writeAudit('world.delete', { id: del.id }); toast.success('Mundo eliminado.'); setDel(null); reload(); } catch (e) { toast.error(errMsg(e)); } setBusy(false); }}>
          <Notice level="error" title="Acción irreversible">Se borrará la carpeta del mundo <strong>{del.name}</strong>. Descarga o haz un backup antes si quieres conservarlo.</Notice>
        </ConfirmDialog>
      )}
    </>
  );
}
