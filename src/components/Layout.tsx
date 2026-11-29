import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import {
  Archive, Cable, CalendarClock, Cpu, FolderOpen, Globe, LayoutDashboard, LogOut, Menu, Package, Palette, Plug, Puzzle, ShieldCheck, SlidersHorizontal, Terminal, Users, X,
} from 'lucide-react';
import { Wordmark } from './Logo';
import { StatusBadge } from './StatusBadge';
import { Badge } from './ui';
import { useAuth } from '../state/auth';
import { useServer } from '../state/server';

interface NavItem { to: string; label: string; icon: ComponentType<{ size?: number }>; end?: boolean }

const NAV: { title: string; items: NavItem[] }[] = [
  { title: 'Operación', items: [
    { to: '/panel', label: 'Panel', icon: LayoutDashboard, end: true },
    { to: '/panel/consola', label: 'Consola', icon: Terminal },
    { to: '/panel/jugadores', label: 'Jugadores', icon: Users },
  ] },
  { title: 'Servidor', items: [
    { to: '/panel/configuracion', label: 'Configuración', icon: SlidersHorizontal },
    { to: '/panel/software', label: 'Software y versión', icon: Package },
    { to: '/panel/autenticacion', label: 'Autenticación', icon: ShieldCheck },
    { to: '/panel/recursos', label: 'RAM y recursos', icon: Cpu },
    { to: '/panel/ciclo', label: 'Ciclo de vida', icon: CalendarClock },
  ] },
  { title: 'Contenido', items: [
    { to: '/panel/mods', label: 'Mods', icon: Puzzle },
    { to: '/panel/plugins', label: 'Plugins', icon: Plug },
    { to: '/panel/mundos', label: 'Mundos', icon: Globe },
    { to: '/panel/resource-packs', label: 'Resource packs', icon: Palette },
    { to: '/panel/archivos', label: 'Archivos', icon: FolderOpen },
    { to: '/panel/backups', label: 'Backups', icon: Archive },
  ] },
  { title: 'Sistema', items: [{ to: '/panel/integraciones', label: 'Integraciones', icon: Cable }] },
];

export function PanelLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { uiState, connection, apiUrl, lastCheck } = useServer();
  const auth = useAuth();

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  const connLabel = connection === 'unconfigured' ? 'API sin configurar'
    : connection === 'connected' ? 'API conectada'
    : connection === 'connecting' ? 'Conectando con la API…'
    : 'API sin respuesta';

  return (
    <div className="shell">
      <aside className={open ? 'sidebar open' : 'sidebar'} aria-label="Navegación principal">
        <Link to="/" className="sidebar-brand"><Wordmark /></Link>
        {NAV.map((g) => (
          <nav key={g.title} className="nav-group" aria-label={g.title}>
            <div className="nav-title">{g.title}</div>
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <i.icon size={18} />
                {i.label}
              </NavLink>
            ))}
          </nav>
        ))}
        <div className="sidebar-foot">
          <div className="conn-card">
            <strong>{connLabel}</strong>
            <span className="muted">{apiUrl ? new URL(apiUrl).host : 'Sin conexión con el servidor real'}</span>
            {lastCheck && <span className="faint">Última comprobación: {lastCheck.toLocaleTimeString('es')}</span>}
          </div>
          {auth.mode === 'signedIn' && (
            <button className="btn btn-ghost btn-sm" onClick={() => void auth.signOut()}><LogOut size={16} />Cerrar sesión ({auth.email})</button>
          )}
        </div>
      </aside>
      <div className={open ? 'scrim show' : 'scrim'} onClick={() => setOpen(false)} aria-hidden />
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <StatusBadge state={uiState} />
          <span className="topbar-info">{connLabel}</span>
          <span className="grow" />
          {apiUrl && auth.mode === 'disabled' && (
            <Link to="/panel/integraciones" style={{ textDecoration: 'none' }}><Badge tone="amber" title="Supabase no está configurado: nadie inicia sesión para usar este panel.">Sin autenticación</Badge></Link>
          )}
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
