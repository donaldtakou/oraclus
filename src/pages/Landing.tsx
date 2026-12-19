import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, Gift, Snowflake } from 'lucide-react';
import Logo from '@/components/Logo';
import { photos } from '@/lib/photos';
import { isChristmasDay, isHolidaySeason } from '@/lib/seasonal';

const figures = (count: number) => [
  { value: '2 000 F', label: 'Dépôt minimum' },
  { value: '3 niveaux', label: 'Programme de parrainage' },
  { value: count ? `${count} pays` : 'FCFA', label: 'Zone Mobile Money' },
  { value: '24/7', label: 'Suivi de compte' },
];

const steps = [
  { n: '01', t: 'Déposez par Mobile Money', d: 'Choisissez un réseau disponible pour votre pays sur SasPay. Le montant est crédité dès la confirmation de l’opérateur.' },
  { n: '02', t: 'Activez un Plan ORACLYS', d: 'Chaque plan indique son prix, son revenu quotidien et sa durée avant activation.' },
  { n: '03', t: 'Suivez et retirez', d: 'Les revenus sont crédités chaque jour et retirables selon le calendrier de retrait.' },
];

const Landing = () => {
  const navigate = useNavigate();
  const { registrationCountries, isLoading } = useSasPayCoverage();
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
      <header className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
          <Logo size="sm" />
          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#plateforme" className="hover:text-foreground">Plateforme</a>
            <a href="#fonctionnement" className="hover:text-foreground">Fonctionnement</a>
            <button onClick={() => navigate('/market')} className="inline-flex items-center gap-1.5 hover:text-foreground"><ChartNoAxesCombined className="h-4 w-4" /> Marché</button>
            <a href="#mobile" className="hover:text-foreground">Mobile Money</a>
          </nav>
          <div className="flex items-center gap-4">
            {!user && registrationCountries.length > 0 && <button onClick={() => go('login')} className="hidden text-sm font-medium text-muted-foreground hover:text-foreground sm:block">Se connecter</button>}
            <button onClick={() => go(registrationCountries.length ? 'register' : 'login')} className="btn-primary !px-4 !py-2">{user ? 'Mon compte' : registrationCountries.length ? 'Ouvrir un compte' : 'Connexion'}</button>
          </div>
        </div>
      </header>

      {/* Editorial opening: text column + photograph, no overlay gradients */}
      <section className="border-b border-border">
        <div className="mx-auto grid grid-cols-1 max-w-7xl lg:grid-cols-12">
          <div className="flex flex-col justify-center px-5 py-16 lg:col-span-6 lg:px-8 lg:py-28">
            <p className="eyebrow text-[hsl(var(--festive-pine))]">{holidaySeason ? (christmasDay ? 'Joyeux Noël · Gestion de capital' : 'Édition de fin d’année · Gestion de capital') : 'Gestion de capital'}</p>
            <h1 className="mt-5 font-display text-[40px] font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Votre capital, piloté avec précision.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              Activez un Plan ORACLYS, suivez vos revenus jour après jour et gérez dépôts et retraits depuis votre téléphone.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-6">
              <button onClick={() => go('login')} className="btn-primary">{user ? 'Mon tableau de bord' : 'Se connecter'} <ArrowRight className="h-4 w-4" /></button>
              {!user && <button onClick={() => go('register')} className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">Créer un compte <ArrowUpRight className="h-4 w-4" /></button>}
            </div>
            {!user && !isLoading && !registrationCountries.length && <p className="mt-4 text-sm text-muted-foreground">Les inscriptions sont temporairement suspendues.</p>}
            <button onClick={() => navigate('/market')} className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
              <ChartNoAxesCombined className="h-4 w-4" /> Explorer le marché indicatif <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <figure className="relative h-[60vh] min-h-[380px] lg:col-span-6 lg:h-auto">
            <img src={photos.skyline.src} alt={photos.skyline.alt} className="absolute inset-0 h-full w-full object-cover" />
          </figure>
        </div>
      </section>

      {holidaySeason && (
        <section className="border-b border-border bg-secondary/50">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <p className="flex items-center gap-2 text-sm font-medium"><Gift className="h-4 w-4 text-primary" /><Snowflake className="h-4 w-4 text-[hsl(var(--festive-pine))]" /> Les codes cadeaux de la saison sont à échanger dans votre espace. Les règles du programme restent affichées avant tout échange.</p>
            <button onClick={() => navigate('/redeem')} className="shrink-0 text-sm font-semibold text-primary hover:underline">Découvrir les cadeaux <ArrowRight className="inline h-4 w-4" /></button>
          </div>
        </section>
      )}

      <section id="plateforme" className="border-b border-border">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
          {figures(registrationCountries.length).map(({ value, label }, i) => (
            <div key={label} className={`px-5 py-8 lg:px-8 ${i % 2 ? 'border-l border-border' : ''} ${i > 1 ? 'border-t border-border lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="num mt-2 font-display text-3xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="fonctionnement" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow">Fonctionnement</p>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">Trois étapes, un seul portefeuille.</h2>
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
          <img src={photos.excavator.src} alt={photos.excavator.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </figure>
        <div className="px-5 py-16 lg:px-16 lg:py-24">
          <p className="eyebrow">Plans ORACLYS</p>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight">Des plans adossés à des équipements concrets.</h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">Chaque plan affiche clairement son prix d’entrée, son revenu journalier et sa durée. Aucune surprise après activation.</p>
          <button onClick={() => navigate('/plans')} className="btn-ghost mt-8">Voir les plans <ArrowRight className="h-4 w-4" /></button>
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
