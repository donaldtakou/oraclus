import { ArrowRight, Check, Cpu, Lock, TrendingUp } from 'lucide-react';
import { planImage } from '@/lib/strategyImages';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n));

export interface PlanCardData { id: string; name: string; min_amount: number; daily_return_rate: number; duration_days: number; }

interface Props {
  plan: PlanCardData; index: number;
  state?: 'open' | 'closed' | 'owned' | 'busy';
  insufficient?: boolean;
  onBuy: () => void;
}

/** Plan card: photo + key figures, the price and buy action always visible. */
const PlanCard = ({ plan, index, state = 'open', insufficient, onBuy }: Props) => {
  const daily = Math.round(plan.min_amount * Number(plan.daily_return_rate) / 100);
  const total = daily * plan.duration_days;
  const roi = Math.round((total / plan.min_amount) * 100);
  const disabled = state !== 'open';
  return (
    <article className={`overflow-hidden rounded-xl border border-border bg-card shadow-sm ${state === 'closed' ? 'opacity-60' : ''}`}>
      <div className="flex gap-4 p-4">
        <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-secondary sm:h-32 sm:w-28">
          <img src={planImage(index)} alt="" loading="lazy" className="h-full w-full object-cover" />
          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 bg-foreground/90 px-1.5 py-0.5 text-[10px] font-bold text-background"><Cpu className="h-3 w-3" /> PLAN {index + 1}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Équipement de minage</p>
          <h3 className="truncate font-display text-base font-semibold sm:text-lg">{plan.name}</h3>
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
            <TrendingUp className="h-3 w-3" /> +{fmt(daily)} F / jour
          </p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Total</dt><dd className="num font-medium">{fmt(total)} F <span className="text-xs text-success">×{(roi / 100).toFixed(0)}</span></dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Durée</dt><dd className="num font-medium">{plan.duration_days} jours</dd></div>
          </dl>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border bg-secondary/50 px-4 py-3">
        <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Prix</p><p className="num font-display text-lg font-bold text-primary">{fmt(plan.min_amount)} FCFA</p></div>
        <button onClick={onBuy} disabled={disabled}
          className={`inline-flex h-11 items-center gap-1.5 rounded-lg px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${disabled ? 'bg-muted text-muted-foreground' : insufficient ? 'border border-foreground/20 bg-card hover:border-foreground/50' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}>
          {state === 'closed' ? <><Lock className="h-4 w-4" /> Fermé</>
            : state === 'owned' ? <><Check className="h-4 w-4" /> Activé</>
            : state === 'busy' ? 'Traitement…'
            : insufficient ? 'Recharger' : <>Acheter <ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>
    </article>
  );
};

export default PlanCard;
