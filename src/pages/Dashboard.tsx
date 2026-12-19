import { useEffect, useState } from 'react';
import { Bell, ArrowDownLeft, ArrowRight, ArrowUpRight, Gift, Snowflake } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import Logo from '@/components/Logo';
import PlanCard from '@/components/app/PlanCard';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { isChristmasDay, isHolidaySeason } from '@/lib/seasonal';

interface PlanRow { id: string; name: string; min_amount: number; daily_return_rate: number; duration_days: number; is_active?: boolean; symbol?: string; }
const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n));

const Dashboard = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [plans, setPlans] = useState<PlanRow[]>([]);

  useEffect(() => {
    supabase.from('investment_plans').select('id,name,min_amount,daily_return_rate,duration_days,is_active,symbol').eq('is_active', true).order('min_amount').then(({ data }) => setPlans((data as unknown as PlanRow[]) || []));
  }, []);

  const balance = Number(profile?.balance || 0);
  const earned = Number(profile?.total_earned || 0);

  const name = profile?.full_name?.split(' ')[0];
  const christmasDay = isChristmasDay();
  const holidaySeason = isHolidaySeason();

  return (
    <main className="min-h-screen bg-background pb-28">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 lg:px-8">
          <Logo size="sm" />
          <button onClick={() => navigate('/profile/notifications')} aria-label="Notifications" className="flex h-9 w-9 items-center justify-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground"><Bell className="h-4 w-4" /></button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 lg:px-8">
        <section className="py-6">
          <div className="rounded-xl border-t-2 border-t-primary bg-foreground p-5 text-background sm:p-7">
            <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-background/70">
              <Snowflake className="h-3.5 w-3.5 text-[hsl(var(--festive-gold))]" />
              {christmasDay ? (name ? `Joyeux Noël, ${name}` : 'Joyeux Noël · Accueil') : (name ? `Bonjour, ${name}` : 'Accueil')}
            </p>
            <p className="mt-4 text-sm text-background/70">Solde disponible</p>
            <h1 className="num mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">{fmt(balance)}<span className="ml-2 text-lg font-medium text-background/60">FCFA</span></h1>
            <p className="mt-2 inline-flex items-center gap-1 text-sm text-background/80"><ArrowUpRight className="h-4 w-4" /> {fmt(earned)} FCFA gagnés au total</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button onClick={() => navigate('/deposit')} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-primary-foreground hover:bg-primary/90"><ArrowDownLeft className="h-4 w-4" /> Recharger</button>
              <button onClick={() => navigate('/withdraw')} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-background font-semibold text-foreground hover:bg-background/90"><ArrowUpRight className="h-4 w-4" /> Retirer</button>
            </div>
          </div>
        </section>

        {holidaySeason && (
          <section aria-label="Cadeau de Noël" className="mb-7 grid grid-cols-1 gap-4 border border-border border-l-4 border-l-primary bg-card p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
            <div className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-secondary text-primary"><Gift className="h-5 w-5" /></span>
              <div>
                <p className="eyebrow">Édition de Noël · codes cadeaux</p>
                <h2 className="mt-1 font-display text-lg font-semibold">Un petit cadeau pour vos achats d’équipement</h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Échangez un code cadeau existant pour découvrir son montant. Le bonus reste réservé aux équipements et n’est pas retirable.</p>
              </div>
            </div>
            <button onClick={() => navigate('/redeem')} className="btn-primary min-h-11 shrink-0 px-4">Voir les codes cadeaux <ArrowRight className="h-4 w-4" /></button>
          </section>
        )}

        <section className="pb-6">
          <div className="flex items-end justify-between"><h2 className="font-display text-lg font-semibold">Plans ORACLYS</h2><button onClick={() => navigate('/plans')} className="text-sm text-muted-foreground hover:text-foreground">Tout voir →</button></div>
          {plans.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">Aucun plan disponible pour le moment.</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan, i) => <PlanCard key={plan.id} plan={plan} index={i} insufficient={balance < plan.min_amount} onBuy={() => navigate(balance < plan.min_amount ? '/deposit' : '/plans')} />)}
            </div>
          )}
        </section>
      </div>
      <BottomNavigation />
    </main>
  );
};

export default Dashboard;
