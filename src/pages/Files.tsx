import { useRef, useState } from 'react';
import { Download, File as FileIcon, Folder, FolderPlus, Pencil, RefreshCw, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog, Modal } from '../components/Modal';
import { Resource } from '../components/Resource';
import { Button, EmptyState, Notice, PageHeader, Spinner, TextInput } from '../components/ui';
import { useAdminResource } from '../hooks/useResource';
import { MAX_EDIT_BYTES, isEditableTextFile, joinPath, parentPath, sanitizeRelPath, validateFileName } from '../lib/paths';
import { errMsg, formatBytes, formatDate } from '../lib/util';
import { writeAudit } from '../services/supabase';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { FileEntry } from '../types';

type Dialog = { kind: 'mkdir' } | { kind: 'rename'; f: FileEntry } | { kind: 'delete'; f: FileEntry } | { kind: 'edit'; f: FileEntry } | null;

export default function Files() {
  const { api } = useServer();
  const toast = useToast();
  const [path, setPath] = useState('');
  const { state, reload } = useAdminResource((a, s) => a.listFiles(path, s), [path]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const upRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const go = (p: string) => {
    const r = sanitizeRelPath(p);
    if (r.ok) setPath(r.path); else toast.error(r.reason);
  };
  const crumbs = path ? path.split('/') : [];

  async function upload(files: FileList) {
    if (!api) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) { await api.uploadFile(path, f); void writeAudit('file.upload', { path: joinPath(path, f.name) }); }
      toast.success(`${files.length} archivo(s) subido(s).`); reload();
    } catch (e) { toast.error(errMsg(e)); }
    setUploading(false);
  }

  return (
    <>
      <PageHeader title="Archivos" description="Explorador y editor de texto limitado al directorio de datos del servidor." />
      <Notice level="info">Todas las rutas son relativas al directorio del servidor. El panel rechaza rutas con «..» y la API vuelve a validarlas: nunca se accede al sistema operativo fuera de esa carpeta.</Notice>
      <div className="row-between">
        <nav className="crumbs" aria-label="Ruta actual">
          <button onClick={() => go('')}>servidor</button>
          {crumbs.map((c, i) => <span key={i}>/<button onClick={() => go(crumbs.slice(0, i + 1).join('/'))}>{c}</button></span>)}
        </nav>
        <div className="row">
          <input ref={upRef} type="file" multiple hidden onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = ''; }} />
          <Button size="sm" icon={<RefreshCw size={15} />} onClick={reload}>Actualizar</Button>
          <Button size="sm" icon={<FolderPlus size={15} />} disabled={!api} onClick={() => setDialog({ kind: 'mkdir' })}>Nueva carpeta</Button>
          <Button size="sm" variant="primary" icon={<Upload size={15} />} loading={uploading} disabled={!api} onClick={() => upRef.current?.click()}>Subir</Button>
        </div>
      </div>
      <Resource state={state} reload={reload} pending={{
        title: 'Administrador de archivos', endpoint: 'GET /v1/files?path= · PUT /v1/files/content · POST /v1/files/upload|mkdir|rename',
        description: 'Navegarás por las carpetas del servidor, subirás y descargarás archivos, los renombrarás o eliminarás y editarás archivos de configuración de texto.', needs: ['API de administración conectada con acceso restringido al directorio del servidor'],
      }}>
        {(files) => {
          const sorted = [...files].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
          return (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Nombre</th><th>Tamaño</th><th>Modificado</th><th className="actions">Acciones</th></tr></thead>
                <tbody>
                  {path && <tr><td colSpan={4}><button className="file-name" onClick={() => go(parentPath(path))}><Folder size={18} />..</button></td></tr>}
                  {sorted.map((f) => (
                    <tr key={f.path}>
                      <td>{f.type === 'dir'
                        ? <button className="file-name" onClick={() => go(f.path)}><Folder size={18} color="var(--green-strong)" />{f.name}</button>
                        : <span className="file-name" style={{ cursor: 'default' }}><FileIcon size={18} className="faint" />{f.name}</span>}</td>
                      <td>{f.type === 'file' ? formatBytes(f.sizeBytes) : '—'}</td><td>{formatDate(f.modifiedAt)}</td>
                      <td className="actions"><div className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>
                        {f.type === 'file' && isEditableTextFile(f.name) && <Button size="sm" variant="ghost" icon={<Pencil size={15} />} disabled={(f.sizeBytes ?? 0) > MAX_EDIT_BYTES} title={(f.sizeBytes ?? 0) > MAX_EDIT_BYTES ? 'Archivo demasiado grande para editarlo aquí' : 'Editar'} aria-label={`Editar ${f.name}`} onClick={() => setDialog({ kind: 'edit', f })} />}
                        {f.type === 'file' && <Button size="sm" variant="ghost" icon={<Download size={15} />} aria-label={`Descargar ${f.name}`} onClick={() => void api!.downloadFile(f.path, f.name).catch((e) => toast.error(errMsg(e)))} />}
                        <Button size="sm" variant="ghost" aria-label={`Renombrar ${f.name}`} onClick={() => setDialog({ kind: 'rename', f })}>Renombrar</Button>
                        <Button size="sm" variant="ghost" icon={<Trash2 size={15} />} aria-label={`Eliminar ${f.name}`} onClick={() => setDialog({ kind: 'delete', f })} />
                      </div></td>
                    </tr>
                  ))}
                  {sorted.length === 0 && <tr><td colSpan={4}><EmptyState icon={<Folder size={22} />} title="Carpeta vacía">Sube archivos o crea una carpeta nueva.</EmptyState></td></tr>}
                </tbody>
              </table>
            </div>
          );
        }}
      </Resource>

      {dialog?.kind === 'mkdir' && <NameDialog title="Nueva carpeta" label="Nombre de la carpeta" confirm="Crear" onCancel={() => setDialog(null)} onSubmit={async (n) => { await api!.mkdir(joinPath(path, n)); void writeAudit('file.mkdir', { path: joinPath(path, n) }); setDialog(null); reload(); }} />}
      {dialog?.kind === 'rename' && <NameDialog title="Renombrar" label="Nuevo nombre" confirm="Renombrar" initial={dialog.f.name} onCancel={() => setDialog(null)} onSubmit={async (n) => { await api!.rename(dialog.f.path, joinPath(parentPath(dialog.f.path), n)); void writeAudit('file.rename', { from: dialog.f.path, to: n }); setDialog(null); reload(); }} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title="Eliminar" confirmLabel="Eliminar" danger requireText={dialog.f.type === 'dir' ? dialog.f.name : undefined} onCancel={() => setDialog(null)}
          onConfirm={async () => { try { await api!.deleteFile(dialog.f.path); void writeAudit('file.delete', { path: dialog.f.path }); toast.success('Eliminado.'); setDialog(null); reload(); } catch (e) { toast.error(errMsg(e)); } }}>
          <Notice level="error" title="No se puede deshacer">Se eliminará <code>{dialog.f.path}</code>{dialog.f.type === 'dir' ? ' y todo su contenido' : ''}.</Notice>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'edit' && <Editor file={dialog.f} onClose={() => setDialog(null)} />}
    </>
  );
}

function NameDialog({ title, label, confirm, initial = '', onSubmit, onCancel }: { title: string; label: string; confirm: string; initial?: string; onSubmit: (n: string) => Promise<void>; onCancel: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const err = name ? validateFileName(name) : null;
  async function go() {
    setBusy(true);
    try { await onSubmit(name.trim()); } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  }
  return (
    <Modal title={title} onClose={onCancel} footer={<><Button variant="ghost" onClick={onCancel}>Cancelar</Button><Button variant="primary" loading={busy} disabled={!name.trim() || Boolean(err)} onClick={() => void go()}>{confirm}</Button></>}>
      <TextInput label={label} value={name} onChange={(e) => setName(e.target.value)} data-autofocus issues={err ? [{ field: 'n', level: 'error', message: err }] : []} field="n" />
    </Modal>
  );
}

function Editor({ file, onClose }: { file: FileEntry; onClose: () => void }) {
  const { api } = useServer();
  const toast = useToast();
  const { state } = useAdminResource((a) => a.readFile(file.path), [file.path]);
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const content = text ?? (state.status === 'ready' ? state.data.content : '');
  async function save() {
    setBusy(true);
    try { await api!.writeFile(file.path, content); void writeAudit('file.edit', { path: file.path }); toast.success('Archivo guardado. Algunos cambios requieren reiniciar el servidor.'); onClose(); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  }
  return (
    <Modal wide title={`Editar ${file.name}`} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={busy} disabled={state.status !== 'ready'} onClick={() => void save()}>Guardar</Button></>}>
      {state.status === 'loading' && <Spinner />}
      {state.status === 'error' && <Notice level="error">{state.error}</Notice>}
      {state.status === 'ready' && <textarea className="input textarea mono" style={{ minHeight: 360 }} spellCheck={false} aria-label="Contenido del archivo" value={content} onChange={(e) => setText(e.target.value)} />}
      <p className="small faint">Una edición incorrecta puede impedir que el servidor arranque. Haz un backup si no estás seguro.</p>
    </Modal>
  );
}
