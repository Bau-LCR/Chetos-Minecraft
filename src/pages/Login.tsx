import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Logo';
import { Button, EmptyState, Notice, TextInput } from '../components/ui';
import { useAuth } from '../state/auth';
import { getSupabase } from '../services/supabase';
import { Compass } from 'lucide-react';

export function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(await signIn(email.trim(), password));
    setBusy(false);
  }

  async function sendRecovery() {
    setRecoveryMessage(null);
    setError(null);
    setRecovering(true);
    try {
      const sb = await getSupabase();
      if (!sb) throw new Error('Supabase no está configurado.');
      const redirectTo = `${window.location.origin}${window.location.pathname}?password-reset=1`;
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setRecoveryMessage('Solicitud enviada. Revisá tu correo y abrí el enlace una sola vez.');
    } catch (err) {
      setRecoveryMessage(err instanceof Error ? err.message : 'No se pudo solicitar la recuperación.');
    } finally {
      setRecovering(false);
    }
  }

  return (
    <div className="center-screen">
      <form className="card login" onSubmit={(e) => void submit(e)}>
        <div className="card-body">
          <Wordmark size={36} />
          <div>
            <h1 style={{ fontSize: '1.4rem' }}>Iniciar sesión</h1>
            <p className="muted small">Acceso solo para usuarios autorizados del servidor.</p>
          </div>
          {error && <Notice level="error">{error}</Notice>}
          <TextInput label="Correo electrónico" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextInput label="Contraseña" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" variant="primary" loading={busy}>Entrar</Button>
          <Button type="button" variant="secondary" disabled={!email.trim() || recovering} loading={recovering} onClick={() => void sendRecovery()}>Recuperar contraseña</Button>
          {recoveryMessage && <Notice level="info">{recoveryMessage}</Notice>}
          <Link to="/" className="small">Volver al inicio</Link>
        </div>
      </form>
    </div>
  );
}

export function AccessDenied() {
  const { mode, error, signOut, email } = useAuth();
  return (
    <div className="center-screen">
      <div className="card login">
        <div className="card-body">
          <Wordmark size={36} />
          {mode === 'error'
            ? <Notice level="error" title="No se pudo comprobar tu autorización">{error}</Notice>
            : <Notice level="warn" title="Tu cuenta no está autorizada">La sesión {email ? `de ${email} ` : ''}es válida, pero no figura en la lista de usuarios del panel. Pide al propietario que te añada.</Notice>}
          <Button onClick={() => void signOut()}>Cerrar sesión</Button>
        </div>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <EmptyState icon={<Compass size={22} />} title="Esta sección no existe" action={<Link to="/panel" className="btn btn-secondary">Volver al panel</Link>}>
      Revisa el menú lateral para encontrar lo que buscas.
    </EmptyState>
  );
}
