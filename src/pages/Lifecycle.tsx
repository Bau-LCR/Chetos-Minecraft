import { Plus, Trash2 } from 'lucide-react';
import { ApplyDraft } from '../components/ApplyDraft';
import { StatusBadge } from '../components/StatusBadge';
import { Button, Card, Notice, NumberInput, PageHeader, Switch } from '../components/ui';
import { formatDuration } from '../lib/util';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';

const WARN_OPTIONS = [30, 15, 10, 5, 1];

export default function Lifecycle() {
  const { draft, update, issues } = useDraft();
  const { uiState, status } = useServer();
  const { schedule, recovery } = draft;
  const setSchedule = (p: Partial<typeof schedule>) => update({ schedule: { ...schedule, ...p } });
  const setRecovery = (p: Partial<typeof recovery>) => update({ recovery: { ...recovery, ...p } });
  const sErr = issues.filter((i) => i.field === 'schedule' || i.field === 'recovery');

  return (
    <>
      <PageHeader title="Ciclo de vida" description="Reinicios programados, avisos previos y recuperación acotada tras fallos." />

      <Card title="Estado del proceso">
        <div className="row"><StatusBadge state={uiState} /><span className="muted small">{status?.uptimeSeconds !== undefined ? `Activo desde hace ${formatDuration(status.uptimeSeconds)}` : 'Tiempo activo no disponible'}</span></div>
        {uiState === 'unavailable' && <p className="small muted">El estado real de los procesos se mostrará cuando la API de administración esté conectada.</p>}
        <p className="small muted">Iniciar, detener y reiniciar manualmente se hace desde el <strong>Panel</strong> principal, con confirmación.</p>
      </Card>

      <Card title="Reinicio programado" subtitle="Reiniciar a diario ayuda a liberar memoria y aplicar cambios. Las horas usan la zona horaria de la máquina anfitriona.">
        <div className="switch-list">
          <Switch label="Activar reinicio programado" checked={schedule.enabled} onChange={(v) => setSchedule({ enabled: v })} />
          <Switch label="Guardar el mundo antes de reiniciar" description="Ejecuta un guardado completo cuando el software lo permite." checked={schedule.saveBeforeRestart} onChange={(v) => setSchedule({ saveBeforeRestart: v })} />
        </div>
        <div className="stack-sm">
          <span className="label">Horas de reinicio</span>
          {schedule.times.map((t, i) => (
            <div className="row" key={i}>
              <input type="time" className="input" style={{ width: 150 }} aria-label={`Hora ${i + 1}`} value={t} disabled={!schedule.enabled} onChange={(e) => setSchedule({ times: schedule.times.map((x, j) => (j === i ? e.target.value : x)) })} />
              <Button size="sm" variant="ghost" icon={<Trash2 size={15} />} aria-label="Quitar hora" disabled={!schedule.enabled} onClick={() => setSchedule({ times: schedule.times.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <div><Button size="sm" icon={<Plus size={15} />} disabled={!schedule.enabled || schedule.times.length >= 6} onClick={() => setSchedule({ times: [...schedule.times, '06:00'] })}>Añadir hora</Button></div>
        </div>
        <div className="stack-sm">
          <span className="label">Avisos previos a los jugadores (minutos antes)</span>
          <div className="chip-row">
            {WARN_OPTIONS.map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={schedule.warnMinutes.includes(m)} disabled={!schedule.enabled}
                onClick={() => setSchedule({ warnMinutes: schedule.warnMinutes.includes(m) ? schedule.warnMinutes.filter((x) => x !== m) : [...schedule.warnMinutes, m].sort((a, b) => b - a) })}>{m} min</button>
            ))}
          </div>
        </div>
      </Card>

      <Card title="Recuperación tras un fallo" subtitle="Si el servidor se cae, la API puede intentar levantarlo de nuevo, con un número limitado de intentos.">
        <div className="switch-list"><Switch label="Intentar recuperar automáticamente" checked={recovery.autoRecover} onChange={(v) => setRecovery({ autoRecover: v })} /></div>
        <div className="form-grid">
          <NumberInput label="Intentos seguidos máximos" hint="Entre 1 y 5. Nunca hay reinicios infinitos." value={recovery.maxAttempts} min={1} max={5} disabled={!recovery.autoRecover} onValue={(n) => setRecovery({ maxAttempts: n })} />
          <NumberInput label="Espera entre intentos" value={recovery.cooldownMinutes} min={1} max={60} suffix="min" disabled={!recovery.autoRecover} onValue={(n) => setRecovery({ cooldownMinutes: n })} />
        </div>
        <Notice level="info">Tras agotar los intentos, el servidor queda en estado <strong>Error</strong> y no se vuelve a intentar hasta que lo inicies tú. Si el fallo se repite, revisa los registros: reiniciar no arregla un mundo o un mod dañado.</Notice>
        {sErr.length > 0 && <Notice level="error">{sErr.map((i) => i.message).join(' ')}</Notice>}
      </Card>

      <ApplyDraft scope="lifecycle" />
    </>
  );
}
