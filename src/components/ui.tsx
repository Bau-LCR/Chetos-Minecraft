import type { ButtonHTMLAttributes, ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { useId } from 'react';
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { Issue } from '../types';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  icon?: ReactNode;
  loading?: boolean;
};

export function Button({ variant = 'secondary', size = 'md', icon, loading, children, className, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)} disabled={disabled || loading} {...rest}>
      {loading ? <LoaderCircle size={16} className="spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function Card({ title, subtitle, actions, children, className }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('card', className)}>
      {(title || actions) && (
        <header className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="muted small">{subtitle}</p>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </header>
      )}
      <div className="card-body">{children}</div>
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p className="muted lead">{description}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

const NOTICE_ICON = { info: Info, warn: TriangleAlert, error: CircleAlert, success: CircleCheck } as const;

export function Notice({ level = 'info', title, children, className }: { level?: 'info' | 'warn' | 'error' | 'success'; title?: string; children?: ReactNode; className?: string }) {
  const Icon = NOTICE_ICON[level];
  return (
    <div className={cx('notice', `notice-${level}`, className)} role={level === 'error' ? 'alert' : undefined}>
      <Icon size={18} aria-hidden />
      <div>
        {title && <strong className="notice-title">{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function Badge({ tone = 'neutral', children, title }: { tone?: 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet'; children: ReactNode; title?: string }) {
  return <span className={cx('badge', `tone-${tone}`)} title={title}>{children}</span>;
}

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="spinner-row" role="status">
      <LoaderCircle className="spin" size={20} aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon" aria-hidden>{icon}</div>}
      <strong>{title}</strong>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-label">{icon}<span>{label}</span></div>
      <div className={cx('stat-value', typeof value === 'string' && value.length > 14 && 'stat-value-sm')}>{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

export function IssueList({ issues, field }: { issues: Issue[]; field?: string }) {
  const list = field ? issues.filter((i) => i.field === field) : issues;
  if (list.length === 0) return null;
  return (
    <ul className="issues">
      {list.map((i, n) => (
        <li key={n} className={`issue-${i.level}`}>{i.message}</li>
      ))}
    </ul>
  );
}

/* ---------- Formularios ---------- */

export function Field({ label, hint, issues, field, children, htmlFor }: { label: string; hint?: ReactNode; issues?: Issue[]; field?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <div className="hint">{hint}</div>}
      {issues && field && <IssueList issues={issues} field={field} />}
    </div>
  );
}

export function TextInput({ label, hint, issues, field, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; issues?: Issue[]; field?: string }) {
  const id = useId();
  const bad = issues?.some((i) => i.field === field && i.level === 'error');
  return (
    <Field label={label} hint={hint} issues={issues} field={field} htmlFor={id}>
      <input id={id} className={cx('input', bad && 'invalid')} aria-invalid={bad || undefined} {...rest} />
    </Field>
  );
}

export function TextArea({ label, hint, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <textarea id={id} className="input textarea" {...rest} />
    </Field>
  );
}

export function NumberInput({ label, hint, issues, field, value, onValue, min, max, step, disabled, suffix }: {
  label: string; hint?: ReactNode; issues?: Issue[]; field?: string; value: number; onValue: (n: number) => void; min?: number; max?: number; step?: number; disabled?: boolean; suffix?: string;
}) {
  const id = useId();
  const bad = issues?.some((i) => i.field === field && i.level === 'error');
  return (
    <Field label={label} hint={hint} issues={issues} field={field} htmlFor={id}>
      <div className="input-suffix">
        <input id={id} type="number" inputMode="numeric" className={cx('input', bad && 'invalid')} aria-invalid={bad || undefined} value={Number.isFinite(value) ? value : ''} min={min} max={max} step={step} disabled={disabled}
          onChange={(e) => onValue(e.target.value === '' ? NaN : Number(e.target.value))} />
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
    </Field>
  );
}

export function SelectInput({ label, hint, options, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: ReactNode; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <select id={id} className="input select" {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function Switch({ label, description, checked, onChange, disabled, issues, field }: {
  label: string; description?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; issues?: Issue[]; field?: string;
}) {
  const id = useId();
  return (
    <div className="switch-row">
      <div className="switch-text">
        <label htmlFor={id} className="switch-label">{label}</label>
        {description && <div className="hint">{description}</div>}
        {issues && field && <IssueList issues={issues} field={field} />}
      </div>
      <span className="switch">
        <input id={id} type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="track" aria-hidden />
      </span>
    </div>
  );
}

export function Slider({ label, hint, value, min, max, step = 1, onChange, unit, issues, field, disabled }: {
  label: string; hint?: ReactNode; value: number; min: number; max: number; step?: number; onChange: (n: number) => void; unit?: string; issues?: Issue[]; field?: string; disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} issues={issues} field={field} htmlFor={id}>
      <div className="slider">
        <input id={id} type="range" min={min} max={max} step={step} value={Number.isFinite(value) ? clampNum(value, min, max) : min} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
        <output htmlFor={id}>{Number.isFinite(value) ? value : '—'}{unit ? ` ${unit}` : ''}</output>
      </div>
    </Field>
  );
}

const clampNum = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" type="button" aria-selected={t.id === value} className={cx('tab', t.id === value && 'active')} onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}
