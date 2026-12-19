import { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Internal page frame: editorial title block, then content. Replaces stacks of rounded cards. */
export const Workspace = ({ title, kicker, intro, right, children, className }: { title: string; kicker?: string; intro?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 lg:px-8">
          <button onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/')} aria-label="Retour" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
          <span className="text-sm font-medium text-muted-foreground">{kicker || 'ORACLYS'}</span>
          <div className="ml-auto flex items-center gap-2">{right}</div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 lg:px-8">
        <div className="border-b border-border py-7 lg:py-10">
          <h1 className="font-display text-[28px] font-bold leading-tight sm:text-4xl">{title}</h1>
          {intro && <p className="mt-2 max-w-xl text-sm text-muted-foreground">{intro}</p>}
        </div>
        <div className={cn('py-6 lg:py-8', className)}>{children}</div>
      </div>
    </div>
  );
};

/** Numbered form step with a left rail — reads like a guided procedure, not a card. */
export const Step = ({ n, title, hint, children }: { n: number; title: string; hint?: ReactNode; children: ReactNode }) => (
  <section className="grid grid-cols-[28px_1fr] gap-x-4 border-b border-border py-6 first:pt-0 last:border-b-0">
    <span className="num mt-0.5 flex h-7 w-7 items-center justify-center rounded-sm border border-border text-xs font-semibold text-muted-foreground">{n}</span>
    <div className="min-w-0">
      <h2 className="font-display text-base font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </div>
  </section>
);

/** Ledger-style key/value row used in summaries. */
export const LedgerRow = ({ label, value, strong, tone }: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: 'neg' | 'pos' }) => (
  <div className={cn('flex items-baseline justify-between gap-4 py-2.5 text-sm', strong && 'border-t border-border pt-3.5')}>
    <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
    <span className={cn('num text-right', strong ? 'font-display text-lg font-semibold' : 'font-medium', tone === 'neg' && 'text-destructive', tone === 'pos' && 'text-success')}>{value}</span>
  </div>
);

export const fieldClass = 'h-12 w-full rounded-sm border border-input bg-card px-4 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-foreground/60 focus:outline-none';

export const Segmented = ({ options, value, onChange, format }: { options: number[]; value: string; onChange: (v: string) => void; format: (n: number) => string }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => {
      const active = value === String(o);
      return (
        <button key={o} type="button" onClick={() => onChange(String(o))} aria-pressed={active}
          className={cn('num h-10 min-w-[84px] rounded-sm border px-3 text-sm font-medium transition-colors', active ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary' : 'border-border bg-transparent text-foreground hover:border-foreground/50')}>
          {format(o)}
        </button>
      );
    })}
  </div>
);

export const OperatorList = ({ ops, value, onChange }: { ops: { code: string; name: string }[]; value: string; onChange: (c: string) => void }) => (
  ops.length === 0 ? null : <div role="radiogroup" className="divide-y divide-border overflow-hidden rounded-sm border border-border">
    {ops.map((op) => {
      const active = value === op.code;
      return (
        <button key={op.code} type="button" role="radio" aria-checked={active} onClick={() => onChange(op.code)}
          className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition-colors', active ? 'bg-secondary' : 'hover:bg-secondary/50')}>
          <span className="flex-1 text-sm font-medium">{op.name}</span>
          <span className={cn('h-4 w-4 rounded-full border', active ? 'border-[5px] border-primary' : 'border-muted-foreground/50')} />
        </button>
      );
    })}
  </div>
);
