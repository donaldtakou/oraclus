import { DAYS_REQUIRED, exerciseScore } from '@/lib/robot-cycle';
import { useState } from 'react';
import { ArrowRight, Check, ChevronRight, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useRobotSimulation } from '@/hooks/useRobotSimulation';
import { number, ROBOTS, type Robot } from '@/lib/robot-simulator';
import emblem from '@/assets/oraclys-logo.png';

const columns = 'grid grid-cols-2 items-center gap-x-3 gap-y-3 px-4 sm:grid-cols-[1.3fr_1fr_1fr_110px] sm:px-5 lg:grid-cols-[1.3fr_1fr_1fr_1fr_144px] lg:px-6';

function dailyRange(target: number) {
  const minimum = exerciseScore(target, 1);
  const maximum = Math.ceil(target / DAYS_REQUIRED);
  return minimum === maximum ? number(minimum) : number(minimum) + ' à ' + number(maximum);
}

export default function RobotCatalog({ compact = false }: { compact?: boolean }) {
  const { runs, today, dispatch, error, loading } = useRobotSimulation();
  const [selected, setSelected] = useState<Robot | null>(null);
  const [days, setDays] = useState(DAYS_REQUIRED);
  const [saving, setSaving] = useState(false);
  const started = selected && today.find(run => run.robotId === selected.id);
  const activate = async () => {
    if (saving || !selected || started) return;
    setSaving(true);
    await dispatch({ type: 'activate', id: selected.id });
    setSaving(false);
  };

  return (
    <>
      {error && <p className="mb-3 text-sm text-accent" role="alert">{error}</p>}
      <div className="surface overflow-hidden">
        <div className={`${columns} hidden min-h-11 border-b border-border bg-secondary/50 text-xs font-medium text-muted-foreground sm:grid`}>
          <span>Scénario</span><span className="hidden lg:block">Paire étudiée</span><span>Capital fictif</span><span>Par jour validé</span><span />
        </div>
        <ol className="divide-y divide-border">
          {ROBOTS.map(robot => {
            const run = today.find(r => r.robotId === robot.id);
            const action = runs.some(r => r.robotId === robot.id && r.finishedOn !== null) ? 'Recommencer' : 'Découvrir';
            return (
              <li key={robot.id} className={`${columns} num py-4 sm:py-3.5 ${run ? 'bg-success/5' : 'hover:bg-secondary/25'}`}>
                <div className="flex items-center gap-2.5">
                  <img src={emblem} alt="" className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Robot 0{robot.id}</span>
                    <h3 className="text-[15px] font-semibold sm:text-base">{robot.reference}</h3>
                  </div>
                </div>
                <span className="hidden text-sm text-muted-foreground lg:block">{robot.base}/USDT</span>
                <div className="text-right sm:text-left">
                  <span className="block text-[11px] text-muted-foreground sm:hidden">Capital fictif</span>
                  <span className="whitespace-nowrap text-[15px] font-semibold sm:text-base">{number(robot.capital)} <span className="text-xs font-medium text-muted-foreground">FCFA</span></span>
                </div>
                <div>
                  <span className="block text-[11px] text-muted-foreground sm:hidden">Par jour validé</span>
                  <span className="text-sm font-semibold">{dailyRange(robot.capital)} pts</span>
                </div>
                {run ? (
                  <Link to={run.done ? '/investments?mode=demo' : '/tasks?mode=demo'} className="inline-flex min-h-10 items-center justify-center gap-1 rounded-sm border border-success/40 text-sm font-semibold text-success hover:bg-success/10">
                    <Check size={15} />{run.finishedOn !== null ? 'Seuil atteint' : run.done ? 'Validé' : 'Tâches'}
                  </Link>
                ) : (
                  <button type="button" disabled={loading} aria-label={action + ' ' + robot.reference} onClick={() => { setSelected(robot); setDays(DAYS_REQUIRED); }}
                    className="inline-flex min-h-10 items-center justify-center gap-1 rounded-sm border border-foreground/25 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary">
                    {action} <ChevronRight size={15} />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {compact ? <p className="mt-3 text-xs text-muted-foreground">Scénarios indépendants sans affiliation aux plateformes citées.</p> : <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>Les noms identifient huit scénarios indépendants, sans affiliation aux plateformes. Ordre croissant des volumes au comptant de janvier à octobre 2026, selon le <a className="underline" href="https://assets.coingecko.com/reports/2026/Coingecko-2026-CEX-DEX-Trading-Activity-Report.pdf#page=9" target="_blank" rel="noreferrer">classement CoinGecko</a>.</span>
      </p>}

      <Dialog open={!!selected} onOpenChange={open => { if (!open) setSelected(null); }}>
        {selected && <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-md border-border bg-card p-5 sm:p-6">
          <div>
            <p className="eyebrow text-accent">Robot 0{selected.id} · Simulation</p>
            <DialogTitle className="mt-2 text-2xl">{selected.reference} · {selected.base}/USDT</DialogTitle>
            <DialogDescription className="mt-2 leading-relaxed">
              {started ? 'Votre simulation est active sur ce navigateur.' : 'Activation gratuite, sans date limite.'} Aucun ordre réel, aucun débit. Les points ne sont ni convertibles ni retirables.
            </DialogDescription>
          </div>
          <dl className="num grid grid-cols-2 gap-3 rounded-sm bg-secondary/60 p-4 text-sm">
            <div><dt className="text-xs text-muted-foreground">Capital fictif</dt><dd className="mt-1 font-semibold">{number(selected.capital)} FCFA</dd></div>
            <div><dt className="text-xs text-muted-foreground">Par jour validé</dt><dd className="mt-1 font-semibold">{dailyRange(selected.capital)} points</dd></div>
          </dl>
          <p className="text-sm leading-relaxed">Les {number(selected.capital)} points sont répartis sur {DAYS_REQUIRED} séances. Le cumul est arrondi à l’entier inférieur après chaque séance. Les jours manqués et les bonus de Noël ne comptent pas.</p>
          {!started && <div className="border-y border-border py-4">
            <label htmlFor="practice-days" className="flex flex-wrap justify-between gap-1 text-sm font-semibold">Jours validés <span className="num">{days} / {DAYS_REQUIRED}</span></label>
            <input id="practice-days" className="mt-2 w-full accent-primary" type="range" min={0} max={DAYS_REQUIRED} value={days} onChange={e => setDays(Number(e.target.value))} />
            <p className="num text-sm text-muted-foreground">Pour {days} jour{days > 1 && 's'} · <strong className="text-foreground">{number(exerciseScore(selected.capital, days))} points</strong></p>
          </div>}
          <p className="text-xs text-muted-foreground">Une seule validation par jour avant minuit UTC. Les jours peuvent être espacés.</p>
          {error && <p className="text-sm text-accent" role="alert">{error}</p>}
          {started ? <div className="grid gap-2">
            <Link to="/tasks?mode=demo" className="btn-primary">Aller aux tâches <ArrowRight size={16} /></Link>
            <Link to="/investments?mode=demo" className="btn-ghost">Voir mes actifs simulés</Link>
          </div> : <button type="button" className="btn-primary min-h-12" disabled={saving || loading} onClick={activate}>
            {saving ? 'Activation…' : 'Activer la simulation'} <ArrowRight size={16} />
          </button>}
        </DialogContent>}
      </Dialog>
    </>
  );
}
