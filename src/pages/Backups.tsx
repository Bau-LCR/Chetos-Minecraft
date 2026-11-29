import { useState } from 'react';
import { Archive, Download, RotateCcw, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/Modal';
import { Resource } from '../components/Resource';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, TextInput } from '../components/ui';
import { useAdminResource } from '../hooks/useResource';
import { errMsg, formatBytes, formatDate, formatMb } from '../lib/util';
import { validateFileName } from '../lib/paths';
import { writeAudit } from '../services/supabase';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { BackupInfo } from '../types';

const STATUS: Record<BackupInfo['status'], { label: string; tone: 'green' | 'blue' | 'red' | 'amber' }> = {
  ready: { label: 'Listo', tone: 'green' }, creating: { label: 'Creando', tone: 'blue' }, failed: { label: 'Falló', tone: 'red' }, restoring: { label: 'Restaurando', tone: 'amber' },
};

export default function Backups() {
  const { state, reload } = useAdminResource((api, s) => api.backups(s));
  const host = useAdminResource((api, s) => api.host(s));
  const quotaMb = host.state.status === 'ready' ? host.state.data.backupQuotaMb : undefined;
  return (
    <>
      <PageHeader title="Backups" description="Copias de seguridad del servidor: crear, descargar, restaurar y eliminar." />
      <Resource state={state} reload={reload} pending={{
        title: 'Backups', endpoint: 'GET/POST /v1/backups · POST /v1/backups/{id}/restore · GET /v1/backups/{id}/download',
        description: 'Listará tus copias con fecha, tamaño y estado, y permitirá crearlas, descargarlas, restaurarlas y eliminarlas. Los límites de almacenamiento los define la API.', needs: ['API de administración conectada', 'Almacenamiento en la máquina anfitriona o externo configurado'],
      }}>
        {(list) => <BackupManager list={list} reload={reload} quotaMb={quotaMb} />}
      </Resource>
    </>
  );
}

function BackupManager({ list, reload, quotaMb }: { list: BackupInfo[]; reload: () => void; quotaMb?: number }) {
  const { api, status } = useServer();
  const toast = useToast();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [restore, setRestore] = useState<BackupInfo | null>(null);
  const [del, setDel] = useState<BackupInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const nameErr = name ? validateFileName(name) : null;
  const usedBytes = list.reduce((s, b) => s + b.sizeBytes, 0);
  const pct = quotaMb ? Math.min(100, Math.round((usedBytes / (quotaMb * 1024 * 1024)) * 100)) : undefined;

  async function create() {
    setCreating(true);
    try { await api!.createBackup(name.trim() || undefined); void writeAudit('backup.create'); toast.success('Backup solicitado. Aparecerá como «Creando» hasta que termine.'); setName(''); reload(); }
    catch (e) { toast.error(errMsg(e)); }
    setCreating(false);
  }
  async function act(kind: 'restore' | 'delete', b: BackupInfo) {
    setBusy(true);
    try {
      if (kind === 'restore') { await api!.restoreBackup(b.id); toast.success('Restauración iniciada. El servidor puede reiniciarse.'); }
      else { await api!.deleteBackup(b.id); toast.success('Backup eliminado.'); }
      void writeAudit(`backup.${kind}`, { id: b.id });
      setRestore(null); setDel(null); reload();
    } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  }

  return (
    <>
      <Card title="Crear backup">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 260px' }}><TextInput label="Nombre (opcional)" placeholder="Antes de actualizar" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} issues={nameErr ? [{ field: 'n', level: 'error', message: nameErr }] : []} field="n" /></div>
          <Button variant="primary" icon={<Archive size={16} />} loading={creating} disabled={Boolean(nameErr)} onClick={() => void create()}>Crear backup</Button>
        </div>
        {status?.state === 'online' && <p className="small muted">El servidor está en línea: la API guardará el mundo antes de copiar.</p>}
        {quotaMb !== undefined && (
          <div className="stack-sm"><div className="small muted">Almacenamiento usado: {formatBytes(usedBytes)} de {formatMb(quotaMb)} ({pct} %)</div><div className={pct! > 90 ? 'bar danger' : pct! > 75 ? 'bar warn' : 'bar'}><span style={{ width: `${pct}%` }} /></div></div>
        )}
      </Card>
      {list.length === 0 ? (
        <Card><EmptyState icon={<Archive size={22} />} title="Todavía no hay backups">Crea el primero antes de cambiar de versión, instalar mods o importar un mundo.</EmptyState></Card>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nombre</th><th>Fecha</th><th>Tamaño</th><th>Estado</th><th className="actions">Acciones</th></tr></thead>
            <tbody>{[...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => (
              <tr key={b.id}>
                <td><strong>{b.name}</strong></td><td>{formatDate(b.createdAt)}</td><td>{formatBytes(b.sizeBytes)}</td><td><Badge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Badge></td>
                <td className="actions"><div className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>
                  <Button size="sm" variant="ghost" icon={<Download size={15} />} disabled={b.status !== 'ready'} aria-label={`Descargar ${b.name}`} onClick={() => void api!.downloadBackup(b.id, b.name).catch((e) => toast.error(errMsg(e)))} />
                  <Button size="sm" icon={<RotateCcw size={15} />} disabled={b.status !== 'ready'} onClick={() => setRestore(b)}>Restaurar</Button>
                  <Button size="sm" variant="danger" icon={<Trash2 size={15} />} aria-label={`Eliminar ${b.name}`} onClick={() => setDel(b)} />
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {restore && (
        <ConfirmDialog title="Restaurar backup" confirmLabel="Restaurar" danger requireText="RESTAURAR" busy={busy} onCancel={() => setRestore(null)} onConfirm={() => void act('restore', restore)}>
          <Notice level="error" title="Sustituirá los datos actuales">Se restaurará «{restore.name}» ({formatDate(restore.createdAt)}). Todo lo ocurrido después en el mundo se perderá. Crea antes un backup del estado actual.</Notice>
        </ConfirmDialog>
      )}
      {del && (
        <ConfirmDialog title="Eliminar backup" confirmLabel="Eliminar" danger busy={busy} onCancel={() => setDel(null)} onConfirm={() => void act('delete', del)}>
          <p>Se eliminará «{del.name}» de forma permanente.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
