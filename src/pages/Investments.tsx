import { useCallback, useEffect, useState } from 'react';
import RobotAssets from '@/components/robots/RobotAssets';
import { Calendar, Store } from 'lucide-react';
import { photos } from '@/lib/photos';
const heroBanner = photos.excavator.src;

import { useNavigate } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { formatCurrency } from '@/lib/plans';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

interface Rental {
  id: string;
  amount: number;
  daily_return: number;
  total_return: number | null;
  days_completed: number;
  duration_days: number;
  status: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  plan: {
    name: string;
    symbol: string;
    element: string;
  } | null;
}

const fmtDate = (d: string | null) => {
  if (!d) return '--';
  const date = new Date(d);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
};

const Investments = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('investments')
      .select('*, plan:investment_plans(name, symbol, element)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setFailed(!!error);
    setRentals((data as unknown as Rental[]) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (failed) return <main className="mx-auto max-w-6xl px-4 py-8">
    <h1 className="text-2xl font-bold">Mes actifs</h1>
    <p className="my-4" role="alert">Impossible de vérifier vos achats. Vérifiez votre historique avant de refaire une opération.</p>
    <button className="btn-ghost" onClick={() => void load()}>Réessayer</button>
    <BottomNavigation />
  </main>;

  const totalDaily = rentals
    .filter((r) => r.status === 'active')
    .reduce((s, r) => s + Number(r.daily_return), 0);

  const active = rentals.filter((r) => r.status === 'active');
  const invested = rentals.reduce((s, r) => s + Number(r.amount), 0);
  const recorded = rentals.every(r => r.total_return != null)
    ? formatCurrency(rentals.reduce((sum, r) => sum + Number(r.total_return), 0)) : '—';

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="mx-auto max-w-6xl px-4 pt-6 lg:px-8">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Mes actifs</h1>
        <div className="mt-5"><RobotAssets /></div>
        <h2 className="mt-8 border-t border-border pt-6 text-lg">Équipements du compte</h2>
        <p className="mt-2 text-sm text-muted-foreground">Le cumul reprend les montants enregistrés sur vos équipements. Le solde du compte tient aussi compte des autres opérations.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Montant journalier prévu', formatCurrency(totalDaily), ''],
            ['Plans en cours', `${active.length} / ${rentals.length}`, ''],
            ['Montant investi', formatCurrency(invested), ''],
            ['Cumul enregistré', recorded, ''],
          ].map(([l, v, c]) => (
            <div key={l} className="min-w-0 rounded-xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{l}</p><p className={`num mt-1 truncate font-display text-xl font-semibold ${c}`}>{v}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8">
        {rentals.length === 0 ? (
          <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-dashed border-border bg-card md:grid-cols-2">
            <img src={heroBanner} alt="Équipements ORACLYS" loading="lazy" className="h-48 w-full object-cover md:h-full" />
            <div className="p-8">
              <Store className="h-6 w-6 text-muted-foreground" />
              <h3 className="mt-4 font-display text-xl font-semibold">Aucun investissement actif</h3>
              <p className="mt-2 text-sm text-muted-foreground">Vos équipements et les montants en FCFA apparaissent dans cette rubrique séparée.</p>
              <button onClick={() => navigate('/equipements')} className="btn-primary mt-6">Voir les équipements</button>
            </div>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4">
            {rentals.map((r) => {
              const cumulative = r.total_return == null ? '—' : formatCurrency(Number(r.total_return));
              const progress = Math.min(100, Math.round((r.days_completed / r.duration_days) * 100));
              return (
                <li key={r.id} className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 shadow-sm md:grid-cols-[1.2fr_2fr_1.2fr] md:items-center md:gap-8">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${r.status === 'active' ? 'bg-success' : 'bg-muted-foreground'}`} />
                      <p className="font-display text-lg font-semibold">{r.plan?.name || 'Plan ORACLYS'}</p>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Calendar className="h-3.5 w-3.5" />{fmtDate(r.start_date || r.created_at)} → {fmtDate(r.end_date)} · {r.status === 'active' ? 'Actif' : 'Terminé'}</p>
                  </div>
                  <div>
                    <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>Progression</span><span className="num">{r.days_completed}/{r.duration_days} jours</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} /></div>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:grid-cols-1">
                    {[['Investi', formatCurrency(Number(r.amount))], ['Prévu par jour', formatCurrency(Number(r.daily_return))], ['Cumul enregistré', cumulative]].map(([l, v]) => (
                      <div key={l} className="flex justify-between gap-3"><dt className="text-muted-foreground">{l}</dt><dd className="num font-medium">{v}</dd></div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <BottomNavigation />
    </div>
  );
};

export default Investments;
