import { ApplyDraft } from '../components/ApplyDraft';
import { Card, Notice, NumberInput, PageHeader, Slider, Stat } from '../components/ui';
import { useAdminResource } from '../hooks/useResource';
import { formatMb } from '../lib/util';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';

export default function Resources() {
  const { draft, update, issues } = useDraft();
  const { status } = useServer();
  const { state } = useAdminResource((api, s) => api.host(s));
  const host = state.status === 'ready' ? state.data : null;
  const max = host?.maxServerRamMb ?? 16384;
  const over = host ? draft.ramMb > host.maxServerRamMb : false;
  const heavy = host ? draft.ramMb > host.totalMemoryMb * 0.75 : false;
  const used = status?.ram?.usedMb;
  const allocated = status?.ram?.allocatedMb;

  return (
    <>
      <PageHeader title="RAM y recursos" description="Memoria que recibirá el proceso de Minecraft, dentro de los límites reales de la máquina." />

      {state.status === 'unavailable' && <Notice level="info" title="Límites de la máquina desconocidos">Sin la API conectada (<code>GET /v1/host</code>) no se conoce la RAM real de la máquina anfitriona. Puedes preparar un valor, pero se validará contra el límite real al aplicarlo.</Notice>}
      {state.status === 'error' && <Notice level="error" title="No se pudo leer la información de la máquina">{state.error}</Notice>}
      {state.status === 'loading' && <Notice level="info">Consultando la máquina anfitriona…</Notice>}

      <div className="grid auto">
        <Stat label="RAM total de la máquina" value={host ? formatMb(host.totalMemoryMb) : '—'} hint={host ? (host.availableMemoryMb !== undefined ? `Libre ahora: ${formatMb(host.availableMemoryMb)}` : undefined) : 'Requiere la API conectada'} />
        <Stat label="Máximo asignable a Minecraft" value={host ? formatMb(host.maxServerRamMb) : '—'} hint={host ? 'Definido por la API (deja margen al sistema)' : 'Requiere la API conectada'} />
        <Stat label="RAM asignada (en ejecución)" value={allocated !== undefined ? formatMb(allocated) : '—'} hint={allocated !== undefined ? undefined : 'El servidor no informó este dato'} />
        <Stat label="RAM en uso ahora" value={used !== undefined ? formatMb(used) : '—'} hint="Uso real ≠ memoria asignada" />
        <Stat label="CPU / arquitectura" value={host?.cpuCount !== undefined ? `${host.cpuCount} núcleos` : '—'} hint={host?.arch ? `${host.arch}${host.os ? ` · ${host.os}` : ''}` : 'Requiere la API conectada'} />
        <Stat label="Java detectado" value={host?.javaVersion ?? '—'} hint={host ? undefined : 'Requiere la API conectada'} />
      </div>

      <Card title="Memoria asignada (borrador)" subtitle="La memoria asignada es el tope del proceso Java; no equivale a la memoria que usa en cada momento.">
        <div className="form-grid">
          <Slider label="RAM para Minecraft" value={draft.ramMb} min={512} max={max} step={256} unit="MB" issues={issues} field="ramMb" onChange={(n) => update({ ramMb: n })} hint={host ? undefined : 'Límite superior orientativo del control: no es la RAM real disponible.'} />
          <NumberInput label="Valor exacto" value={draft.ramMb} min={512} max={host?.maxServerRamMb} step={256} suffix="MB" issues={issues} field="ramMb" onValue={(n) => update({ ramMb: n })} hint={Number.isFinite(draft.ramMb) ? `≈ ${formatMb(draft.ramMb)}` : undefined} />
        </div>
        {over && <Notice level="error" title="Supera el máximo permitido">La API no aceptará más de {formatMb(host!.maxServerRamMb)}. Asignar más que la RAM de la máquina provoca cierres por falta de memoria.</Notice>}
        {!over && heavy && <Notice level="warn" title="Asignación alta">Más del 75 % de la RAM de la máquina. El sistema y el proceso de administración también necesitan memoria.</Notice>}
        {host && (
          <div className="stack-sm">
            <div className="small muted">Asignación frente a la RAM de la máquina</div>
            <div className={over ? 'bar danger' : heavy ? 'bar warn' : 'bar'}><span style={{ width: `${Math.min(100, Math.round((draft.ramMb / host.totalMemoryMb) * 100))}%` }} /></div>
          </div>
        )}
        <div className="stack-sm">
          <div className="small muted">Referencia del comando de arranque (la API construye el comando real; el panel nunca envía argumentos arbitrarios):</div>
          <pre className="preview">{`java -Xms${draft.ramMb}M -Xmx${draft.ramMb}M -jar server.jar nogui`}</pre>
        </div>
      </Card>

      <Card title="Almacenamiento">
        {host?.diskTotalMb !== undefined ? (
          <dl className="kv"><dt>Disco total</dt><dd>{formatMb(host.diskTotalMb)}</dd><dt>Disco libre</dt><dd>{formatMb(host.diskFreeMb)}</dd><dt>Cuota de backups</dt><dd>{host.backupQuotaMb !== undefined ? formatMb(host.backupQuotaMb) : 'Sin límite configurado'}</dd></dl>
        ) : <p className="muted small">La información de disco y las cuotas de almacenamiento estarán disponibles cuando la API esté conectada.</p>}
      </Card>

      <ApplyDraft />
    </>
  );
}
