import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PlugZap, RefreshCw } from 'lucide-react';
import type { ResourceState } from '../hooks/useResource';
import { Button, Notice, Spinner } from './ui';

export interface PendingInfo {
  title: string;
  description: ReactNode;
  endpoint: string;
  needs?: string[];
}

/** Aviso estándar: la función está diseñada, pero necesita la API de administración para ejecutarse. */
export function PendingConnection({ title, description, endpoint, needs }: PendingInfo) {
  return (
    <div className="pending">
      <div className="pending-icon" aria-hidden><PlugZap size={22} /></div>
      <div className="stack-sm">
        <strong>Pendiente de conexión · {title}</strong>
        <p className="muted">{description}</p>
        <p className="small muted">Endpoint requerido: <code>{endpoint}</code></p>
        {needs && needs.length > 0 && (
          <ul className="plain-list small muted">{needs.map((n) => <li key={n}>{n}</li>)}</ul>
        )}
        <div><Link to="/panel/integraciones" className="btn btn-secondary btn-sm">Ver estado de integraciones</Link></div>
      </div>
    </div>
  );
}

export function Resource<T>({ state, reload, pending, children }: { state: ResourceState<T>; reload: () => void; pending: PendingInfo; children: (data: T) => ReactNode }) {
  switch (state.status) {
    case 'unavailable':
      return <PendingConnection {...pending} />;
    case 'loading':
      return <Spinner />;
    case 'error':
      return (
        <div className="stack">
          <Notice level="error" title="No se pudieron cargar los datos">{state.error}</Notice>
          <div><Button icon={<RefreshCw size={16} />} onClick={reload}>Reintentar</Button></div>
        </div>
      );
    case 'ready':
      return <>{children(state.data)}</>;
  }
}
