import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_DRAFT, validateDraft } from '../lib/draft';
import type { Issue, ServerDraft } from '../types';

const KEY = 'chetos.draft.v1';

interface Ctx {
  draft: ServerDraft;
  issues: Issue[];
  update: (patch: Partial<ServerDraft>) => void;
  replace: (d: ServerDraft) => void;
  reset: () => void;
}

const DraftCtx = createContext<Ctx | null>(null);

function load(): ServerDraft {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<ServerDraft>;
      return {
        ...DEFAULT_DRAFT, ...p,
        schedule: { ...DEFAULT_DRAFT.schedule, ...(p.schedule ?? {}) },
        recovery: { ...DEFAULT_DRAFT.recovery, ...(p.recovery ?? {}) },
      };
    }
  } catch { /* datos corruptos o almacenamiento bloqueado */ }
  return DEFAULT_DRAFT;
}

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ServerDraft>(load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* ignorar */ }
  }, [draft]);
  const update = useCallback((patch: Partial<ServerDraft>) => setDraft((d) => ({ ...d, ...patch })), []);
  const replace = useCallback((d: ServerDraft) => setDraft(d), []);
  const reset = useCallback(() => setDraft(DEFAULT_DRAFT), []);
  const issues = useMemo(() => validateDraft(draft), [draft]);
  const value = useMemo(() => ({ draft, issues, update, replace, reset }), [draft, issues, update, replace, reset]);
  return <DraftCtx.Provider value={value}>{children}</DraftCtx.Provider>;
}

export function useDraft() {
  const c = useContext(DraftCtx);
  if (!c) throw new Error('useDraft debe usarse dentro de DraftProvider');
  return c;
}
