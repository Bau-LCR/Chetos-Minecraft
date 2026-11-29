import { useState } from 'react';
import { Download, Rocket } from 'lucide-react';
import { draftToProperties, hasErrors, serializeServerProperties } from '../lib/draft';
import { downloadText, errMsg } from '../lib/util';
import { writeAudit } from '../services/supabase';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';
import { ConfirmDialog } from './Modal';
import { Button, Card, IssueList, Notice } from './ui';

/** Revisa el borrador y lo envía a la API. Sin API conectada solo permite exportar. */
export function ApplyDraft({ scope = 'config' }: { scope?: 'config' | 'lifecycle' }) {
  const { draft, issues } = useDraft();
  const { api, status, refresh } = useServer();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'on-next-restart' | 'restart-now'>('on-next-restart');
  const [busy, setBusy] = useState(false);

  const blocking = hasErrors(issues);
  const needsVersion = scope === 'config' && !draft.mcVersion;
  const reason = !api ? 'Pendiente de conexión: la API de administración no está configurada.'
    : blocking ? 'Corrige los errores marcados en rojo antes de aplicar.'
    : needsVersion ? 'Elige una versión de Minecraft en la sección Software.'
    : null;

  async function apply() {
    if (!api) return;
    setBusy(true);
    try {
      if (scope === 'config') {
        const r = await api.applyConfig({ properties: draftToProperties(draft), software: draft.software, mcVersion: draft.mcVersion, ramMb: draft.ramMb, applyMode: mode });
        toast.success(r?.restartRequired ? 'Configuración enviada. Se aplicará en el próximo reinicio.' : 'Configuración enviada a la API.');
      }
      await api.applyLifecycle({ schedule: draft.schedule, recovery: draft.recovery });
      if (scope === 'lifecycle') toast.success('Programación enviada a la API.');
      void writeAudit(`draft.apply.${scope}`);
      await refresh();
      setOpen(false);
    } catch (e) {
      toast.error(`La API rechazó los cambios: ${errMsg(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const running = status?.state === 'online';
  return (
    <Card title={scope === 'config' ? 'Aplicar al servidor' : 'Guardar programación'} subtitle="Los cambios de esta sección son un borrador guardado en este navegador hasta que los apliques.">
      {issues.length > 0 && <IssueList issues={issues.filter((i) => i.level !== 'info')} />}
      {reason && <Notice level="info">{reason}</Notice>}
      <div className="row">
        <Button variant="primary" icon={<Rocket size={16} />} disabled={Boolean(reason)} onClick={() => (scope === 'config' ? setOpen(true) : void apply())} loading={busy && scope === 'lifecycle'}>
          {scope === 'config' ? 'Aplicar al servidor…' : 'Guardar en el servidor'}
        </Button>
        {scope === 'config' && (
          <Button icon={<Download size={16} />} onClick={() => downloadText('server.properties', serializeServerProperties(draft))}>Descargar server.properties</Button>
        )}
      </div>
      {open && (
        <ConfirmDialog title="Aplicar configuración" confirmLabel="Aplicar" busy={busy} onCancel={() => setOpen(false)} onConfirm={() => void apply()}>
          <p>Se enviará la configuración completa a la API de administración, que la validará antes de escribir ningún archivo.</p>
          {running && <Notice level="warn">El servidor está en línea. Reiniciarlo desconectará a los jugadores.</Notice>}
          <div className="stack-sm">
            <label className="row"><input type="radio" name="mode" checked={mode === 'on-next-restart'} onChange={() => setMode('on-next-restart')} /> Aplicar en el próximo reinicio</label>
            <label className="row"><input type="radio" name="mode" checked={mode === 'restart-now'} onChange={() => setMode('restart-now')} /> Reiniciar ahora para aplicar (guarda el mundo antes)</label>
          </div>
        </ConfirmDialog>
      )}
    </Card>
  );
}
