import { DAYS_REQUIRED } from '@/lib/robot-cycle';
import { Bot, Boxes, ClipboardCheck, ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import PublicHeader from '@/components/PublicHeader';
import BottomNavigation from '@/components/BottomNavigation';
import RobotCatalog from '@/components/robots/RobotCatalog';
import RobotTasks from '@/components/robots/RobotTasks';
import RobotAssets from '@/components/robots/RobotAssets';
import { useAuth } from '@/hooks/useAuth';

const sections = [
  { path: '/plans', label: 'Robots', icon: Bot },
  { path: '/tasks', label: 'Tâches', icon: ClipboardCheck },
  { path: '/investments', label: 'Actifs', icon: Boxes },
];

export default function Plans() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  return (
    <>
      <PublicHeader />
      <main className={`mx-auto max-w-6xl px-3 pt-4 sm:px-6 sm:pt-7 lg:px-8 ${user ? 'pb-28' : 'pb-10'}`}>
        {pathname === '/plans' ? <header className="flex flex-wrap items-center justify-between gap-5 rounded-md bg-foreground p-5 text-background sm:p-7">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[hsl(var(--festive-gold))]">Simulation gratuite · {DAYS_REQUIRED} jours validés</p>
            <h1 className="mt-2 text-[26px] leading-tight tracking-tight sm:text-3xl">Robots de trading</h1>
            <p className="mt-2 text-sm leading-relaxed text-background/80">Chaque robot s’arrête lorsque ses points atteignent son capital fictif de départ. Vous pouvez espacer les séances. Les bonus de Noël restent séparés.</p>
          </div>
          <div className="max-w-xs border-l-2 border-[hsl(var(--festive-gold))] pl-4">
            <p className="text-sm font-semibold"><span className="num mr-2 text-2xl">1 / {DAYS_REQUIRED}</span>de l’objectif par séance</p>
            <p className="mt-1 text-xs leading-relaxed text-background/75">Une validation par jour avant minuit UTC. Aucun ordre réel ni prélèvement. Points non retirables.</p>
          </div>
        </header> : <header className="rounded-md bg-foreground px-5 py-4 text-background">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[hsl(var(--festive-gold))]">Simulation gratuite · {DAYS_REQUIRED} jours validés</p>
          <h1 className="mt-1 text-2xl">{pathname === '/tasks' ? 'Tâches du jour' : 'Mes actifs simulés'}</h1>
          <p className="mt-1 text-sm text-background/80">Aucun ordre réel. Les points ne sont pas retirables.</p>
        </header>}
        <nav aria-label="Simulation" className="mb-5 mt-3 flex justify-between border-b border-border sm:justify-start sm:gap-5">
          {sections.map(({ path, icon: Icon, label }) =>
            <Link key={path} to={path === '/plans' ? path : path + '?mode=demo'} aria-current={pathname === path ? 'page' : undefined}
              className={`-mb-px inline-flex min-h-12 items-center justify-center gap-1.5 border-b-2 px-2 text-sm font-semibold sm:px-4 ${path === pathname ? 'border-primary text-accent' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              <Icon size={17} />{label}
            </Link>)}
        </nav>
        {pathname === '/plans' ? <RobotCatalog /> : pathname === '/tasks' ? <RobotTasks /> : <RobotAssets />}
        <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border py-4 text-xs text-muted-foreground">
          <span>Progression {user ? 'de votre compte' : 'visiteur'} enregistrée uniquement sur ce navigateur.</span>
          {user && pathname !== '/plans' && <Link className="inline-flex items-center gap-2 font-semibold text-accent" to={pathname}>
            {pathname === '/tasks' ? 'Toutes mes tâches' : 'Tous mes actifs'} <ArrowRight size={15} /></Link>}
        </footer>
      </main>
      {user && <BottomNavigation />}
    </>
  );
}
