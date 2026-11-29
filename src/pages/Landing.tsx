import { Link } from 'react-router-dom';
import { Archive, Cable, FolderOpen, Globe, Package, Puzzle, ShieldCheck, SlidersHorizontal, Terminal, Users } from 'lucide-react';
import { HeroBlocks, Wordmark } from '../components/Logo';
import { StatusBadge } from '../components/StatusBadge';
import { Badge } from '../components/ui';
import { supabaseConfig } from '../services/supabase';
import { useServer } from '../state/server';

export default function Landing() {
  const { connection, apiUrl, uiState } = useServer();
  const sb = supabaseConfig();
  const api = connection === 'connected' ? <Badge tone="green">Conectada</Badge>
    : connection === 'connecting' ? <Badge tone="blue">Conectando</Badge>
    : connection === 'error' ? <Badge tone="red">Sin respuesta</Badge>
    : <Badge tone="violet">Sin configurar</Badge>;

  return (
    <div className="landing">
      <header className="landing-nav">
        <Wordmark />
        <Link to="/panel" className="btn btn-secondary">Entrar al panel</Link>
      </header>

      <section className="hero">
        <div>
          <h1>Chetos<span>Minecraft</span></h1>
          <p className="lead muted">Panel privado para crear, configurar y administrar el servidor de Minecraft de tu grupo. Un solo servidor, con tu propia configuración, mods, mundos y copias de seguridad.</p>
          <div className="hero-actions">
            <Link to="/panel" className="btn btn-primary">Entrar al panel</Link>
            <Link to="/panel/integraciones" className="btn btn-secondary">Ver estado de las conexiones</Link>
          </div>
        </div>
        <HeroBlocks />
      </section>

      <section className="landing-section" aria-labelledby="estado">
        <div>
          <h2 id="estado">Qué está conectado ahora mismo</h2>
          <p className="muted small">Este panel solo muestra información real. Lo que aún no está conectado aparece como pendiente.</p>
        </div>
        <div className="integration-grid">
          <div className="integration"><strong>Panel web</strong><div><Badge tone="green">Activo</Badge></div><span className="muted small">Interfaz y configuración local funcionando.</span></div>
          <div className="integration"><strong>API de administración</strong><div>{api}</div><span className="muted small">{apiUrl ? new URL(apiUrl).host : 'Controla el servidor real desde tu máquina anfitriona.'}</span></div>
          <div className="integration"><strong>Supabase</strong><div>{sb.configured ? <Badge tone="green">Configurado</Badge> : <Badge tone={sb.error ? 'red' : 'violet'}>{sb.error ? 'Configuración inválida' : 'Sin configurar'}</Badge>}</div><span className="muted small">{sb.error ?? 'Inicio de sesión y datos persistentes del panel.'}</span></div>
          <div className="integration"><strong>Servidor Minecraft</strong><div><StatusBadge state={uiState} /></div><span className="muted small">Estado informado por la API, no inventado.</span></div>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="funciones">
        <h2 id="funciones">Qué incluye</h2>
        <ul className="feature-list">
          <li><SlidersHorizontal size={20} /><span><strong>Configuración completa</strong><span className="muted">Edita todas las propiedades, valida valores y exporta tu server.properties.</span></span></li>
          <li><Package size={20} /><span><strong>Software y versiones</strong><span className="muted">Vanilla, Paper, Purpur, Fabric, Forge, NeoForge y Quilt con catálogos oficiales.</span></span></li>
          <li><Puzzle size={20} /><span><strong>Mods y plugins</strong><span className="muted">Analiza archivos .jar antes de subirlos y busca en Modrinth.</span></span></li>
          <li><Terminal size={20} /><span><strong>Consola en directo</strong><span className="muted">Registros con filtros y comandos autorizados, sin acceso al sistema.</span></span></li>
          <li><Users size={20} /><span><strong>Jugadores</strong><span className="muted">Whitelist, OP, expulsiones y bloqueos con confirmación.</span></span></li>
          <li><Globe size={20} /><span><strong>Mundos y backups</strong><span className="muted">Valida un mundo antes de importarlo y restaura copias con seguridad.</span></span></li>
          <li><FolderOpen size={20} /><span><strong>Archivos</strong><span className="muted">Explorador y editor de texto limitado al directorio del servidor.</span></span></li>
          <li><ShieldCheck size={20} /><span><strong>Acceso privado</strong><span className="muted">Inicio de sesión con Supabase y lista de usuarios autorizados.</span></span></li>
          <li><Archive size={20} /><span><strong>Ciclo de vida</strong><span className="muted">Reinicios programados con avisos y recuperación acotada.</span></span></li>
          <li><Cable size={20} /><span><strong>Arquitectura separada</strong><span className="muted">Frontend estático, API y máquina anfitriona independientes.</span></span></li>
        </ul>
      </section>
    </div>
  );
}
