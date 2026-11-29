import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive, CircleAlert, Clock, Copy, Cpu, FolderOpen, Globe, Hash, MemoryStick, OctagonX, Package, Play, Plug, RotateCw, Settings, Square, Terminal, Users, Wifi,
} from 'lucide-react';
import { ConfirmDialog } from '../components/Modal';
import { StatusBadge, STATE_INFO } from '../components/StatusBadge';
import { Button, Card, EmptyState, Notice, PageHeader, Stat } from '../components/ui';
import { env } from '../config/env';
import { copyText, formatDate, formatDuration, formatMb } from '../lib/util';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { ServerEvent } from '../types';

type Confirm = 'stop' | 'restart' | 'kill' | null;

export default function Dashboard() {
  const { status, uiState, connection, error, run, busy, lastCheck } = useServer();
  const { draft } = useDraft();
  const toast = useToast();
  const [confirm, setConfirm] = useState<Confirm>(null);

  const connected = connection === 'connected';
  const state = status?.state;
  const address = status?.address ?? env.serverAddress;
  const online = status?.players?.online;
  const missing = connected ? 'La API no informó este dato' : 'Requiere la API conectada';

  async function copyAddress() {
    if (!address) { toast.warn('No hay una dirección de servidor disponible todavía.'); return; }
    if (await copyText(address)) toast.success('Dirección copiada.');
    else toast.error('No se pudo copiar la dirección.');
  }

  const ram = status?.ram;
  const ramPct = ram?.usedMb !== undefined && ram.allocatedMb ? Math.min(100, Math.round((ram.usedMb / ram.allocatedMb) * 100)) : undefined;

  return (
    <>
      <PageHeader title="Panel" description="Estado en vivo del servidor y accesos rápidos." />

      <Card>
        <div className="row-between">
          <div className="stack-sm">
            <div className="row"><StatusBadge state={uiState} large /></div>
            <p className="muted small">{STATE_INFO[uiState].text}{lastCheck ? ` Última comprobación: ${lastCheck.toLocaleTimeString('es')}.` : ''}</p>
          </div>
          <div className="row">
            <Button variant="primary" icon={<Play size={16} />} disabled={!connected || busy || !(state === 'offline' || state === 'error')} onClick={() => void run('start')}>Iniciar</Button>
            <Button icon={<Square size={16} />} disabled={!connected || busy || !(state === 'online' || state === 'starting')} onClick={() => setConfirm('stop')}>Detener</Button>
            <Button icon={<RotateCw size={16} />} disabled={!connected || busy || state !== 'online'} onClick={() => setConfirm('restart')}>Reiniciar</Button>
            {status?.killSupported && (
              <Button variant="danger" icon={<OctagonX size={16} />} disabled={!connected || busy || state === 'offline'} onClick={() => setConfirm('kill')}>Forzar cierre</Button>
            )}
          </div>
        </div>
        <div className="row">
          <Link to="/panel/consola" className="btn btn-secondary btn-sm"><Terminal size={15} />Abrir consola</Link>
          <Button size="sm" icon={<Copy size={15} />} onClick={() => void copyAddress()} disabled={!address}>Copiar dirección</Button>
          <Link to="/panel/configuracion" className="btn btn-secondary btn-sm"><Settings size={15} />Configurar servidor</Link>
        </div>
        {uiState === 'unavailable' && (
          <Notice level="warn" title="Sin conexión con la API de administración">
            {error ?? 'La API de administración todavía no está configurada.'} Mientras tanto, los botones de control permanecen desactivados y no se muestran métricas: este panel no inventa datos.
            {' '}<Link to="/panel/integraciones">Ver cómo conectarla</Link>.
          </Notice>
        )}
        {state === 'error' && <Notice level="error" title="El servicio de administración reporta un error">Revisa la consola y los últimos errores.</Notice>}
      </Card>

      <div className="grid auto">
        <Stat icon={<Package size={16} />} label="Versión de Minecraft" value={status?.mcVersion ?? '—'} hint={status?.mcVersion ? (draft.mcVersion && draft.mcVersion !== status.mcVersion ? `Borrador: ${draft.mcVersion}` : undefined) : missing} />
        <Stat icon={<Plug size={16} />} label="Software" value={status?.software ? `${status.software}${status.softwareVersion ? ` ${status.softwareVersion}` : ''}` : '—'} hint={status?.software ? undefined : missing} />
        <Stat icon={<MemoryStick size={16} />} label="RAM asignada" value={ram ? formatMb(ram.allocatedMb) : '—'} hint={ram ? (ram.usedMb !== undefined ? `En uso: ${formatMb(ram.usedMb)}${ramPct !== undefined ? ` (${ramPct} %)` : ''}` : 'Uso actual no informado') : `Borrador: ${formatMb(draft.ramMb)} (aún no aplicado)`} />
        <Stat icon={<Cpu size={16} />} label="CPU" value={status?.cpuPercent !== undefined ? `${status.cpuPercent.toFixed(0)} %` : '—'} hint={status?.cpuPercent !== undefined ? undefined : missing} />
        <Stat icon={<Users size={16} />} label="Jugadores" value={status?.players ? `${online} / ${status.players.max}` : '—'} hint={status?.players ? (status.players.names?.length ? status.players.names.join(', ') : 'Nadie conectado') : missing} />
        <Stat icon={<Clock size={16} />} label="Tiempo activo" value={formatDuration(status?.uptimeSeconds)} hint={status?.uptimeSeconds !== undefined ? undefined : missing} />
        <Stat icon={<Wifi size={16} />} label="Dirección" value={address ?? '—'} hint={address ? (status?.address ? 'Informada por la API' : 'Configurada en el panel, no verificada') : 'Aún no disponible'} />
        <Stat icon={<Hash size={16} />} label="Límite de jugadores" value={status?.players?.max ?? '—'} hint={status?.players ? undefined : `Borrador: ${draft.maxPlayers}`} />
      </div>

      <div className="grid cols-2">
        <Card title="Últimos eventos">
          <EventList events={status?.events} connected={connected} emptyText="No hay eventos recientes." />
        </Card>
        <Card title="Últimos errores">
          <EventList events={status?.errors} connected={connected} emptyText="Sin errores recientes." />
        </Card>
      </div>

      <div className="grid cols-2">
        <Card title="Mundo">
          {status?.world ? (
            <dl className="kv">
              <dt>Nombre</dt><dd>{status.world.name}</dd>
              <dt>Tipo</dt><dd>{status.world.type ?? '—'}</dd>
              <dt>Semilla</dt><dd>{status.world.seed ?? '—'}</dd>
              <dt>Tamaño</dt><dd>{formatMb(status.world.sizeMb)}</dd>
            </dl>
          ) : (
            <EmptyState icon={<Globe size={22} />} title="Sin información del mundo">{connected ? 'La API no informó datos del mundo.' : 'Se mostrará cuando la API de administración esté conectada.'}</EmptyState>
          )}
        </Card>
        <Card title="Accesos rápidos">
          <div className="grid auto" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <Quick to="/panel/jugadores" icon={<Users size={18} />}>Jugadores</Quick>
            <Quick to="/panel/backups" icon={<Archive size={18} />}>Backups</Quick>
            <Quick to="/panel/archivos" icon={<FolderOpen size={18} />}>Archivos</Quick>
            <Quick to="/panel/mundos" icon={<Globe size={18} />}>Mundos</Quick>
          </div>
        </Card>
      </div>

      {confirm === 'stop' && (
        <ConfirmDialog title="Detener el servidor" confirmLabel="Detener" danger busy={busy} onCancel={() => setConfirm(null)} onConfirm={async () => { await run('stop'); setConfirm(null); }}>
          <p>El servidor se guardará y se apagará.{online ? ` Hay ${online} jugador(es) conectado(s) que serán desconectados.` : ''}</p>
        </ConfirmDialog>
      )}
      {confirm === 'restart' && (
        <ConfirmDialog title="Reiniciar el servidor" confirmLabel="Reiniciar" danger busy={busy} onCancel={() => setConfirm(null)} onConfirm={async () => { await run('restart'); setConfirm(null); }}>
          <p>Se guardará el mundo y el servidor se reiniciará.{online ? ` ${online} jugador(es) serán desconectados temporalmente.` : ''}</p>
        </ConfirmDialog>
      )}
      {confirm === 'kill' && (
        <ConfirmDialog title="Forzar cierre" confirmLabel="Forzar cierre" danger requireText="FORZAR" busy={busy} onCancel={() => setConfirm(null)} onConfirm={async () => { await run('kill'); setConfirm(null); }}>
          <Notice level="error" title="Puede causar pérdida de datos">El proceso se terminará sin guardar. Úsalo solo si el servidor no responde a «Detener».</Notice>
        </ConfirmDialog>
      )}
    </>
  );
}

function Quick({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return <Link to={to} className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>{icon}{children}</Link>;
}

function EventList({ events, connected, emptyText }: { events?: ServerEvent[]; connected: boolean; emptyText: string }) {
  if (!events || events.length === 0)
    return <EmptyState icon={<CircleAlert size={22} />} title={connected ? emptyText : 'Sin conexión'}>{connected ? undefined : 'Aquí aparecerán los datos reales cuando la API esté conectada.'}</EmptyState>;
  return (
    <div className="list">
      {events.slice(0, 8).map((e) => (
        <div className="list-item" key={e.id}>
          <span className={e.level === 'error' ? 'lv-error' : e.level === 'warn' ? 'lv-warn' : 'faint'}><CircleAlert size={16} /></span>
          <div><div>{e.message}</div><div className="small faint">{formatDate(e.at)}</div></div>
        </div>
      ))}
    </div>
  );
}
