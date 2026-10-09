import type { ReactNode } from 'react';

/**
 * Shared presentational building blocks — flat, professional business styling.
 * White surfaces, hairline borders, one restrained blue accent, minimal shadow.
 * Component APIs are unchanged (all props backward-compatible).
 */

export function Card({ title, children, className = '', actions }:
  { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <div className={`bg-white rounded-md border border-slate-200 ${className}`}>
      {title && (
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-700">{title}</span>
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  );
}

export function StatCard({ label, value, hint, accent = 'slate', icon }:
  { label: string; value: ReactNode; hint?: string; accent?: 'blue' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate'; icon?: ReactNode }) {
  const iconTint: Record<string, string> = {
    blue: 'bg-blue-50 text-[#1f5fd1]',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    violet: 'bg-violet-50 text-violet-600',
    rose: 'bg-rose-50 text-rose-600',
    slate: 'bg-slate-100 text-slate-500',
  };
  return (
    <div className="bg-white rounded-md border border-slate-200 p-4">
      <div className="flex items-start justify-between">
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
        {icon && (
          <div className={`w-7 h-7 rounded ${iconTint[accent]} flex items-center justify-center`}>
            {icon}
          </div>
        )}
      </div>
      <div className="text-xl font-semibold text-slate-800 mt-1.5 tabular-nums">{value}</div>
      {hint && <div className="text-xs text-slate-400 mt-0.5">{hint}</div>}
    </div>
  );
}

export function Button({
  children, onClick, type = 'button', variant = 'primary', disabled, className = '',
}: {
  children: ReactNode; onClick?: () => void; type?: 'button' | 'submit';
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean; className?: string;
}) {
  const variants: Record<string, string> = {
    primary: 'bg-[#1f5fd1] hover:bg-[#1a4fb0] text-white border border-[#1a4fb0]',
    secondary: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300',
    danger: 'bg-[#d92d20] hover:bg-[#b42318] text-white border border-[#b42318]',
    ghost: 'hover:bg-slate-100 text-slate-600 border border-transparent',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input({
  label, value, onChange, type = 'text', placeholder, required, disabled,
}: {
  label?: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string; required?: boolean; disabled?: boolean;
}) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-medium text-slate-600 mb-1">{label}{required && <span className="text-rose-500"> *</span>}</span>}
      <input
        type={type}
        value={value}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white placeholder:text-slate-400 focus:ring-2 focus:ring-[var(--ring)] focus:border-[#1f5fd1] outline-none transition-shadow disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
      />
    </label>
  );
}

export function Select({
  label, value, onChange, options,
}: {
  label?: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-medium text-slate-600 mb-1">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white focus:ring-2 focus:ring-[var(--ring)] focus:border-[#1f5fd1] outline-none transition-shadow"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

const statusColors: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  upcoming: 'bg-blue-50 text-blue-700 ring-blue-200',
  completed: 'bg-slate-100 text-slate-600 ring-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  partially_paid: 'bg-orange-50 text-orange-700 ring-orange-200',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  overdue: 'bg-rose-50 text-rose-700 ring-rose-200',
  prized: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export function Badge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize ring-1 ring-inset ${statusColors[status] ?? 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
      {status.replace('_', ' ')}
    </span>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-slate-900/30 flex items-center justify-center z-50 p-4 animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-md shadow-lg w-full max-w-lg max-h-[90vh] overflow-auto border border-slate-200" onClick={(e) => e.stopPropagation()}>
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors text-xl leading-none">×</button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex items-start justify-between mb-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
