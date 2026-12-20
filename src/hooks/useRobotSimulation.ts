import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { DAY_MS, portfolio, readSimulation, updateSimulation, utcDay, type SimulationAction } from '@/lib/robot-simulator';
import { getRobotTestAccount, recordRobotTestSession } from '@/lib/robot-test-account';

const changed = 'oraclys-simulation-changed';
const accountKey = (userId?: string) => ['robot-test-account', userId] as const;

function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(changed, notify);
  };
}

// Progress stays on this device; purchase and reward amounts are validated by PostgreSQL.
export function useRobotSimulation() {
  const { user, loading: authLoading } = useAuth();
  const cache = useQueryClient();
  const account = useQuery({
    queryKey: accountKey(user?.id),
    enabled: !!user,
    queryFn: getRobotTestAccount,
  });
  const loading = authLoading || (!!user && account.isLoading);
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
    if (loading || !user) {
      setError('Connectez-vous pour utiliser les robots de test.');
      return false;
    }
    const save = () => {
      if (utcDay() !== day) {
        setDay(utcDay());
        setError('Une nouvelle journée a commencé. Vérifiez les tâches du jour.');
        return false;
      }
      const previous = readSimulation(localStorage.getItem(key));
      const next = updateSimulation(previous, action, day);
      if (next === previous) return false;
      if (action.type === 'activate' && !action.purchaseId) {
        setError('Achetez ce robot avec votre solde de test avant de l’activer.');
        return false;
      }
      if (action.type === 'replay') {
        const run = [...previous.runs].reverse().find(item => item.robotId === action.id && item.purchaseId);
        const purchase = account.data?.purchases.find(item => item.id === run?.purchaseId && item.status === 'active');
        if (!run?.purchaseId || !purchase) {
          setError('Achat actif introuvable pour ce robot.');
          return false;
        }
        return recordRobotTestSession(run.purchaseId, action.sessionDay).then(async () => {
          localStorage.setItem(key, JSON.stringify(next));
          window.dispatchEvent(new Event(changed));
          await cache.invalidateQueries({ queryKey: accountKey(user.id) });
          setError('');
          return true;
        });
      }
      if (next !== previous) localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(changed));
      setError('');
      return true;
    };
    try {
      return navigator.locks ? await navigator.locks.request(key, save) : save();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Enregistrement impossible. Vérifiez votre connexion et réessayez.');
      return false;
    }
  }, [account.data, cache, key, loading, user, day]);

  const purchaseIds = new Set(account.data?.purchases.map(purchase => purchase.id) ?? []);
  const runs = simulation && !loading ? portfolio(simulation, day).filter(run => run.purchaseId && purchaseIds.has(run.purchaseId)) : [];
  const active = runs.filter(run => run.active);
  return {
    runs, active, today: runs.filter(run => run.active || run.finishedOn === day),
    pending: active.filter(run => !run.done), account: account.data, refreshAccount: account.refetch,
    day, dispatch, loading, error: account.isError ? 'Solde de test indisponible. Réessayez.' : simulation ? error : 'Historique local inaccessible. Vérifiez le stockage de ce navigateur.',
  };
}
