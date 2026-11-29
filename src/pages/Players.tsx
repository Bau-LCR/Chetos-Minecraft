import { useMemo, useState, type FormEvent } from 'react';
import { Ban, Crown, Info, LogOut, Search, ShieldCheck, ShieldOff, UserPlus, UserRound, Users } from 'lucide-react';
import { ConfirmDialog, Modal } from '../components/Modal';
import { Resource } from '../components/Resource';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, TextInput } from '../components/ui';
import { useAdminResource } from '../hooks/useResource';
import { errMsg, formatDate } from '../lib/util';
import type { PlayerAction } from '../services/adminApi';
import { writeAudit } from '../services/supabase';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import type { PlayerRecord } from '../types';

type Filter = 'all' | 'online' | 'op' | 'whitelist' | 'banned';
const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;

const ACTION_TEXT: Record<PlayerAction, { title: string; verb: string; danger: boolean; reason?: boolean }> = {
  'whitelist-add': { title: 'Añadir a la whitelist', verb: 'Añadir', danger: false },
  'whitelist-remove': { title: 'Quitar de la whitelist', verb: 'Quitar', danger: true },
  op: { title: 'Dar permisos de OP', verb: 'Dar OP', danger: true },
  deop: { title: 'Quitar permisos de OP', verb: 'Quitar OP', danger: true },
  kick: { title: 'Expulsar jugador', verb: 'Expulsar', danger: true, reason: true },
  ban: { title: 'Bloquear jugador', verb: 'Bloquear', danger: true, reason: true },
  unban: { title: 'Desbloquear jugador', verb: 'Desbloquear', danger: false },
};

export default function Players() {
  const { state, reload } = useAdminResource((api, s) => api.players(s));
  return (
    <>
      <PageHeader title="Jugadores" description="Whitelist, OP, expulsiones y bloqueos del servidor." />
      <Resource state={state} reload={reload} pending={{
        title: 'Jugadores', endpoint: 'GET /v1/players · POST /v1/players/{nombre}/{acción}',
        description: 'Aquí verás los jugadores conectados y los conocidos, con UUID, estado, OP, whitelist y bloqueos, y podrás ejecutar acciones desde el panel.',
        needs: ['API de administración conectada', 'Servidor Minecraft en ejecución para acciones sobre jugadores conectados'],
      }}>
        {(players) => <PlayerManager players={players} reload={reload} />}
      </Resource>
    </>
  );
}

function PlayerManager({ players, reload }: { players: PlayerRecord[]; reload: () => void }) {
  const { api } = useServer();
  const { draft } = useDraft();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [newName, setNewName] = useState('');
  const [pending, setPending] = useState<{ name: string; action: PlayerAction } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<PlayerRecord | null>(null);

  const list = useMemo(() => players.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q.toLowerCase()) && !(p.uuid ?? '').includes(q.toLowerCase())) return false;
    return filter === 'all' ? true : filter === 'online' ? p.online : filter === 'op' ? p.op : filter === 'whitelist' ? p.whitelisted : p.banned;
  }), [players, filter, q]);

  async function run() {
    if (!api || !pending) return;
    setBusy(true);
    try {
      await api.playerAction(pending.name, pending.action, reason.trim() || undefined);
      void writeAudit(`player.${pending.action}`, { name: pending.name });
      toast.success(`Acción «${ACTION_TEXT[pending.action].verb}» enviada para ${pending.name}.`);
      setPending(null); setReason(''); reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function ask(name: string, action: PlayerAction) {
    if (!NAME_RE.test(name)) { toast.warn('El nombre debe tener 3-16 caracteres (letras, números o guion bajo).'); return; }
    setReason('');
    setPending({ name, action });
  }

  function submitNew(e: FormEvent) { e.preventDefault(); ask(newName.trim(), 'whitelist-add'); }

  const counts = { all: players.length, online: players.filter((p) => p.online).length, op: players.filter((p) => p.op).length, whitelist: players.filter((p) => p.whitelisted).length, banned: players.filter((p) => p.banned).length };
  const labels: Record<Filter, string> = { all: 'Todos', online: 'En línea', op: 'OP', whitelist: 'Whitelist', banned: 'Bloqueados' };

  return (
    <>
      {!draft.onlineMode && <Notice level="warn" title="Autenticación oficial desactivada">Con online-mode desactivado, cualquiera puede entrar usando el nombre de un jugador con OP y heredar sus permisos. Usa whitelist y un plugin de autenticación.</Notice>}
      <Card title="Añadir jugador">
        <form className="row" onSubmit={submitNew} style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 220px' }}><TextInput label="Nombre de usuario" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={16} placeholder="Nombre exacto del jugador" /></div>
          <Button type="submit" icon={<UserPlus size={16} />} disabled={!newName.trim()}>Añadir a la whitelist</Button>
          <Button variant="danger" icon={<Crown size={16} />} disabled={!newName.trim()} onClick={() => ask(newName.trim(), 'op')}>Dar OP…</Button>
        </form>
      </Card>

      <div className="row">
        <div className="search">
          <Search size={16} aria-hidden />
          <input className="input" aria-label="Buscar jugador" placeholder="Buscar por nombre o UUID" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chip-row" role="group" aria-label="Filtrar jugadores">
          {(Object.keys(labels) as Filter[]).map((f) => (
            <button key={f} className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{labels[f]} ({counts[f]})</button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <Card><EmptyState icon={<Users size={22} />} title={players.length === 0 ? 'Aún no hay jugadores conocidos' : 'Ningún jugador coincide'}>{players.length === 0 ? 'Cuando alguien entre al servidor o lo añadas a la whitelist aparecerá aquí.' : 'Prueba con otro filtro o búsqueda.'}</EmptyState></Card>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Jugador</th><th>Estado</th><th>Permisos</th><th className="actions">Acciones</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.name}>
                  <td><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><UserRound size={18} className="faint" /><div><strong>{p.name}</strong><div className="small faint mono">{p.uuid ?? 'UUID no disponible'}</div></div></div></td>
                  <td><div className="row" style={{ gap: 6 }}>{p.online ? <Badge tone="green">En línea</Badge> : <Badge>Desconectado</Badge>}{p.banned && <Badge tone="red">Bloqueado</Badge>}</div></td>
                  <td><div className="row" style={{ gap: 6 }}>{p.op && <Badge tone="amber">OP{p.opLevel !== undefined ? ` ${p.opLevel}` : ''}</Badge>}{p.whitelisted && <Badge tone="blue">Whitelist</Badge>}{!p.op && !p.whitelisted && <span className="faint small">Sin permisos especiales</span>}</div></td>
                  <td className="actions">
                    <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                      <Button size="sm" variant="ghost" icon={<Info size={15} />} aria-label={`Información de ${p.name}`} onClick={() => setInfo(p)} />
                      <Button size="sm" icon={p.whitelisted ? <ShieldOff size={15} /> : <ShieldCheck size={15} />} onClick={() => ask(p.name, p.whitelisted ? 'whitelist-remove' : 'whitelist-add')}>{p.whitelisted ? 'Quitar WL' : 'Whitelist'}</Button>
                      <Button size="sm" icon={<Crown size={15} />} onClick={() => ask(p.name, p.op ? 'deop' : 'op')}>{p.op ? 'Quitar OP' : 'OP'}</Button>
                      {p.online && <Button size="sm" icon={<LogOut size={15} />} onClick={() => ask(p.name, 'kick')}>Expulsar</Button>}
                      <Button size="sm" variant={p.banned ? 'secondary' : 'danger'} icon={<Ban size={15} />} onClick={() => ask(p.name, p.banned ? 'unban' : 'ban')}>{p.banned ? 'Desbloquear' : 'Bloquear'}</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pending && (
        <ConfirmDialog title={ACTION_TEXT[pending.action].title} confirmLabel={ACTION_TEXT[pending.action].verb} danger={ACTION_TEXT[pending.action].danger} busy={busy} onCancel={() => setPending(null)} onConfirm={() => void run()}>
          <p>Jugador: <strong>{pending.name}</strong></p>
          {pending.action === 'op' && <Notice level="warn">Los OP pueden ejecutar comandos de administración, incluido bloquear a otros jugadores.</Notice>}
          {ACTION_TEXT[pending.action].reason && <TextInput label="Motivo (opcional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} />}
        </ConfirmDialog>
      )}
      {info && (
        <Modal title={info.name} onClose={() => setInfo(null)}>
          <dl className="kv">
            <dt>UUID</dt><dd className="mono">{info.uuid ?? '—'}</dd>
            <dt>Estado</dt><dd>{info.online ? 'En línea' : 'Desconectado'}</dd>
            <dt>Última conexión</dt><dd>{formatDate(info.lastSeen)}</dd>
            <dt>OP</dt><dd>{info.op ? `Sí${info.opLevel !== undefined ? ` (nivel ${info.opLevel})` : ''}` : 'No'}</dd>
            <dt>Whitelist</dt><dd>{info.whitelisted ? 'Sí' : 'No'}</dd>
            <dt>Bloqueado</dt><dd>{info.banned ? `Sí${info.banReason ? `: ${info.banReason}` : ''}` : 'No'}</dd>
          </dl>
          <h3 style={{ fontSize: '0.95rem' }}>Historial de acciones</h3>
          {info.history?.length ? (
            <div className="list">{info.history.map((h, i) => <div key={i} className="list-item"><div><div>{h.action}{h.by ? ` · por ${h.by}` : ''}</div><div className="small faint">{formatDate(h.at)}</div></div></div>)}</div>
          ) : <p className="muted small">La API no registra historial para este jugador.</p>}
        </Modal>
      )}
    </>
  );
}
