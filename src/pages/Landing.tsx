import { DAYS_REQUIRED } from '@/lib/robot-cycle';
import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, Gift, Snowflake } from 'lucide-react';
import PublicHeader from '@/components/PublicHeader';
import ChristmasDecor from '@/components/ChristmasDecor';
import Logo from '@/components/Logo';
import { photos } from '@/lib/photos';
import { isChristmasDay, isHolidaySeason } from '@/lib/seasonal';

const figures = (count: number) => [
  { value: '8 paires', label: 'Marché au comptant' },
  { value: `${DAYS_REQUIRED} jours validés`, label: 'Objectif par robot' },
  { value: 'Minuit UTC', label: 'Fin de la séance' },
  { value: count ? `${count} pays` : 'Non confirmé', label: 'Dépôt et retrait Mobile Money' },
];

const steps = [
  { n: '01', t: 'Achetez un robot de test', d: 'Le prix de 3 000 à 2 000 000 FCFA fictifs est débité du portefeuille de test crédité par l’administration.' },
  { n: '02', t: 'Lancez la tâche du jour', d: 'Les robots analysent la séance de la veille. Lancez-les avant minuit UTC. Une journée manquée laisse le compteur inchangé.' },
  { n: '03', t: 'Consultez vos actifs', d: 'Retrouvez vos points, les jours manqués et votre solde de test. Les gains sont fictifs, sans ordre réel et non retirables.' },
];

const Landing = () => {
  const navigate = useNavigate();
  const { paymentCountries } = useSasPayCoverage();
  const { user } = useAuth();
  const go = (mode: 'register' | 'login') => {
    if (user) { navigate('/dashboard'); return; }
    const params = new URLSearchParams(window.location.search);
    params.set('mode', mode);
    navigate('/auth?' + params.toString());
  };
  const christmasDay = isChristmasDay();
  const holidaySeason = isHolidaySeason();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ChristmasDecor />
      <PublicHeader />

      {/* Editorial opening: text column + photograph, no overlay gradients */}
      <section className="border-b border-border">
        <div className="mx-auto grid grid-cols-1 max-w-7xl lg:grid-cols-12">
          <div className="flex flex-col justify-center px-5 py-10 lg:col-span-6 lg:px-8 lg:py-24">
            <p className="eyebrow text-[hsl(var(--festive-pine))]">{holidaySeason ? (christmasDay ? 'Joyeux Noël · Simulateur de trading' : 'Édition de fin d’année · Simulateur de trading') : 'Simulateur de trading'}</p>
            <h1 className="mt-4 font-display text-[36px] font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Testez huit robots de trading avec un portefeuille fictif.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              Les achats et récompenses utilisent un solde fictif crédité par l’administration. Aucun dépôt réel, ordre réel ou retrait n’est effectué.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button onClick={() => go('register')} className="btn-primary">{user ? 'Mon tableau de bord' : 'Créer un compte'} <ArrowRight size={17} /></button>
              {!user && <button onClick={() => go('login')} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline">Se connecter <ArrowUpRight size={16} /></button>}
            </div>
            <Link to={'/plans' + window.location.search} className="mt-6 inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-accent hover:underline">Acheter un robot de test <ArrowRight size={16} /></Link>
            <Link to={'/market' + window.location.search} className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-accent hover:underline">
              <ChartNoAxesCombined size={18} /> Voir les cours crypto en direct <ArrowRight size={16} />
            </Link>
          </div>
          <figure className="relative h-[36vh] min-h-[240px] lg:col-span-6 lg:h-auto">
            <img src={photos.mobile.src} alt={photos.mobile.alt} className="absolute inset-0 h-full w-full object-cover" />
          </figure>
        </div>
      </section>

      {holidaySeason && (
        <section className="border-b border-border bg-secondary/50">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <p className="flex items-center gap-2 text-sm font-medium"><Gift className="h-4 w-4 text-primary" /><Snowflake className="h-4 w-4 text-[hsl(var(--festive-pine))]" /> Un code cadeau pour les fêtes ? Échangez-le depuis votre compte.</p>
            <button onClick={() => navigate('/redeem')} className="shrink-0 text-sm font-semibold text-primary hover:underline">Découvrir les cadeaux <ArrowRight className="inline h-4 w-4" /></button>
          </div>
        </section>
      )}

      <section id="plateforme" className="border-b border-border">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
          {figures(paymentCountries.length).map(({ value, label }, i) => (
            <div key={label} className={`px-5 py-8 lg:px-8 ${i % 2 ? 'border-l border-border' : ''} ${i > 1 ? 'border-t border-border lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="num mt-2 font-display text-xl font-semibold sm:text-2xl lg:text-3xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="fonctionnement" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow">Fonctionnement</p>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">Validez {DAYS_REQUIRED} séances à votre rythme.</h2>
          </div>
          <ol className="divide-y divide-border border-y border-border lg:col-span-8">
            {steps.map(({ n, t, d }) => (
              <li key={n} className="grid grid-cols-[56px_1fr] gap-4 py-7 sm:grid-cols-[80px_1fr_1.3fr] sm:gap-8">
                <span className="num font-display text-sm font-semibold text-primary">{n}</span>
                <h3 className="font-display text-lg font-semibold">{t}</h3>
                <p className="col-start-2 text-sm leading-relaxed text-muted-foreground sm:col-start-3">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="grid grid-cols-1 border-y border-border md:grid-cols-2">
        <figure className="relative min-h-[320px]">
          <img src={photos.skyline.src} alt={photos.skyline.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </figure>
        <div className="px-5 py-16 lg:px-16 lg:py-24">
          <p className="eyebrow">Plans ORACLYS</p>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight">Une progression propre à chaque robot.</h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">L’objectif en points est réparti sur {DAYS_REQUIRED} séances validées. Le robot s’arrête à 100 %. Les points ne sont pas retirables. Les bonus de Noël restent séparés.</p>
          <button onClick={() => navigate('/plans')} className="btn-ghost mt-8">Voir les robots <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      <section id="mobile" className="mx-auto grid grid-cols-1 max-w-7xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:px-8 lg:py-28">
        <div className="order-2 lg:order-1">
          <p className="eyebrow">Mobile Money</p>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">Tout se gère depuis votre téléphone.</h2>
          <ul className="mt-8 space-y-4 text-sm">
            {['Dépôts et retraits par Mobile Money, en FCFA', 'Application installable sur l’écran d’accueil', 'Historique détaillé de chaque opération'].map((x) => (
              <li key={x} className="flex gap-3 border-b border-border pb-4"><span className="mt-2 h-px w-4 shrink-0 bg-primary" />{x}</li>
            ))}
          </ul>
        </div>
        <figure className="order-1 lg:order-2">
          <img src={photos.mobile.src} alt={photos.mobile.alt} loading="lazy" className="aspect-[4/5] w-full rounded-md object-cover sm:aspect-[4/3]" />
        </figure>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-14 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Accédez à votre espace ORACLYS.</h2>
          <button onClick={() => go('login')} className="inline-flex items-center gap-2 self-start rounded-sm bg-foreground px-6 py-3 text-sm font-semibold text-background hover:bg-foreground/90">{user ? 'Mon compte' : 'Se connecter'} <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      <footer className="px-5 py-10 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Logo size="sm" />
          <nav className="flex gap-4 text-sm"><Link to="/help">Aide</Link><Link to="/privacy">Confidentialité</Link></nav>
          <p className="text-xs text-muted-foreground">
            © 2026 ORACLYS · Photos : {Object.values(photos).map((p, i) => (
              <span key={p.source}>{i ? ', ' : ''}<a href={p.source} target="_blank" rel="noreferrer" className="hover:text-foreground">{p.credit}</a></span>
            ))} / Unsplash
          </p>
        </div>
      </footer>
    </main>
  );
};

export default Landing;
