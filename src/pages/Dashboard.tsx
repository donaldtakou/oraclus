import { DAYS_REQUIRED } from '@/lib/robot-cycle';
import { useState } from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, ChartNoAxesCombined, ClipboardList, Eye, EyeOff, Gift, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import Logo from '@/components/Logo';
import RobotCatalog from '@/components/robots/RobotCatalog';
import { useAuth } from '@/hooks/useAuth';
import { useWithdrawableAmount } from '@/hooks/useWithdrawableAmount';
import { isChristmasDay, isHolidaySeason } from '@/lib/seasonal';

const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format;
const shortcuts = [
  { to: '/market', label: 'Marché crypto', icon: ChartNoAxesCombined },
  { to: '/tasks', label: 'Tâches du jour', icon: ClipboardList },
  { to: '/transactions', label: 'Historique', icon: History },
  { to: '/redeem', label: 'Code cadeau', icon: Gift },
];

const Dashboard = () => {
  const { profile } = useAuth();
  const withdrawal = useWithdrawableAmount();
  const [hidden, setHidden] = useState(false);
  const balance = Number(profile?.balance || 0);
  const earned = Number(profile?.total_earned || 0);
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const greeting = isChristmasDay() ? 'Joyeux Noël' : 'Bienvenue';
  const name = firstName && !/\d/.test(firstName) ? ', ' + firstName : '';

  return (
    <main className="min-h-screen bg-background pb-28">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
          <Link to="/" aria-label="Accueil ORACLYS"><Logo size="sm" /></Link>
          <Link to="/profile/notifications" aria-label="Notifications" className="grid h-11 w-11 place-items-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground"><Bell size={19} /></Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <h1 className="py-5 font-display text-2xl font-bold tracking-tight sm:py-7 sm:text-3xl">{greeting}{name}</h1>
        <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr] lg:gap-5">
          <section aria-label="Mon solde" className="rounded-md bg-foreground p-5 text-background sm:px-7 sm:py-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-background/80">Solde du compte</p>
              <button type="button" className="-my-2 -mr-2 grid h-11 w-11 place-items-center text-background/80 hover:text-background"
                aria-label={hidden ? 'Afficher les montants' : 'Masquer les montants'} onClick={() => setHidden(!hidden)}>
                {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            <p className="num mt-2 break-words text-3xl font-semibold tracking-tight sm:text-[42px] sm:leading-tight">
              {hidden ? '••••' : fmt(balance)}<span className="ml-2 text-base font-medium text-background/70">FCFA</span>
            </p>
            <dl className="mt-4 space-y-2 border-t border-background/20 pt-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <dt className="text-background/80">Revenus cumulés</dt>
                <dd className="num font-medium">{hidden ? '••••' : fmt(earned)} FCFA</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <dt className="text-background/80">Retirable avant frais</dt>
                <dd className="num font-semibold" aria-live="polite">
                  {hidden ? '•••• FCFA' : withdrawal.amount !== null ? fmt(withdrawal.amount) + ' FCFA' : withdrawal.loading ? 'Vérification…' :
                    <>Indisponible <button type="button" className="ml-1 text-xs underline" onClick={withdrawal.retry}>Réessayer</button></>}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-background/75">Les revenus déjà crédités sont inclus dans le solde. Les achats et retraits réduisent le solde sans effacer le cumul.</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link to="/deposit" className="btn-primary min-h-12 !px-2"><ArrowDownLeft size={17} />Recharger</Link>
              <Link to="/withdraw" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-background text-sm font-semibold text-foreground hover:bg-background/90"><ArrowUpRight size={17} />Retirer</Link>
            </div>
          </section>
          <nav aria-label="Accès rapide" className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border">
            {shortcuts.map(({ to, icon: Icon, label }) => (
              <Link key={to} to={to} className="flex flex-col items-start justify-center gap-2 bg-card p-3 text-[13px] font-semibold hover:bg-secondary sm:gap-3 sm:p-5 sm:text-sm">
                <Icon className="text-primary" size={21} />
                <span className="flex w-full items-center justify-between gap-1">{label}<ArrowRight className="hidden text-muted-foreground sm:block" size={16} /></span>
              </Link>
            ))}
          </nav>
        </div>
        {isHolidaySeason() && (
          <Link to="/redeem" className="mt-4 flex items-center gap-3 rounded-md border border-border bg-secondary/50 px-4 py-3 text-sm hover:bg-secondary">
            <Gift className="shrink-0 text-primary" size={18} />
            <span>Les codes cadeaux des fêtes servent à acheter des équipements. Leur montant n’est pas retirable.</span>
            <ArrowRight className="ml-auto shrink-0" size={16} />
          </Link>
        )}

        <section className="pt-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold sm:text-xl">Robots de trading</h2>
            <Link to="/plans" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline">Tout voir <ArrowRight size={16} /></Link>
          </div>
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">Chaque robot termine sa simulation après {DAYS_REQUIRED} jours validés, consécutifs ou non. Les bonus de Noël sont exclus du calcul. Les points ne sont pas retirables.</p>
          <RobotCatalog compact />
        </section>
      </div>
      <BottomNavigation />
    </main>
  );
};

export default Dashboard;
