import { useRef, useState } from 'react';
import { Copy, CloudDownload, FileUp, RotateCcw } from 'lucide-react';
import { ApplyDraft } from '../components/ApplyDraft';
import { MotdPreview } from '../components/Motd';
import { ConfirmDialog } from '../components/Modal';
import { Button, Card, Notice, NumberInput, PageHeader, SelectInput, Slider, Switch, Tabs, TextArea, TextInput } from '../components/ui';
import { DEFAULT_DRAFT, DIFFICULTIES, GAMEMODES, LEVEL_TYPES, draftFromProperties, motdVisibleLength, parseProperties, serializeServerProperties } from '../lib/draft';
import { getSoftware } from '../lib/software';
import { copyText, errMsg } from '../lib/util';
import { useDraft } from '../state/draft';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';

type Tab = 'general' | 'jugadores' | 'juego' | 'mundo' | 'rendimiento' | 'archivo';
const TABS: { id: Tab; label: string }[] = [
  { id: 'general', label: 'General' }, { id: 'jugadores', label: 'Jugadores y acceso' }, { id: 'juego', label: 'Juego' },
  { id: 'mundo', label: 'Mundo y spawn' }, { id: 'rendimiento', label: 'Rendimiento y red' }, { id: 'archivo', label: 'server.properties' },
];
const DIFF_LABEL = { peaceful: 'Pacífico', easy: 'Fácil', normal: 'Normal', hard: 'Difícil' } as const;
const GM_LABEL = { survival: 'Supervivencia', creative: 'Creativo', adventure: 'Aventura', spectator: 'Espectador' } as const;
const LT_LABEL: Record<string, string> = { 'minecraft:normal': 'Normal', 'minecraft:flat': 'Superplano', 'minecraft:large_biomes': 'Biomas grandes', 'minecraft:amplified': 'Amplificado' };

export default function Config() {
  const { draft, issues, update, replace, reset } = useDraft();
  const { api } = useServer();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('general');
  const [confirmReset, setConfirmReset] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sw = getSoftware(draft.software);
  const text = serializeServerProperties(draft);

  async function importFile(file: File) {
    if (file.size > 256 * 1024) { toast.error('El archivo es demasiado grande para ser un server.properties.'); return; }
    const r = draftFromProperties(draft, parseProperties(await file.text()));
    replace(r.draft);
    toast.success(`Importadas ${r.applied.length} propiedades${r.skipped.length ? `; se ignoraron ${r.skipped.length} con valores inválidos (${r.skipped.join(', ')})` : ''}.`);
  }

  async function loadFromServer() {
    if (!api) return;
    setLoading(true);
    try {
      const c = await api.getConfig();
      const r = draftFromProperties(draft, c.properties);
      replace({ ...r.draft, ramMb: c.ramMb ?? r.draft.ramMb, mcVersion: c.mcVersion ?? r.draft.mcVersion });
      toast.success(`Configuración actual cargada desde el servidor (${r.applied.length} propiedades).`);
    } catch (e) {
      toast.error(`No se pudo leer la configuración: ${errMsg(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader title="Configuración del servidor" description="Diseña la configuración completa y aplícala a la instancia real cuando estés listo."
        actions={<>
          <input ref={fileRef} type="file" accept=".properties,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
          <Button size="sm" icon={<FileUp size={15} />} onClick={() => fileRef.current?.click()}>Importar server.properties</Button>
          <Button size="sm" icon={<CloudDownload size={15} />} loading={loading} disabled={!api} title={api ? undefined : 'Pendiente de conexión con la API'} onClick={() => void loadFromServer()}>Cargar del servidor</Button>
          <Button size="sm" variant="ghost" icon={<RotateCcw size={15} />} onClick={() => setConfirmReset(true)}>Restablecer</Button>
        </>} />
      <Notice level="info">Es un borrador: se guarda solo en este navegador y no cambia nada en el servidor hasta que lo apliques. No todas las propiedades existen en todas las versiones o softwares (software elegido: <strong>{sw.name}</strong>).</Notice>

      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'general' && (
        <Card title="Identidad">
          <div className="form-grid">
            <TextInput label="Nombre del servidor" hint="Solo para el panel; no es una propiedad de Minecraft." value={draft.name} maxLength={60} issues={issues} field="name" onChange={(e) => update({ name: e.target.value })} />
            <TextInput label="Versión de Minecraft" hint="Se elige en la sección Software." value={draft.mcVersion || 'Sin elegir'} readOnly />
          </div>
          <TextArea label="Descripción (interna)" hint="Notas para tu grupo. Tampoco se envía a Minecraft." value={draft.description} onChange={(e) => update({ description: e.target.value })} rows={3} />
          <TextInput label="MOTD (mensaje en la lista de servidores)" hint={`Usa & para colores (&a verde, &l negrita, &r reiniciar). ${motdVisibleLength(draft.motd)} caracteres visibles.`} value={draft.motd} issues={issues} field="motd" onChange={(e) => update({ motd: e.target.value })} />
          <MotdPreview text={draft.motd} />
        </Card>
      )}

      {tab === 'jugadores' && (
        <Card title="Jugadores y acceso">
          <div className="form-grid">
            <Slider label="Límite de jugadores" value={draft.maxPlayers} min={1} max={100} issues={issues} field="maxPlayers" onChange={(n) => update({ maxPlayers: n })} />
            <NumberInput label="Nivel de permisos de OP" hint="0-4. El nivel 4 permite todos los comandos." value={draft.opPermissionLevel} min={0} max={4} issues={issues} field="opPermissionLevel" onValue={(n) => update({ opPermissionLevel: n })} />
            <NumberInput label="Expulsar por inactividad" hint="Minutos sin actividad. 0 = desactivado." value={draft.playerIdleTimeout} min={0} suffix="min" issues={issues} field="playerIdleTimeout" onValue={(n) => update({ playerIdleTimeout: n })} />
          </div>
          <div className="switch-list">
            <Switch label="Whitelist" description="Solo pueden entrar los jugadores autorizados. Muy recomendable en un servidor privado." checked={draft.whitelist} onChange={(v) => update({ whitelist: v })} issues={issues} field="whitelist" />
            <Switch label="Aplicar whitelist al instante" description="Expulsa a quien deje de estar en la whitelist (enforce-whitelist)." checked={draft.enforceWhitelist} onChange={(v) => update({ enforceWhitelist: v })} issues={issues} field="enforceWhitelist" />
            <Switch label="Autenticación oficial (online-mode)" description="Desactivarlo permite cuentas no premium pero abre la puerta a suplantaciones. Más detalle en la sección Autenticación." checked={draft.onlineMode} onChange={(v) => update({ onlineMode: v })} issues={issues} field="onlineMode" />
            <Switch label="Perfil seguro obligatorio" description="enforce-secure-profile: exige clientes con firma de Mojang (versiones 1.19+)." checked={draft.enforceSecureProfile} onChange={(v) => update({ enforceSecureProfile: v })} />
            <Switch label="PvP" description="Permite que los jugadores se hagan daño entre sí." checked={draft.pvp} onChange={(v) => update({ pvp: v })} />
          </div>
        </Card>
      )}

      {tab === 'juego' && (
        <Card title="Reglas de juego">
          <div className="form-grid">
            <SelectInput label="Dificultad" value={draft.difficulty} onChange={(e) => update({ difficulty: e.target.value as typeof draft.difficulty })} options={DIFFICULTIES.map((d) => ({ value: d, label: DIFF_LABEL[d] }))} />
            <SelectInput label="Modo de juego por defecto (gamemode)" value={draft.gamemode} onChange={(e) => update({ gamemode: e.target.value as typeof draft.gamemode })} options={GAMEMODES.map((g) => ({ value: g, label: GM_LABEL[g] }))} />
          </div>
          <div className="switch-list">
            <Switch label="Forzar modo de juego" description="force-gamemode: aplica el modo por defecto cada vez que alguien entra." checked={draft.forceGamemode} onChange={(v) => update({ forceGamemode: v })} />
            <Switch label="Hardcore" description="Un solo intento: al morir, el jugador queda en espectador. Fuerza dificultad difícil." checked={draft.hardcore} onChange={(v) => update({ hardcore: v })} issues={issues} field="difficulty" />
            <Switch label="Permitir vuelo" description="allow-flight: evita expulsar a quien vuele por mods o ítems. Reduce la protección anti-trampas." checked={draft.allowFlight} onChange={(v) => update({ allowFlight: v })} />
            <Switch label="Bloques de comandos" description="enable-command-block: actívalo solo si los necesitas." checked={draft.enableCommandBlock} onChange={(v) => update({ enableCommandBlock: v })} />
          </div>
        </Card>
      )}

      {tab === 'mundo' && (
        <>
          <Card title="Mundo">
            <div className="form-grid">
              <TextInput label="Nombre de la carpeta del mundo (level-name)" hint="Cambiarlo hace que el servidor cargue (o genere) otro mundo." value={draft.levelName} issues={issues} field="levelName" onChange={(e) => update({ levelName: e.target.value })} />
              <TextInput label="Semilla (level-seed)" hint="Solo se usa al generar un mundo nuevo. Vacío = aleatoria." value={draft.levelSeed} onChange={(e) => update({ levelSeed: e.target.value })} />
              <SelectInput label="Tipo de mundo (level-type)" hint="Solo afecta a mundos nuevos." value={draft.levelType} onChange={(e) => update({ levelType: e.target.value })} options={LEVEL_TYPES.map((t) => ({ value: t, label: LT_LABEL[t] }))} />
              <NumberInput label="Tamaño máximo del mundo" hint="Radio máximo en bloques (max-world-size)." value={draft.maxWorldSize} min={1} max={29999984} suffix="bloques" issues={issues} field="maxWorldSize" onValue={(n) => update({ maxWorldSize: n })} />
            </div>
            <div className="switch-list">
              <Switch label="Generar estructuras" description="Aldeas, templos, fortalezas… (generate-structures)." checked={draft.generateStructures} onChange={(v) => update({ generateStructures: v })} />
              <Switch label="Permitir el Nether" description="allow-nether" checked={draft.allowNether} onChange={(v) => update({ allowNether: v })} />
            </div>
          </Card>
          <Card title="Spawn y entidades">
            <div className="form-grid">
              <Slider label="Protección del spawn" hint="Radio en bloques donde solo los OP pueden construir. 0 la desactiva." value={draft.spawnProtection} min={0} max={64} unit="bloques" issues={issues} field="spawnProtection" onChange={(n) => update({ spawnProtection: n })} />
              <Slider label="Rango de entidades" hint="entity-broadcast-range-percentage. Bajarlo mejora el rendimiento." value={draft.entityBroadcastRange} min={10} max={500} step={10} unit="%" issues={issues} field="entityBroadcastRange" onChange={(n) => update({ entityBroadcastRange: n })} />
            </div>
            <div className="switch-list">
              <Switch label="Monstruos hostiles" checked={draft.spawnMonsters} onChange={(v) => update({ spawnMonsters: v })} />
              <Switch label="Animales" checked={draft.spawnAnimals} onChange={(v) => update({ spawnAnimals: v })} />
              <Switch label="Aldeanos y NPC" checked={draft.spawnNpcs} onChange={(v) => update({ spawnNpcs: v })} />
            </div>
          </Card>
        </>
      )}

      {tab === 'rendimiento' && (
        <Card title="Rendimiento y red">
          {(draft.software === 'paper' || draft.software === 'purpur') && <Notice level="info">{sw.name} añade ajustes de rendimiento propios en archivos como <code>config/paper-global.yml</code>; podrás editarlos desde la sección Archivos.</Notice>}
          <div className="form-grid">
            <Slider label="Distancia de renderizado" hint="view-distance, en chunks." value={draft.viewDistance} min={3} max={32} unit="chunks" issues={issues} field="viewDistance" onChange={(n) => update({ viewDistance: n })} />
            <Slider label="Distancia de simulación" hint="simulation-distance: chunks que procesan entidades y cultivos." value={draft.simulationDistance} min={3} max={32} unit="chunks" issues={issues} field="simulationDistance" onChange={(n) => update({ simulationDistance: n })} />
            <NumberInput label="Puerto del servidor" hint="Debe estar abierto en el firewall de la máquina anfitriona." value={draft.serverPort} min={1024} max={65535} issues={issues} field="serverPort" onValue={(n) => update({ serverPort: n })} />
            <NumberInput label="Umbral de compresión de red" hint="-1 desactiva la compresión." value={draft.networkCompression} min={-1} suffix="bytes" issues={issues} field="networkCompression" onValue={(n) => update({ networkCompression: n })} />
            <NumberInput label="Tiempo máximo por tick" hint="Milisegundos antes de cerrar un servidor colgado. -1 lo desactiva." value={draft.maxTickTime} min={-1} suffix="ms" issues={issues} field="maxTickTime" onValue={(n) => update({ maxTickTime: n })} />
          </div>
        </Card>
      )}

      {tab === 'archivo' && (
        <Card title="Vista previa de server.properties" subtitle="Es exactamente lo que se enviaría o descargaría." actions={<Button size="sm" icon={<Copy size={15} />} onClick={async () => { if (await copyText(text)) toast.success('Copiado.'); else toast.error('No se pudo copiar.'); }}>Copiar</Button>}>
          <pre className="preview" tabIndex={0}>{text}</pre>
        </Card>
      )}

      <ApplyDraft />

      {confirmReset && (
        <ConfirmDialog title="Restablecer el borrador" confirmLabel="Restablecer" danger onCancel={() => setConfirmReset(false)} onConfirm={() => { reset(); setConfirmReset(false); toast.info('Borrador restablecido a los valores por defecto.'); }}>
          <p>Se perderán los cambios del borrador guardado en este navegador (no afecta al servidor). Nombre por defecto: «{DEFAULT_DRAFT.name}».</p>
        </ConfirmDialog>
      )}
    </>
  );
}
