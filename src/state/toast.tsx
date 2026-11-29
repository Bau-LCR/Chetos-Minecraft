import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react';

type Kind = 'success' | 'error' | 'warn' | 'info';
interface Item { id: number; kind: Kind; text: string }
interface Ctx { push: (kind: Kind, text: string) => void }

const ToastCtx = createContext<Ctx | null>(null);
let counter = 0;

const ICONS = { success: CircleCheck, error: CircleX, warn: TriangleAlert, info: Info } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((i) => i.id !== id)), []);
  const push = useCallback((kind: Kind, text: string) => {
    const id = ++counter;
    setItems((l) => [...l.slice(-3), { id, kind, text }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 9000 : 5500);
  }, [dismiss]);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="region" aria-label="Notificaciones" aria-live="polite">
        {items.map((t) => {
          const Icon = ICONS[t.kind];
          return (
            <div key={t.id} className={`toast toast-${t.kind}`}>
              <Icon size={18} aria-hidden />
              <span>{t.text}</span>
              <button className="icon-btn" aria-label="Cerrar notificación" onClick={() => dismiss(t.id)}><X size={16} /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('useToast debe usarse dentro de ToastProvider');
  return useMemo(() => ({
    success: (t: string) => c.push('success', t),
    error: (t: string) => c.push('error', t),
    warn: (t: string) => c.push('warn', t),
    info: (t: string) => c.push('info', t),
  }), [c]);
}
