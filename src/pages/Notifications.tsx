import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Users } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/plans';

const statusLabels: Record<string, string> = {
  completed: 'Terminé', pending: 'En attente', processing: 'En cours', failed: 'Échec',
  cancelled: 'Annulé', rejected: 'Refusé', refunded: 'Remboursé', paid: 'Crédité',
};
const kinds = {
  deposit: { title: 'Dépôt', icon: ArrowDownLeft, link: '/transactions?type=deposit' },
  withdrawal: { title: 'Retrait', icon: ArrowUpRight, link: '/transactions?type=withdrawal' },
  commission: { title: 'Commission', icon: Users, link: '/transactions' },
};

async function activity(id: string) {
  const fields = 'id,amount,created_at,status';
  const [deposits, withdrawals, commissions] = await Promise.all([
    supabase.from('deposits').select(fields).eq('user_id', id).order('created_at', { ascending: false }).limit(20),
    supabase.from('withdrawals').select(fields).eq('user_id', id).order('created_at', { ascending: false }).limit(20),
    supabase.from('commissions').select(fields).eq('referrer_id', id).order('created_at', { ascending: false }).limit(20),
  ]);
  if (deposits.error || withdrawals.error || commissions.error) throw new Error('Activité indisponible');
  return [
    ...deposits.data.map(row => ({ ...row, kind: 'deposit' as const })),
    ...withdrawals.data.map(row => ({ ...row, kind: 'withdrawal' as const })),
    ...commissions.data.map(row => ({ ...row, kind: 'commission' as const })),
  ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 20);
}

export default function Notifications() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['account-activity', user?.id], enabled: !!user, gcTime: 0,
    queryFn: () => activity(user!.id),
  });
  return (
    <>
      <Workspace kicker="Mon compte" title="Notifications" intro="État de vos 20 dernières opérations de dépôt, de retrait et de parrainage."
        right={<button className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold" onClick={() => void query.refetch()} disabled={query.isFetching}>
          <RefreshCw size={16} className={query.isFetching ? 'animate-spin' : ''} />Actualiser
        </button>}>
        {query.isLoading ? <p role="status">Chargement des opérations…</p> : query.isError ?
          <p role="alert">Activité indisponible. Utilisez « Actualiser » pour réessayer.</p> :
          !query.data?.length ? <p>Aucune opération à afficher pour le moment.</p> :
          <ul className="max-w-3xl divide-y divide-border">
            {query.data.map(row => {
              const { title, icon: Icon, link } = kinds[row.kind];
              return <li key={row.kind + row.id}>
                <Link to={link} className="flex items-center gap-3 py-4 hover:text-accent">
                  <Icon size={19} className="shrink-0" />
                  <div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{title}</p>
                    <time dateTime={row.created_at} className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  </div>
                  <div className="text-right text-sm"><p className="num font-semibold">{formatCurrency(row.amount)}</p>
                    <p className="text-xs text-muted-foreground">{statusLabels[row.status] ?? 'Statut à vérifier'}</p>
                  </div>
                </Link>
              </li>;
            })}
          </ul>}
        <Link to="/transactions" className="btn-ghost mt-6">Voir le relevé complet</Link>
      </Workspace>
      <BottomNavigation />
    </>
  );
}
