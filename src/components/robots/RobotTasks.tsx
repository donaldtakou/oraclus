import { useState } from 'react';
import ChristmasQuiz from '@/components/ChristmasQuiz';
import { ArrowRight, CheckCircle2, LoaderCircle, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useRobotSimulation } from '@/hooks/useRobotSimulation';
import { dayLabel, number, pointsPerDay, readSession, utcDay, type Robot } from '@/lib/robot-simulator';
import { changeColor, formatChange } from '@/lib/market';

export default function RobotTasks() {
  const { day, dispatch, loading, error, active, pending } = useRobotSimulation();
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<{ day: number; ids: number[] } | null>(null);
  const failed = failure?.day === day ? failure.ids.filter(id => pending.some(run => run.robotId === id)) : [];
  const cache = useQueryClient();

  async function replay(robot: Robot) {
    const candle = await cache.fetchQuery({
      queryKey: ['robot-session', robot.base + 'USDT', day],
      queryFn: ({ signal }) => readSession(robot, day, signal), retry: false, staleTime: Infinity, networkMode: 'always',
    });
    return dispatch({ type: 'replay', id: robot.id, sessionDay: utcDay(candle.openTime) });
  }

  async function start() {
    if (running || !pending.length) return;
    setRunning(true);
    setFailure(null);
    const results = await Promise.allSettled(pending.map(run => replay(run.robot)));
    setFailure({ day, ids: pending.filter((_, i) => results[i].status === 'rejected').map(r => r.robot.id) });
    setRunning(false);
  }

  return (<>
    <section aria-label="Séance des robots" className="surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Simulation · {dayLabel(day)}</p>
          <h2 className="mt-1 text-xl">Tâche quotidienne des robots</h2>
        </div>
        {!!active.length && <span className="num text-sm font-semibold">{active.length - pending.length} / {active.length} {active.length > 1 ? 'terminés' : 'terminé'}</span>}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-accent">{error}</p>}
      {loading ? <p role="status">Chargement…</p> : !active.length ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">Choisissez un robot pour commencer la simulation.</p>
          <Link to="/plans" className="btn-primary">Choisir un robot <ArrowRight size={16} /></Link>
        </div>
      ) : <>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Lancez la tâche avant minuit UTC. Chaque robot compare les cours d’ouverture et de clôture de la veille sur Binance Spot. Un jour manqué ne se rattrape pas. Aucune transaction réelle.
        </p>
        <ul className="my-5 divide-y divide-border border-y border-border" aria-live="polite">
          {active.map(run => {
            const candle = cache.getQueryData<{open: number; close: number}>(['robot-session', run.robot.base + 'USDT', day]);
            const change = candle && (candle.close / candle.open - 1) * 100;
            return <li className="flex flex-wrap items-center justify-between gap-2 py-4" key={run.robot.id}>
              <div><h3 className="text-base">{run.robot.reference}</h3>
                <span className="text-xs text-muted-foreground">{run.robot.base}/USDT{run.done && ' · +' + number(pointsPerDay(run.robot)) + ' points'}</span>
              </div>
              <div className="inline-flex items-center gap-2 text-sm">
                {run.done ? <><CheckCircle2 size={17} className="text-success" />Terminé
                  {change !== undefined && <span className={changeColor(change)}>{formatChange(change)}</span>}</> :
                  running ? <><LoaderCircle size={16} className="animate-spin" />Analyse en cours…</> :
                    failed.includes(run.robot.id) ? 'Cours indisponibles' : 'À lancer'}
              </div>
            </li>;
          })}
        </ul>
        {failed.length > 0 && <p role="alert" className="mb-4 text-sm text-accent">Les séances indisponibles n’ont pas été validées. Réessayez avant minuit UTC.</p>}
        <div className="flex flex-wrap items-center gap-4">
          {!!pending.length && <button type="button" disabled={running} className="btn-primary" onClick={() => void start()}>
            {running ? <><LoaderCircle className="animate-spin" size={16} />Analyse des cours…</> : <><Play size={16} />{failed.length ? 'Réessayer' : 'Lancer la tâche'}</>}
          </button>}
          <Link to="/investments?mode=demo" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent">Voir mes actifs simulés <ArrowRight size={16} /></Link>
        </div>
      </>}
    </section>
    {!loading && <ChristmasQuiz day={day} />}
  </>);
}
