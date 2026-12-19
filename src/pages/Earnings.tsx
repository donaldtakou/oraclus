import { useEffect, useState, useCallback } from 'react';
import { Workspace } from '@/components/app/Workspace';
import { Link } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

const nf = new Intl.NumberFormat('fr-FR');

const Earnings = () => {
  const { user, profile } = useAuth();
  const [rows, setRows] = useState({ commissions: 0, tasks: 0, news: 0, quiz: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setFailed(false);
    const [c, t, n, q] = await Promise.all([
      supabase.from('commissions').select('amount').eq('referrer_id', user.id).eq('status', 'completed'),
      supabase.from('daily_tasks').select('amount_earned').eq('user_id', user.id),
      supabase.from('news_reads').select('reward').eq('user_id', user.id),
      supabase.from('quiz_attempts').select('reward').eq('user_id', user.id),
    ]);
    if (c.error || t.error || n.error || q.error) {
      setFailed(true);
      setLoading(false);
      return;
    }
    const sum = (arr: unknown[] | null, key: string): number =>
      (arr || []).reduce<number>((s, r) => s + Number((r as Record<string, number>)[key] || 0), 0);
    setRows({
      commissions: sum(c.data, 'amount'),
      tasks: sum(t.data, 'amount_earned'),
      news: sum(n.data, 'reward'),
      quiz: sum(q.data, 'reward'),
    });
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  if (failed) return <>
    <Workspace kicker="Revenus" title="Mes revenus">
      <p role="alert">Impossible de vérifier tous les montants de votre historique.</p>
      <button className="btn-ghost mt-4" onClick={() => void load()}>Réessayer</button>
    </Workspace>
    <BottomNavigation />
  </>;

  const total = rows.commissions + rows.tasks + rows.news + rows.quiz;

  const items = [
    { label: 'Commissions de parrainage', value: rows.commissions, to: '/team' },
    { label: 'Tâches créditées en FCFA', value: rows.tasks, to: null },
    { label: "Actualités de l'entreprise", value: rows.news, to: '/news' },
    { label: 'Anciens quiz en FCFA', value: rows.quiz, to: null },
  ];

  return (
    <>
      <Workspace kicker="Revenus" title="Mes revenus" intro="Historique en FCFA. Les points de simulation et du quiz de Noël restent séparés de votre solde.">
        <section className="grid grid-cols-1 gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="bg-card p-5"><p className="text-xs text-muted-foreground">Total des sources affichées</p><p className="num mt-2 font-display text-3xl font-bold">{loading ? '—' : nf.format(total)} <span className="text-base font-medium text-muted-foreground">FCFA</span></p></div>
          <div className="bg-card p-5"><p className="text-xs text-muted-foreground">Total investi</p><p className="num mt-2 font-display text-xl font-semibold">{nf.format(Number(profile?.total_invested || 0))}</p></div>
          <div className="bg-card p-5"><p className="text-xs text-muted-foreground">Solde actuel</p><p className="num mt-2 font-display text-xl font-semibold">{nf.format(Number(profile?.balance || 0))}</p></div>
        </section>
        <h2 className="mt-10 font-display text-lg font-semibold">Par source</h2>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {items.map((i) => {
            const pct = total > 0 ? (i.value / total) * 100 : 0;
            const layout = "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-4 sm:grid-cols-[240px_1fr_140px]";
            const details = (
              <>
                  <span className="text-sm font-medium">{i.label}</span>
                  <span className="num text-right text-sm font-semibold sm:order-last">{loading ? '—' : `${nf.format(i.value)} F`}</span>
                  <span className="col-span-2 h-1.5 overflow-hidden rounded-sm bg-secondary sm:col-span-1"><span className="block h-full bg-primary" style={{ width: `${pct}%` }} /></span>
              </>
            );
            return <li key={i.label}>{i.to
              ? <Link to={i.to} className={layout + ' hover:text-primary'}>{details}</Link>
              : <div className={layout}>{details}</div>}
            </li>;
          })}
        </ul>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default Earnings;
