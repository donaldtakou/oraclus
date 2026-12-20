import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { DAY_MS, portfolio, readSimulation, updateSimulation, utcDay, type SimulationAction } from '@/lib/robot-simulator';

const changed = 'oraclys-simulation-changed';

function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(changed, notify);
  };
}

// These practice records stay on the current device and never enter the wallet.
export function useRobotSimulation() {
  const { user, loading } = useAuth();
  const key = 'oraclys.robots.v1.' + (user?.id ?? 'guest');
  const [day, setDay] = useState(() => utcDay());
  const [error, setError] = useState('');
  const raw = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key); } catch { return undefined; }
  });
  const simulation = useMemo(() => {
    try { return raw === undefined ? null : readSimulation(raw); } catch { return null; }
  }, [raw]);
  useEffect(() => {
    const refresh = () => setDay(utcDay());
    const timer = window.setTimeout(refresh, Math.max(1, (day + 1) * DAY_MS - Date.now() + 10));
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [day]);

  const dispatch = useCallback(async (action: SimulationAction) => {
    if (loading) return false;
    const save = () => {
      if (utcDay() !== day) {
        setDay(utcDay());
        setError('Une nouvelle journée a commencé. Vérifiez les tâches du jour.');
        return false;
      }
      const previous = readSimulation(localStorage.getItem(key));
      const next = updateSimulation(previous, action, day);
      if (next !== previous) localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(changed));
      setError('');
      return true;
    };
    try {
      return navigator.locks ? await navigator.locks.request(key, save) : save();
    } catch {
      setError('Enregistrement impossible. Vérifiez le stockage du navigateur.');
      return false;
    }
  }, [key, loading, day]);

  const runs = simulation && !loading ? portfolio(simulation, day) : [];
  const active = runs.filter(run => run.active);
  return {
    runs, active, today: runs.filter(run => run.active || run.finishedOn === day),
    pending: active.filter(run => !run.done),
    day, dispatch, loading, error: simulation ? error : 'Historique local inaccessible. Vérifiez le stockage de ce navigateur.',
  };
}
