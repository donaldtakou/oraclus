import { DAYS_REQUIRED, sessionPoints } from '@/lib/robot-cycle';
import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useRobotSimulation } from '@/hooks/useRobotSimulation';
import { readSession, dayLabel, number, type Robot } from '@/lib/robot-simulator';
import { changeColor, formatChange, formatPrice, MARKET_PAIRS } from '@/lib/market';

function Replay({ robot, days, cycleDays }: { robot: Robot; days: number[]; cycleDays: number }) {
  const [selected, setSelected] = useState(days[days.length - 1]);
  const score = (day: number) => {
    const position = days.indexOf(day) + 1;
    return position > 0 && position <= cycleDays ? '+' + number(sessionPoints(robot.capital, position, cycleDays)) + ' pts' : 'Hors plafond';
  };
  const pair = MARKET_PAIRS.find(p => p.base === robot.base)!;
  const { data, isError, refetch } = useQuery({
    queryKey: ['robot-session', pair.symbol, selected],
    staleTime: Infinity,
    queryFn: ({ signal }) => readSession(robot, selected, signal),
  });
  const change = data ? (data.close / data.open - 1) * 100 : null;
  return (
    <div className="mt-4 border-t border-border pt-4 text-sm">
      <label className="flex flex-wrap items-center justify-between gap-2 font-medium">Jour validé
        <select className="max-w-full rounded-sm border border-input bg-background px-2 py-2" value={selected} onChange={event => setSelected(Number(event.target.value))}>
          {[...days].reverse().map(day => <option key={day} value={day}>{dayLabel(day)} · {score(day)}</option>)}
        </select>
      </label>
      <p className="mt-4 text-sm font-medium">Séance du {dayLabel(selected - 1)} · {pair.base}/USDT</p>
      {data ? (
        <dl className="num my-3 grid grid-cols-2 gap-4 bg-secondary/55 p-3 sm:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">Cours d’ouverture</dt><dd className="mt-1">{formatPrice(data.open, pair.decimals)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Cours de clôture</dt><dd className="mt-1">{formatPrice(data.close, pair.decimals)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Variation</dt><dd className={'mt-1 font-semibold ' + changeColor(change)}>{formatChange(change)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Points d’exercice</dt><dd className="mt-1">{score(selected)}</dd></div>
        </dl>
      ) : isError ? <p className="my-3">Historique indisponible. <button onClick={() => void refetch()} className="underline">Réessayer</button></p>
        : <p role="status" className="my-3">Chargement de la séance…</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">Le robot rejoue la veille en UTC aux cours Binance Spot, hors frais. Le marché peut baisser. Les points récompensent l’exercice et ne mesurent pas la performance du marché.</p>
    </div>
  );
}

export default function RobotAssets() {
  const { runs, active, pending, error, loading, account } = useRobotSimulation();
  const [expanded, setExpanded] = useState('');
  const points = runs.reduce((sum, run) => sum + run.points, 0);
  return (
    <section aria-label="Mes actifs simulés">
      <div className="surface mb-4 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div>
          <p className="eyebrow">Mes actifs simulés · {active.length} en cours</p>
          <h2 className="num mt-1 text-2xl">{number(points)} points</h2>
          <p className="num mt-2 text-sm font-semibold">Portefeuille de test · {number(account?.balance ?? 0)} FCFA fictifs</p>
          <p className="mt-1 text-xs text-muted-foreground">Les points et le portefeuille de test sont fictifs, séparés du solde réel et non retirables.</p>
        </div>
        {pending.length ? <Link to="/tasks?mode=demo" className="btn-primary">Lancer les tâches <ArrowRight size={16} /></Link> :
          <Link to="/plans" className="btn-ghost">Voir les robots <ArrowRight size={16} /></Link>}
      </div>
      {error && <p className="my-3 text-sm text-accent" role="alert">{error}</p>}
      {loading ? <p role="status">Chargement…</p> : !runs.length && <p className="py-6 text-center text-sm text-muted-foreground">Aucun robot activé sur ce navigateur.</p>}
      <ul className="space-y-3">
        {[...runs].reverse().map(run => {
          const id = run.robot.id + '-' + run.start;
          return (
            <li key={id} className="surface p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="text-lg">{run.robot.reference} <span className="text-sm font-normal text-muted-foreground">· {run.robot.base}/USDT</span></h3>
                  <p className="mt-1 text-xs text-muted-foreground">Début le {dayLabel(run.start)}{run.finishedOn !== null && ' · Fin le ' + dayLabel(run.finishedOn)}</p></div>
                <span className={`text-sm font-semibold ${run.finishedOn !== null || run.done ? 'text-success' : 'text-muted-foreground'}`}>
                  {run.finishedOn !== null ? 'Seuil atteint' : run.archived ? 'Ancien cycle archivé' : !run.active ? 'À venir' : run.done ? 'Journée validée' : 'Tâche à lancer'}
                </span>
              </div>
              <div className="num mt-5 flex flex-wrap justify-between gap-2 text-xs">
                <span>{run.completed.length} / {run.cycleDays} jours validés</span>
                <span>{run.missed} jour{run.missed > 1 && 's'} manqué{run.missed > 1 && 's'}</span>
              </div>
              <div role="progressbar" aria-label={'Progression ' + run.robot.reference} aria-valuenow={run.completed.length} aria-valuemin={0} aria-valuemax={run.cycleDays} className="my-2 h-1.5 overflow-hidden rounded-sm bg-secondary">
                <div className="h-full bg-primary" style={{ width: run.points / run.robot.capital * 100 + '%' }} />
              </div>
              <p className="num text-sm"><strong>{number(run.points)} / {number(run.robot.capital)} points de test</strong>
                {run.active && <> · <span className="inline-block">{run.remaining} jour{run.remaining > 1 && 's'} à valider ({number(run.pointsLeft)} pts)</span></>}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="num text-sm">Prix du robot · {number(run.robot.capital)} FCFA fictifs</p>
                {!!run.completed.length && <button aria-expanded={expanded === id} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-accent" onClick={() => setExpanded(expanded === id ? '' : id)}>
                  Historique des séances {expanded === id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>}
              </div>
              {run.cycleDays !== DAYS_REQUIRED && <p className="mt-2 text-xs text-muted-foreground">Ancien cycle de {run.cycleDays} jours terminé. Le résultat est conservé.</p>}
              {run.history.length > run.cycleDays && <p className="mt-2 text-xs text-muted-foreground">{run.history.length} séances enregistrées. Seules les {run.cycleDays} premières comptent pour le seuil.</p>}
              {expanded === id && !!run.completed.length && <Replay robot={run.robot} days={run.history} cycleDays={run.cycleDays} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
