import { useRef, useState } from 'react';
import { Hash } from 'lucide-react';
import { ApplyDraft } from '../components/ApplyDraft';
import { Badge, Button, Card, Notice, PageHeader, Switch, TextArea, TextInput } from '../components/ui';
import { errMsg, formatBytes } from '../lib/util';
import { useDraft } from '../state/draft';
import { useToast } from '../state/toast';

async function sha1Hex(file: File): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-1', await file.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function ResourcePacks() {
  const { draft, update, issues } = useDraft();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [hashing, setHashing] = useState(false);
  const [fileInfo, setFileInfo] = useState<string>();
  const mine = issues.filter((i) => ['resourcePackUrl', 'resourcePackSha1'].includes(i.field));
  const hasErr = mine.some((i) => i.level === 'error');
  const configured = Boolean(draft.resourcePackUrl.trim());

  async function compute(f: File) {
    if (f.size > 300 * 1024 * 1024) { toast.error('El archivo es demasiado grande para calcular el hash en el navegador.'); return; }
    setHashing(true);
    try { const h = await sha1Hex(f); update({ resourcePackSha1: h }); setFileInfo(`${f.name} · ${formatBytes(f.size)}`); toast.success('Hash SHA-1 calculado localmente.'); }
    catch (e) { toast.error(`No se pudo calcular el hash: ${errMsg(e)}`); }
    setHashing(false);
  }

  return (
    <>
      <PageHeader title="Resource packs" description="El servidor ofrece a los jugadores un resource pack alojado en una URL pública." />
      <Notice level="info" title="El servidor no aloja el archivo">Minecraft solo envía a los jugadores la URL y el hash. Sube tu .zip a un servicio con enlace directo y público (por ejemplo, un archivo adjunto de una release de GitHub) y pega aquí ese enlace. Los clientes suelen limitar el tamaño del pack (alrededor de 250 MB).</Notice>
      <Card title="Configuración">
        <TextInput label="URL del resource pack" placeholder="https://…/pack.zip" value={draft.resourcePackUrl} onChange={(e) => update({ resourcePackUrl: e.target.value.trim() })} issues={issues} field="resourcePackUrl" hint="Debe ser un enlace directo de descarga, no una página web." />
        <TextInput label="Hash SHA-1" placeholder="40 caracteres hexadecimales" value={draft.resourcePackSha1} onChange={(e) => update({ resourcePackSha1: e.target.value.trim().toLowerCase() })} issues={issues} field="resourcePackSha1" className="mono" hint="Permite a los clientes verificar y reutilizar el pack. Debe corresponder exactamente al archivo publicado." />
        <div className="row">
          <input ref={ref} type="file" accept=".zip" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void compute(f); e.target.value = ''; }} />
          <Button icon={<Hash size={16} />} loading={hashing} onClick={() => ref.current?.click()}>Calcular SHA-1 de un archivo local</Button>
          {fileInfo && <span className="small muted">{fileInfo}</span>}
        </div>
        <TextArea label="Mensaje al jugador (opcional)" hint="resource-pack-prompt: se muestra al ofrecer el pack (admite códigos &)." value={draft.resourcePackPrompt} onChange={(e) => update({ resourcePackPrompt: e.target.value })} rows={2} />
        <div className="switch-list">
          <Switch label="Obligatorio" description="require-resource-pack: quien lo rechace es expulsado. Solo tiene sentido con URL válida." checked={draft.resourcePackRequired} onChange={(v) => update({ resourcePackRequired: v })} issues={issues} field="resourcePackUrl" />
        </div>
      </Card>
      <Card title="Estado">
        <div className="row"><Badge tone={!configured ? 'neutral' : hasErr ? 'red' : 'green'}>{!configured ? 'Sin resource pack' : hasErr ? 'Configuración con errores' : 'Configuración válida'}</Badge><span className="small muted">La validación es de formato: no se descarga el archivo ni se comprueba que la URL responda (el navegador no puede hacerlo de forma fiable). Los jugadores verán el resultado real al conectarse.</span></div>
      </Card>
      <ApplyDraft />
    </>
  );
}
