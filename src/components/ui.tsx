import type { ReactNode, ButtonHTMLAttributes, HTMLAttributes } from 'react';

export function Card({ children, className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`rounded-2xl bg-white shadow-card border border-black/5 ${className}`}>{children}</div>;
}

export function Button({
  children, variant = 'primary', className = '', ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'dark' }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-bold transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]';
  const styles = {
    primary: 'btn-primary text-white',
    outline: 'border-2 border-brand text-brand-dark hover:bg-brand-soft',
    ghost: 'text-ink hover:bg-black/5',
    dark: 'bg-ink text-white hover:bg-black',
  } as const;
  return <button {...rest} className={`${base} ${styles[variant]} ${className}`}>{children}</button>;
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'ok' | 'late' | 'brand' }) {
  const t = {
    neutral: 'bg-black/5 text-ink',
    ok: 'bg-green-50 text-ok',
    late: 'bg-red-50 text-late',
    brand: 'bg-brand-soft text-brand-dark',
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${t}`}>{children}</span>;
}

export function SectionTitle({ title, sub, action, page = false }: { title: string; sub?: string; action?: ReactNode; page?: boolean }) {
  const Heading = page ? 'h1' : 'h2';
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {page && <span className="mb-1.5 block h-1 w-10 rounded-full bg-gradient-to-r from-brand to-amber-300" aria-hidden="true" />}
        <Heading className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</Heading>
        {sub && <p className="mt-1 text-sm text-ink-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1 text-2xl font-extrabold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-muted">{hint}</div>}
    </Card>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold text-ink-muted"><span>{label}</span><span>{pct}%</span></div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
