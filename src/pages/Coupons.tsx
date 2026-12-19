import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Gift } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/plans';

export default function Coupons() {
  const { user, profile } = useAuth();
  const history = useQuery({
    queryKey: ['gift-redemptions', user?.id], enabled: !!user, gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('gift_code_redemptions').select('id,amount,created_at')
        .eq('user_id', user!.id).order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  return (
    <>
      <Workspace kicker="Mon compte" title="Mes codes cadeaux" intro="Le bonus restant est utilisé en priorité pour vos achats d’équipements. Il ne peut pas être retiré.">
        <section className="max-w-3xl rounded-md border-t-2 border-primary bg-foreground p-5 text-background">
          <h2 className="flex items-center gap-2 text-sm font-medium"><Gift size={18} />Bonus cadeau disponible</h2>
          <p className="num my-4 text-3xl font-bold">{profile?.gift_balance == null ? 'Indisponible' : formatCurrency(profile.gift_balance)}</p>
          <div className="flex flex-wrap gap-3">
            <Link className="btn-primary" to="/redeem">Échanger un code</Link>
            <Link className="inline-flex items-center px-3 py-2 text-sm font-semibold hover:underline" to="/equipements">Voir les équipements →</Link>
          </div>
        </section>
        <h2 className="mb-3 mt-8 text-lg">Historique des codes utilisés</h2>
        {history.isLoading ? <p role="status">Chargement de l’historique…</p> : history.isError ?
          <p role="alert">Historique indisponible. <button className="text-accent underline" onClick={() => void history.refetch()}>Réessayer</button></p> :
          !history.data?.length ? <p className="text-sm text-muted-foreground">Vous n’avez encore utilisé aucun code cadeau.</p> :
          <ul className="max-w-3xl divide-y divide-border border-y border-border">
            {history.data.map(row => <li key={row.id} className="flex flex-wrap justify-between gap-3 py-4 text-sm">
              <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</time>
              <span className="num font-semibold">+{formatCurrency(row.amount)}</span>
            </li>)}
          </ul>}
      </Workspace>
      <BottomNavigation />
    </>
  );
}
