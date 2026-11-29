import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PanelLayout } from './components/Layout';
import { Spinner } from './components/ui';
import { useAuth } from './state/auth';
import Landing from './pages/Landing';
import { AccessDenied, Login, NotFound } from './pages/Login';
import Dashboard from './pages/Dashboard';
import ConsolePage from './pages/Console';
import Players from './pages/Players';
import Config from './pages/Config';
import Software from './pages/Software';
import AuthPage from './pages/Auth';
import Resources from './pages/Resources';
import Lifecycle from './pages/Lifecycle';
import Extensions from './pages/Extensions';
import Worlds from './pages/Worlds';
import ResourcePacks from './pages/ResourcePacks';
import Files from './pages/Files';
import Backups from './pages/Backups';
import Integrations from './pages/Integrations';
import PasswordRecovery from './pages/Recovery';
import { Link } from 'react-router-dom';

function PanelGate({ children }: { children: ReactNode }) {
  const { mode } = useAuth();
  if (mode === 'signedIn') return <>{children}</>;
  if (mode === 'disabled') return (
    <div className="center-screen">
      <div className="card login">
        <div className="card-body">
          <h1>Panel bloqueado</h1>
          <p className="muted">La autenticación de Supabase no está configurada. Por seguridad, el panel no puede abrirse hasta conectar Supabase.</p>
          <Link to="/" className="btn btn-secondary">Volver al inicio</Link>
        </div>
      </div>
    </div>
  );
  if (mode === 'loading') return <div className="center-screen"><Spinner label="Comprobando sesión…" /></div>;
  if (mode === 'signedOut') return <Login />;
  return <AccessDenied />;
}

export default function App() {
  const isPasswordRecovery = new URLSearchParams(window.location.search).has('password-reset') ||
    window.location.hash.includes('type=recovery');
  if (isPasswordRecovery) return <PasswordRecovery />;
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/panel" element={<PanelGate><PanelLayout /></PanelGate>}>
          <Route index element={<Dashboard />} />
          <Route path="consola" element={<ConsolePage />} />
          <Route path="jugadores" element={<Players />} />
          <Route path="configuracion" element={<Config />} />
          <Route path="software" element={<Software />} />
          <Route path="autenticacion" element={<AuthPage />} />
          <Route path="recursos" element={<Resources />} />
          <Route path="ciclo" element={<Lifecycle />} />
          <Route path="mods" element={<Extensions kind="mods" />} />
          <Route path="plugins" element={<Extensions kind="plugins" />} />
          <Route path="mundos" element={<Worlds />} />
          <Route path="resource-packs" element={<ResourcePacks />} />
          <Route path="archivos" element={<Files />} />
          <Route path="backups" element={<Backups />} />
          <Route path="integraciones" element={<Integrations />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
