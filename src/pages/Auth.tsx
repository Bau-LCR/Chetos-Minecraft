import { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { ApplyDraft } from '../components/ApplyDraft';
import { ConfirmDialog } from '../components/Modal';
import { Badge, Card, Notice, NumberInput, PageHeader, Switch } from '../components/ui';
import { getSoftware } from '../lib/software';
import { useDraft } from '../state/draft';

export default function AuthPage() {
  const { draft, update, issues } = useDraft();
  const sw = getSoftware(draft.software);
  const [confirmOffline, setConfirmOffline] = useState(false);

  return (
    <>
      <PageHeader title="Autenticación de jugadores" description="Define quién puede entrar: cuentas oficiales de Minecraft (premium) o cualquier nombre (no premium)." />

      <div className="grid cols-2">
        <button type="button" className={draft.onlineMode ? 'sw-card selected' : 'sw-card'} style={{ textAlign: 'left', color: 'inherit', cursor: 'pointer', font: 'inherit' }} aria-pressed={draft.onlineMode} onClick={() => update({ onlineMode: true })}>
          <div className="row-between"><h2>Premium (online-mode activado)</h2><ShieldCheck size={20} color="var(--green-strong)" /></div>
          <p className="muted small">Los jugadores se verifican con los servidores de Mojang. Cada nombre pertenece a una sola cuenta y el UUID es el oficial.</p>
          {draft.onlineMode && <Badge tone="green">Seleccionado</Badge>}
        </button>
        <button type="button" className={!draft.onlineMode ? 'sw-card selected' : 'sw-card'} style={{ textAlign: 'left', color: 'inherit', cursor: 'pointer', font: 'inherit' }} aria-pressed={!draft.onlineMode} onClick={() => setConfirmOffline(true)}>
          <div className="row-between"><h2>No premium (online-mode desactivado)</h2><ShieldAlert size={20} color="var(--amber)" /></div>
          <p className="muted small">Cualquiera puede entrar con el nombre que quiera, sin comprobar su cuenta. Útil para cuentas no oficiales, pero con riesgos reales.</p>
          {!draft.onlineMode && <Badge tone="amber">Seleccionado</Badge>}
        </button>
      </div>

      {!draft.onlineMode && (
        <Notice level="warn" title="Riesgos de un servidor sin autenticación oficial">
          <ul className="plain-list">
            <li><strong>Suplantación:</strong> otra persona puede entrar con tu nombre y obtener tus permisos de OP, tu inventario y tus construcciones.</li>
            <li><strong>UUID distinto:</strong> el UUID se calcula a partir del nombre. Al cambiar de modo, cada jugador aparece como un jugador nuevo y pierde inventario y progreso asociado.</li>
            <li><strong>Skins y firmas:</strong> las skins oficiales y el chat firmado pueden no funcionar.</li>
            <li><strong>Compatibilidad:</strong> algunos plugins y proxies asumen autenticación oficial.</li>
          </ul>
          Mitigación mínima: whitelist activada, sin OP para nombres que no controles y un plugin de login si usas {sw.plugins ? sw.name : 'un software con plugins'}.
        </Notice>
      )}

      <Card title="Opciones relacionadas">
        <div className="switch-list">
          <Switch label="Whitelist" description="Solo entran los nombres autorizados." checked={draft.whitelist} onChange={(v) => update({ whitelist: v })} issues={issues} field="whitelist" />
          <Switch label="Aplicar whitelist al instante" description="Expulsa a quien se quite de la lista (enforce-whitelist)." checked={draft.enforceWhitelist} onChange={(v) => update({ enforceWhitelist: v })} issues={issues} field="enforceWhitelist" />
          <Switch label="Perfil seguro obligatorio" description="enforce-secure-profile (1.19+). Pensado para servidores con autenticación oficial." checked={draft.enforceSecureProfile} onChange={(v) => update({ enforceSecureProfile: v })} />
        </div>
        <div className="form-grid"><NumberInput label="Nivel de permisos de OP" hint="0-4. Reduce el nivel si no todos los OP necesitan control total." value={draft.opPermissionLevel} min={0} max={4} issues={issues} field="opPermissionLevel" onValue={(n) => update({ opPermissionLevel: n })} /></div>
      </Card>

      <Card title={`Notas para ${sw.name}`}>
        <ul className="plain-list muted small">
          <li>La propiedad <code>online-mode</code> vive en <code>server.properties</code> y funciona igual en Vanilla, Paper, Purpur, Fabric, Forge, NeoForge y Quilt.</li>
          <li>Si más adelante usas un proxy (por ejemplo Velocity o BungeeCord), la autenticación pasa al proxy y los servidores detrás suelen ir con <code>online-mode=false</code> y reenvío seguro de identidad. Eso queda fuera de este panel.</li>
          <li>Cambiar de modo en un mundo existente cambia los UUID: haz un backup antes.</li>
        </ul>
      </Card>

      <ApplyDraft />

      {confirmOffline && (
        <ConfirmDialog title="Desactivar autenticación oficial" confirmLabel="Entiendo el riesgo" danger onCancel={() => setConfirmOffline(false)} onConfirm={() => { update({ onlineMode: false }); setConfirmOffline(false); }}>
          <p>Cualquier persona podrá entrar con cualquier nombre. Se recomienda mantener la whitelist activada y no dar OP a nombres que no controles.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
