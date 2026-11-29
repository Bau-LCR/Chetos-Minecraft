import { useState } from 'react';
import { CircleCheck, CircleHelp, CircleX, Coffee, DownloadCloud, Plug, Puzzle } from 'lucide-react';
import { ApplyDraft } from '../components/ApplyDraft';
import { Badge, Button, Card, Field, Notice, PageHeader } from '../components/ui';
import { SOFTWARE, javaHint, type SoftwareDef } from '../lib/software';
import { errMsg } from '../lib/util';
import { fetchMojangReleases, loadSoftwareCatalog, type CatalogResult } from '../services/catalog';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { SoftwareId } from '../types';

export default function Software() {
  const { draft, update, issues } = useDraft();
  const { api } = useServer();
  const toast = useToast();
  const [mc, setMc] = useState<CatalogResult | null>(null);
  const [loadingMc, setLoadingMc] = useState(false);
  const [mcError, setMcError] = useState<string>();
  const [catalogs, setCatalogs] = useState<Partial<Record<SoftwareId, CatalogResult>>>({});
  const [busy, setBusy] = useState<SoftwareId | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SoftwareId, string>>>({});

  async function loadMc() {
    setLoadingMc(true); setMcError(undefined);
    try { setMc(await fetchMojangReleases()); } catch (e) { setMcError(errMsg(e)); }
    setLoadingMc(false);
  }

  async function verify(sw: SoftwareDef) {
    setBusy(sw.id);
    setErrors((e) => ({ ...e, [sw.id]: undefined }));
    try { const c = await loadSoftwareCatalog(sw, api); setCatalogs((s) => ({ ...s, [sw.id]: c })); }
    catch (e) { setErrors((s) => ({ ...s, [sw.id]: errMsg(e) })); }
    setBusy(null);
  }

  function availability(sw: SoftwareDef): 'yes' | 'no' | 'unknown' {
    const c = catalogs[sw.id];
    if (!c || !draft.mcVersion) return 'unknown';
    return c.versions.includes(draft.mcVersion) ? 'yes' : 'no';
  }

  const formatOk = !draft.mcVersion || /^\d+(\.\d+){1,2}$/.test(draft.mcVersion);

  return (
    <>
      <PageHeader title="Software y versión" description="Elige primero la versión de Minecraft y después el software compatible." />

      <Card title="1. Versión de Minecraft" subtitle="El catálogo oficial se consulta solo cuando lo pides. No se muestran versiones inventadas.">
        <div className="form-grid">
          <Field label="Versión" htmlFor="mcv" hint={mcError ? undefined : mc ? `${mc.versions.length} versiones estables · fuente: ${mc.source}` : 'Escribe una versión o carga el catálogo oficial de Mojang.'}>
            {mc ? (
              <select id="mcv" className="input select" value={draft.mcVersion} onChange={(e) => update({ mcVersion: e.target.value })}>
                <option value="">Selecciona una versión…</option>
                {draft.mcVersion && !mc.versions.includes(draft.mcVersion) && <option value={draft.mcVersion}>{draft.mcVersion} (no está en el catálogo)</option>}
                {mc.versions.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            ) : (
              <input id="mcv" className={formatOk ? 'input' : 'input invalid'} placeholder="Por ejemplo 1.21.1" value={draft.mcVersion} onChange={(e) => update({ mcVersion: e.target.value.trim() })} />
            )}
          </Field>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <Button icon={<DownloadCloud size={16} />} loading={loadingMc} onClick={() => void loadMc()}>{mc ? 'Recargar catálogo' : 'Cargar versiones oficiales'}</Button>
          </div>
        </div>
        {mcError && <Notice level="error" title="No se pudo cargar el catálogo">{mcError} Puedes escribir la versión manualmente.</Notice>}
        {!formatOk && <Notice level="error">La versión no tiene un formato válido (por ejemplo 1.21.1).</Notice>}
        {draft.mcVersion && formatOk && <p className="small muted"><Coffee size={14} style={{ verticalAlign: '-2px' }} /> Java orientativo: {javaHint(draft.mcVersion)}. La API comprobará el Java realmente instalado.</p>}
      </Card>

      <Card title="2. Software del servidor" subtitle={draft.mcVersion ? `Compatibilidad comprobada para la versión ${draft.mcVersion} cuando el catálogo está cargado.` : 'Elige una versión para comprobar la compatibilidad.'}>
        <div className="grid auto-lg">
          {SOFTWARE.map((sw) => {
            const av = availability(sw);
            const selected = draft.software === sw.id;
            return (
              <article key={sw.id} className={selected ? 'sw-card selected' : 'sw-card'}>
                <div className="row-between">
                  <h3 style={{ fontSize: '1.1rem' }}>{sw.name}</h3>
                  <Badge tone={sw.family === 'Mods' ? 'violet' : sw.family === 'Plugins' ? 'blue' : 'neutral'}>{sw.family}</Badge>
                </div>
                <p className="muted small"><strong style={{ color: 'var(--text)' }}>{sw.tagline}</strong> {sw.description}</p>
                <div className="row" style={{ gap: 6 }}>
                  <Badge tone={sw.mods !== 'none' ? 'green' : 'neutral'}><Puzzle size={12} />{sw.mods !== 'none' ? `Mods ${sw.mods}` : 'Sin mods'}</Badge>
                  <Badge tone={sw.plugins ? 'green' : 'neutral'}><Plug size={12} />{sw.plugins ? 'Plugins' : 'Sin plugins'}</Badge>
                </div>
                <ul className="plain-list small muted">
                  {sw.requirements.map((r) => <li key={r}>{r}</li>)}
                  {sw.notes.map((r) => <li key={r}>{r}</li>)}
                </ul>
                <div className="small">
                  {av === 'yes' && <span className="row" style={{ color: 'var(--green-strong)', gap: 6 }}><CircleCheck size={16} />Disponible para {draft.mcVersion}</span>}
                  {av === 'no' && <span className="row" style={{ color: 'var(--red)', gap: 6 }}><CircleX size={16} />No disponible para {draft.mcVersion}</span>}
                  {av === 'unknown' && <span className="row muted" style={{ gap: 6 }}><CircleHelp size={16} />{catalogs[sw.id] ? 'Elige una versión para comprobar' : 'Compatibilidad sin verificar'}</span>}
                  {catalogs[sw.id] && <div className="faint">{catalogs[sw.id]!.versions.length} versiones · {catalogs[sw.id]!.source}</div>}
                  {errors[sw.id] && <div className="issue-error">{errors[sw.id]}</div>}
                  {sw.catalog.kind === 'backend' && !catalogs[sw.id] && !errors[sw.id] && <div className="faint">El catálogo lo resuelve la API de administración{api ? '.' : ' (pendiente de conexión).'}</div>}
                </div>
                <div className="row">
                  <Button size="sm" variant={selected ? 'primary' : 'secondary'} disabled={av === 'no'} onClick={() => { update({ software: sw.id }); toast.info(`${sw.name} seleccionado en el borrador. Aplícalo desde la parte inferior.`); }}>{selected ? 'Seleccionado' : 'Seleccionar'}</Button>
                  <Button size="sm" variant="ghost" loading={busy === sw.id} disabled={sw.catalog.kind === 'backend' && !api} onClick={() => void verify(sw)}>{catalogs[sw.id] ? 'Recargar catálogo' : 'Verificar versiones'}</Button>
                  <a className="small" href={sw.website} target="_blank" rel="noopener noreferrer">Sitio oficial</a>
                </div>
              </article>
            );
          })}
        </div>
        {issues.some((i) => i.field === 'mcVersion') && <Notice level="info">Elige una versión válida para poder aplicar la configuración.</Notice>}
        <p className="small faint">Para añadir otro software al panel, basta con registrarlo en <code>src/lib/software.ts</code> (ver docs/EXTENDER.md).</p>
      </Card>

      <ApplyDraft />
    </>
  );
}
