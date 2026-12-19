import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { formatCurrency } from '@/lib/plans';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import Logo from '@/components/Logo';
import PlanCard from '@/components/app/PlanCard';

interface InvestmentPlan {
  id: string;
  name: string;
  symbol: string;
  atomic_number: number;
  min_amount: number;
  daily_return_rate: number;
  duration_days: number;
  description?: string | null;
  is_active?: boolean;
  is_one_time?: boolean;
}

const Plans = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [ownedPlanIds, setOwnedPlanIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);

  const fetchPlans = useCallback(async () => {
    const { data, error } = await supabase
      .from('investment_plans')
      .select('*')
      .order('min_amount', { ascending: true });

    if (error) {
      toast.error('Erreur lors du chargement des plans');
      setLoading(false);
      return;
    }
    setPlans((data as unknown as InvestmentPlan[]) || []);

    if (user) {
      const { data: invs } = await supabase.from('investments').select('plan_id').eq('user_id', user.id);
      setOwnedPlanIds(new Set((invs || []).map((i) => i.plan_id as string)));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { void fetchPlans(); }, [fetchPlans]);

  const handlePurchase = async (plan: InvestmentPlan) => {
    if (!user || !profile) { toast.error('Veuillez vous connecter'); return; }
    const currentBalance = Number(profile.balance);
    if (currentBalance < plan.min_amount) {
      toast.error(`Solde insuffisant. Il faut ${formatCurrency(plan.min_amount)}`);
      navigate('/deposit');
      return;
    }
    if (plan.is_one_time && ownedPlanIds.has(plan.id)) {
      toast.error('Ce plan est limité à un achat unique par utilisateur.');
      return;
    }

    try {
      const { data: usable } = await supabase.rpc('get_balance_without_commissions', { p_user_id: user.id });
      if ((Number(usable) || 0) < plan.min_amount) {
        toast.error("Les gains de parrainage ne peuvent pas servir à l'achat de plans.");
        return;
      }
    } catch (err) { console.error(err); }

    setPurchasing(plan.id);
    try {
      const { error: investError } = await supabase.rpc('purchase_investment' as never, { p_plan_id: plan.id } as never);
      if (investError) throw investError;

      await refreshProfile();
      toast.success(`${plan.name} activé ! Revenus quotidiens à partir de demain.`);
      navigate('/investments');
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de l'achat du plan");
    } finally { setPurchasing(null); }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const balance = profile ? Number(profile.balance) : 0;

  const rows = plans.map((plan) => {
    const dailyReturn = Math.round(plan.min_amount * Number(plan.daily_return_rate) / 100);
    const totalReturn = dailyReturn * plan.duration_days;
    return {
      plan, dailyReturn, totalReturn,
      roi: Math.round((totalReturn / plan.min_amount) * 100),
      isClosed: plan.is_active === false,
      alreadyOwned: !!plan.is_one_time && ownedPlanIds.has(plan.id),
      insufficient: balance < plan.min_amount,
    };
  });
  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 lg:px-8">
          <Logo size="sm" />
          <span className="num text-sm text-muted-foreground">Solde : <span className="font-semibold text-foreground">{formatCurrency(balance)}</span></span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8">
        <div className="rounded-xl bg-foreground p-5 text-background sm:p-7">
          <p className="text-xs uppercase tracking-[0.2em] text-background/60">Catalogue · Machines de minage</p>
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-4xl">Robots de minage ORACLYS</h1>
          <p className="mt-2 max-w-2xl text-sm text-background/70">Comparez les robots et leurs prix en FCFA. Les revenus de ces plans suivent les règles ORACLYS et ne sont pas des ordres passés sur une bourse. Votre solde : <span className="num font-semibold text-background">{formatCurrency(balance)}</span></p>
        </div>
        {rows.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">Aucun plan disponible pour le moment.</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((r, i) => (
              <PlanCard key={r.plan.id} plan={r.plan} index={i}
                state={r.isClosed ? 'closed' : r.alreadyOwned ? 'owned' : purchasing === r.plan.id ? 'busy' : 'open'}
                insufficient={r.insufficient} onBuy={() => handlePurchase(r.plan)} />
            ))}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
  );
};

export default Plans;
