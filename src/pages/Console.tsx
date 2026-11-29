import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Eraser, Pause, Play, PlugZap, RefreshCw, Search, Send } from 'lucide-react';
import { Badge, Button, Card, Notice, PageHeader } from '../components/ui';
import { errMsg } from '../lib/util';
import { useServer } from '../state/server';
import { useToast } from '../state/toast';

type Level = 'info' | 'warn' | 'error' | 'cmd' | 'sys';
interface Line { id: number; text: string; level: Level }
type Conn = 'idle' | 'connecting' | 'connected' | 'closed' | 'error';

const MAX_LINES = 2000;
const MAX_RETRIES = 3;
let lineId = 0;

function detect(text: string): Level {
  if (/\b(ERROR|SEVERE|FATAL)\b/.test(text) || /Exception/.test(text)) return 'error';
  if (/\bWARN(ING)?\b/.test(text)) return 'warn';
  return 'info';
}
const mk = (text: string, level?: Level): Line => ({ id: ++lineId, text, level: level ?? detect(text) });
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRe(term)})`, 'ig'));
  return <>{parts.map((p, i) => (p.toLowerCase() === term.toLowerCase() ? <mark key={i}>{p}</mark> : p))}</>;
}

export default function ConsolePage() {
  const { api, uiState, connection } = useServer();
  const toast = useToast();
  const [lines, setLines] = useState<Line[]>([]);
  const [conn, setConn] = useState<Conn>('idle');
  const [paused, setPaused] = useState(false);
  const [buffered, setBuffered] = useState(0);
  const [levels, setLevels] = useState<Record<'info' | 'warn' | 'error', boolean>>({ info: true, warn: true, error: true });
  const [search, setSearch] = useState('');
  const [cmd, setCmd] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pausedRef = useRef(false);
  const bufRef = useRef<Line[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const push = useCallback((newLines: Line[]) => {
    if (pausedRef.current) { bufRef.current.push(...newLines); setBuffered(bufRef.current.length); return; }
    setLines((l) => [...l, ...newLines].slice(-MAX_LINES));
  }, []);

  useEffect(() => { pausedRef.current = paused; }, [paused]);

  // Conexión real: historial inicial + WebSocket con ticket de un solo uso.
  useEffect(() => {
    if (!api || connection !== 'connected') { setConn('idle'); return; }
    let closed = false;
    let ws: WebSocket | null = null;
    setConn('connecting');
    (async () => {
      try {
        try {
          const h = await api.consoleHistory(200);
          if (!closed) setLines(h.lines.map((t) => mk(t)).slice(-MAX_LINES));
        } catch { /* el historial es opcional */ }
        const { url, ticket } = await api.consoleTicket();
        if (!/^wss:\/\//.test(url) && !/^ws:\/\/(localhost|127\.0\.0\.1)/.test(url)) throw new Error('La API devolvió una URL de consola insegura (se exige wss://).');
        if (closed) return;
        ws = new WebSocket(`${url}${url.includes('?') ? '&' : '?'}ticket=${encodeURIComponent(ticket)}`);
        ws.onopen = () => { if (!closed) { setConn('connected'); push([mk('Conectado a la consola del servidor.', 'sys')]); } };
        ws.onmessage = (ev) => {
          const raw = typeof ev.data === 'string' ? ev.data : '';
          let texts: string[] = [raw];
          try { const j = JSON.parse(raw) as { line?: string; lines?: string[] }; if (j.lines) texts = j.lines; else if (typeof j.line === 'string') texts = [j.line]; } catch { /* texto plano */ }
          push(texts.filter(Boolean).map((t) => mk(t)));
        };
        ws.onerror = () => { if (!closed) setConn('error'); };
        ws.onclose = () => { if (!closed) setConn('closed'); };
      } catch (e) {
        if (!closed) { setConn('error'); push([mk(`No se pudo conectar a la consola: ${errMsg(e)}`, 'sys')]); }
      }
    })();
    return () => { closed = true; ws?.close(); };
  }, [api, connection, attempt, push]);

  // Reintento automático acotado.
  useEffect(() => {
    if ((conn === 'closed' || conn === 'error') && attempt < MAX_RETRIES && connection === 'connected') {
      const t = setTimeout(() => setAttempt((a) => a + 1), 2500 * (attempt + 1));
      return () => clearTimeout(t);
    }
  }, [conn, attempt, connection]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return lines.filter((l) => (l.level === 'cmd' || l.level === 'sys' || levels[l.level]) && (!term || l.text.toLowerCase().includes(term)));
  }, [lines, levels, search]);

  useEffect(() => {
    const el = boxRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [visible]);

  function resume() {
    setPaused(false);
    pausedRef.current = false;
    const b = bufRef.current;
    bufRef.current = [];
    setBuffered(0);
    if (b.length) setLines((l) => [...l, ...b].slice(-MAX_LINES));
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = cmd.trim().replace(/^\//, '');
    // eslint-disable-next-line no-control-regex
    if (!text || text.length > 256 || /[\u0000-\u001f]/.test(text)) { toast.warn('El comando está vacío, supera 256 caracteres o contiene caracteres de control.'); return; }
    if (!api || conn !== 'connected') { toast.warn('Pendiente de conexión: no se envió ningún comando.'); return; }
    setSending(true);
    try {
      await api.sendCommand(text);
      push([mk(`> ${text}`, 'cmd')]);
      setHistory((h) => [text, ...h.filter((x) => x !== text)].slice(0, 50));
      setHistIdx(-1);
      setCmd('');
    } catch (err) {
      toast.error(`La API rechazó el comando: ${errMsg(err)}`);
    } finally {
      setSending(false);
    }
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); const i = Math.min(histIdx + 1, history.length - 1); setHistIdx(i); setCmd(history[i]); }
    if (e.key === 'ArrowDown') { e.preventDefault(); const i = histIdx - 1; setHistIdx(i); setCmd(i >= 0 ? history[i] : ''); }
  }

  const connBadge = conn === 'connected' ? <Badge tone="green">Conectada</Badge>
    : conn === 'connecting' ? <Badge tone="blue">Conectando</Badge>
    : conn === 'error' ? <Badge tone="red">Error de conexión</Badge>
    : conn === 'closed' ? <Badge tone="amber">Desconectada</Badge>
    : <Badge tone="violet">{uiState === 'unavailable' ? 'Integración no disponible' : 'Inactiva'}</Badge>;

  return (
    <>
      <PageHeader title="Consola" description="Registros del servidor en directo y envío de comandos autorizados." actions={connBadge} />
      {!api && <Notice level="info" title="Pendiente de conexión">La consola mostrará los registros reales cuando la API de administración esté conectada (<code>POST /v1/console/ticket</code> y WebSocket). Hasta entonces no se muestra ningún registro.</Notice>}
      <Card>
        <div className="row">
          <div className="search">
            <Search size={16} aria-hidden />
            <input className="input" placeholder="Buscar en el registro" aria-label="Buscar en el registro" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="chip-row" role="group" aria-label="Filtrar por nivel">
            {(['info', 'warn', 'error'] as const).map((k) => (
              <button key={k} className="chip" aria-pressed={levels[k]} onClick={() => setLevels((s) => ({ ...s, [k]: !s[k] }))}>
                {k === 'info' ? 'Info' : k === 'warn' ? 'Avisos' : 'Errores'}
              </button>
            ))}
          </div>
          {paused ? <Button size="sm" icon={<Play size={15} />} onClick={resume}>Reanudar{buffered ? ` (${buffered})` : ''}</Button>
            : <Button size="sm" icon={<Pause size={15} />} onClick={() => setPaused(true)}>Pausar</Button>}
          <Button size="sm" icon={<Eraser size={15} />} onClick={() => setLines([])} title="Solo limpia la vista; no borra los registros del servidor.">Limpiar vista</Button>
          {(conn === 'closed' || conn === 'error') && attempt >= MAX_RETRIES && <Button size="sm" icon={<RefreshCw size={15} />} onClick={() => setAttempt(0)}>Reconectar</Button>}
        </div>
        <div className="console" ref={boxRef} role="log" aria-live="off" tabIndex={0} aria-label="Registro de la consola"
          onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
          {visible.length === 0 ? (
            <div className="console-empty"><div><PlugZap size={22} style={{ margin: '0 auto 8px' }} /><div>{lines.length === 0 ? (conn === 'connected' ? 'Esperando registros del servidor…' : 'Sin registros: no hay conexión con la consola.') : 'Ningún registro coincide con los filtros.'}</div></div></div>
          ) : visible.map((l) => (
            <div key={l.id} className={`log-line ${l.level === 'warn' ? 'lv-warn' : l.level === 'error' ? 'lv-error' : l.level === 'cmd' ? 'lv-cmd' : l.level === 'sys' ? 'lv-sys' : ''}`}><Highlight text={l.text} term={search.trim()} /></div>
          ))}
        </div>
        <form className="cmdbar" onSubmit={(e) => void send(e)}>
          <input className="input" aria-label="Comando de Minecraft" placeholder={conn === 'connected' ? 'Comando de Minecraft (sin /), por ejemplo: list' : 'Consola sin conexión'} value={cmd} disabled={conn !== 'connected'}
            onChange={(e) => setCmd(e.target.value)} onKeyDown={onKey} autoComplete="off" spellCheck={false} maxLength={256} />
          <Button type="submit" variant="primary" icon={<Send size={16} />} disabled={conn !== 'connected' || !cmd.trim()} loading={sending}>Enviar</Button>
        </form>
        <p className="small faint">Solo se envían comandos del propio servidor Minecraft; la API los valida contra una lista autorizada y nunca ejecuta comandos del sistema operativo. Usa ↑ ↓ para recorrer el historial de esta sesión ({history.length}).</p>
      </Card>
    </>
  );
}
