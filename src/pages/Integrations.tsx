import { useState } from 'react';
import { CloudDownload, CloudUpload, PlugZap } from 'lucide-react';
import { Badge, Button, Card, Notice, PageHeader, TextInput } from '../components/ui';
import { env, getAdminApiUrl, getManualToken, hasApiUrlOverride, setAdminApiUrl, setManualToken, validateApiUrl } from '../config/env';
import { errMsg } from '../lib/util';
import { AdminApi } from '../services/adminApi';
import { loadCloudDraft, saveCloudDraft, supabaseConfig } from '../services/supabase';
import { useAuth } from '../state/auth';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';

type Tone = 'green' | 'blue' | 'violet' | 'amber' | 'neutral';
const FEATURES: { name: string; needs: string; tone: Tone; note: string }[] = [
  { name: 'Diseño y validación de la configuración', needs: 'Ninguna', tone: 'green', note: 'Funciona ya en el navegador (borrador local, importación y descarga de server.properties).' },
  { name: 'Análisis de .jar, mundos (.zip) y hash de resource packs', needs: 'Ninguna', tone: 'green', note: 'Funciona ya en el navegador; nada se envía a ningún servidor.' },
  { name: 'Catálogos de Mojang, Fabric y Quilt; búsqueda en Modrinth', needs: 'Internet (APIs públicas)', tone: 'blue', note: 'Se consultan al pulsar el botón. Si el servicio no responde, se muestra el error.' },
  { name: 'Catálogos de Paper, Purpur, Forge y NeoForge', needs: 'API de administración', tone: 'violet', note: 'Los resuelve la API (por ejemplo, PaperMC exige una cabecera User-Agent que un navegador no puede fijar).' },
  { name: 'Estado, iniciar, detener, reiniciar', needs: 'API de administración', tone: 'violet', note: 'Sin API, el panel indica «Integración no disponible».' },
  { name: 'Consola, jugadores, archivos, mundos, backups, mods y plugins instalados', needs: 'API de administración', tone: 'violet', note: 'Diseñados y listos; muestran «Pendiente de conexión» hasta tener la API.' },
  { name: 'Inicio de sesión y usuarios autorizados', needs: 'Supabase', tone: 'amber', note: 'Sin Supabase el panel es abierto: no lo expongas con una API real sin autenticación.' },
  { name: 'Guardar el borrador en la nube y auditoría', needs: 'Supabase', tone: 'amber', note: 'Tablas y políticas RLS en supabase/schema.sql.' },
];

export default function Integrations() {
  const { api, apiUrl, connection, error, reconfigure } = useServer();
  const auth = useAuth();
  const { draft, replace } = useDraft();
  const toast = useToast();
  const sb = supabaseConfig();
  const [url, setUrl] = useState(apiUrl ?? '');
  const [token, setToken] = useState(getManualToken() ?? '');
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const urlErr = url.trim() ? validateApiUrl(url) : null;

  async function runTest() {
    const target = url.trim();
    if (!target || validateApiUrl(target)) return;
    setTesting(true); setTest(null);
    try {
      const probe = new AdminApi(target, async () => (auth.mode === 'signedIn' ? auth.getAccessToken() : getManualToken()));
      const h = await probe.health();
      setTest({ ok: Boolean(h.ok), text: h.ok ? `La API respondió correctamente${h.version ? ` (versión ${h.version})` : ''}.` : 'La API respondió, pero informa que no está sana.' });
    } catch (e) { setTest({ ok: false, text: errMsg(e) }); }
    setTesting(false);
  }

  function save() {
    if (urlErr) return;
    setAdminApiUrl(url.trim() || null);
    if (!sb.configured) setManualToken(token.trim() || null);
    reconfigure();
    toast.success(url.trim() ? 'URL guardada en este navegador. Reconectando…' : 'URL eliminada.');
  }

  return (
    <>
      <PageHeader title="Integraciones" description="Estado real de cada conexión externa y qué función depende de cada una." />

      <Card title="API de administración" actions={connection === 'connected' ? <Badge tone="green">Conectada</Badge> : connection === 'connecting' ? <Badge tone="blue">Conectando</Badge> : connection === 'error' ? <Badge tone="red">Sin respuesta</Badge> : <Badge tone="violet">Sin configurar</Badge>}>
        <p className="muted small">Es el servicio que corre en la máquina anfitriona y controla el proceso de Minecraft. El panel nunca guarda claves SSH ni credenciales de la máquina: solo habla con esta API por HTTPS.</p>
        {error && <Notice level="error" title="La última comprobación falló">{error}</Notice>}
        <TextInput label="URL de la API" placeholder="https://admin.tu-dominio.com" value={url} onChange={(e) => setUrl(e.target.value)} issues={urlErr ? [{ field: 'u', level: 'error', message: urlErr }] : []} field="u"
          hint={env.adminApiUrl ? `Valor de compilación: ${env.adminApiUrl}${hasApiUrlOverride() ? ' (sustituido por el guardado en este navegador)' : ''}` : 'También puede fijarse al compilar con VITE_ADMIN_API_URL.'} />
        {!sb.configured && <TextInput label="Token de acceso (solo esta sesión)" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} hint="Sin Supabase puedes usar un token que emita tu API. Se guarda en sessionStorage y se borra al cerrar la pestaña. No uses contraseñas de la máquina." />}
        <div className="row">
          <Button icon={<PlugZap size={16} />} loading={testing} disabled={!url.trim() || Boolean(urlErr)} onClick={() => void runTest()}>Probar conexión</Button>
          <Button variant="primary" disabled={Boolean(urlErr)} onClick={save}>Guardar</Button>
          {hasApiUrlOverride() && <Button variant="ghost" onClick={() => { setAdminApiUrl(null); setUrl(env.adminApiUrl ?? ''); reconfigure(); }}>Usar el valor de compilación</Button>}
        </div>
        {test && <Notice level={test.ok ? 'success' : 'error'}>{test.text}</Notice>}
        <p className="small faint">Conexión actual: {getAdminApiUrl() ?? 'ninguna'}. La API debe permitir CORS desde el origen de este panel (ver docs/API_ADMINISTRACION.md).</p>
      </Card>

      <Card title="Supabase" actions={sb.configured ? <Badge tone="green">Configurado</Badge> : <Badge tone={sb.error ? 'red' : 'violet'}>{sb.error ? 'Configuración inválida' : 'Sin configurar'}</Badge>}>
        {sb.error && <Notice level="error">{sb.error}</Notice>}
        {!sb.configured ? (
          <p className="muted small">Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> (clave anon/publishable, nunca la service_role) como variables del repositorio y vuelve a publicar. Pasos en docs/SUPABASE.md.</p>
        ) : (
          <>
            <p className="muted small">Sesión: {auth.mode === 'signedIn' ? `${auth.email} (${auth.role})` : auth.mode}. Las políticas RLS del archivo <code>supabase/schema.sql</code> deben estar aplicadas.</p>
            <div className="row">
              <Button icon={<CloudUpload size={16} />} disabled={auth.mode !== 'signedIn'} onClick={async () => { try { await saveCloudDraft(draft); toast.success('Borrador guardado en Supabase.'); } catch (e) { toast.error(errMsg(e)); } }}>Guardar borrador en la nube</Button>
              <Button icon={<CloudDownload size={16} />} disabled={auth.mode !== 'signedIn'} onClick={async () => { try { const d = await loadCloudDraft(); if (d) { replace(d); toast.success('Borrador cargado desde Supabase.'); } else toast.info('No hay un borrador guardado en la nube.'); } catch (e) { toast.error(errMsg(e)); } }}>Cargar borrador de la nube</Button>
            </div>
          </>
        )}
      </Card>

      <Card title="Qué funciona y qué depende de cada integración">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Función</th><th>Requiere</th><th>Situación</th></tr></thead>
            <tbody>{FEATURES.map((f) => (
              <tr key={f.name}><td><strong>{f.name}</strong></td><td><Badge tone={f.tone}>{f.needs}</Badge></td><td className="muted small">{f.note}</td></tr>
            ))}</tbody>
          </table>
        </div>
        {api === null && <Notice level="info">Ahora mismo no hay API configurada: todo lo marcado como «API de administración» aparece como pendiente de conexión.</Notice>}
      </Card>
    </>
  );
}
