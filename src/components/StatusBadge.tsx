import { cx } from './ui';
import type { UiState } from '../state/server';

export const STATE_INFO: Record<UiState, { label: string; tone: string; text: string }> = {
  offline: { label: 'Apagado', tone: 'gray', text: 'El servidor está apagado.' },
  starting: { label: 'Iniciando', tone: 'amber', text: 'El servidor se está iniciando.' },
  online: { label: 'En línea', tone: 'green', text: 'El servidor está en línea.' },
  stopping: { label: 'Deteniendo', tone: 'amber', text: 'El servidor se está deteniendo.' },
  restarting: { label: 'Reiniciando', tone: 'blue', text: 'El servidor se está reiniciando.' },
  error: { label: 'Error', tone: 'red', text: 'El servicio de administración reporta un error del servidor.' },
  connecting: { label: 'Conectando', tone: 'blue', text: 'Consultando la API de administración…' },
  unavailable: { label: 'Integración no disponible', tone: 'violet', text: 'No hay conexión con la API de administración: no se conoce el estado real.' },
};

export function StatusBadge({ state, large }: { state: UiState; large?: boolean }) {
  const info = STATE_INFO[state];
  return (
    <span className={cx('status', `status-${info.tone}`, `status-${state}`, large && 'status-lg')} title={info.text}>
      <span className="status-dot" aria-hidden />
      {info.label}
    </span>
  );
}
