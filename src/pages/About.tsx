import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { useState } from 'react';
import { Users, Landmark, Wallet, Percent, Send, ShieldCheck } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { COMMISSION_RATES, WITHDRAWAL_CONFIG, DEPOSIT_MIN, WITHDRAWAL_TERMS, WITHDRAWAL_BUDGET_NOTICE } from '@/lib/userLevels';
import { formatCurrency } from '@/lib/plans';
import { photos } from '@/lib/photos';
import { cn } from '@/lib/utils';

const rules = [
  {
    title: 'Commissions de parrainage',
    text: `Les taux de parrainage sur les dépôts éligibles sont de ${COMMISSION_RATES.level1} %, ${COMMISSION_RATES.level2} % et ${COMMISSION_RATES.level3} % sur 3 niveaux.`,
    icon: Users,
  },
  {
    title: 'Retraits Mobile Money',
    text: WITHDRAWAL_TERMS,
    icon: Wallet,
  },
  {
    title: 'Délais et limites de retrait',
    text: WITHDRAWAL_BUDGET_NOTICE,
    icon: ShieldCheck,
  },
];

const facts = [
  { icon: Users, label: "Commission d'équipe", value: `${COMMISSION_RATES.level1}% · ${COMMISSION_RATES.level2}% · ${COMMISSION_RATES.level3}%` },
  { icon: Landmark, label: 'Dépôt minimum', value: formatCurrency(DEPOSIT_MIN) },
  { icon: Wallet, label: 'Retrait minimum', value: formatCurrency(WITHDRAWAL_CONFIG.minAmount) },
  { icon: Percent, label: 'Frais de traitement', value: `${WITHDRAWAL_CONFIG.feePercent} %` },
];

const About = () => {
  const { paymentCountries } = useSasPayCoverage();
  const [tab, setTab] = useState<'earn' | 'about'>('earn');
  return (
    <>
      <Workspace kicker="À propos" title="Fonctionnement d’ORACLYS" intro="Consultez les frais, les conditions de retrait et les règles de parrainage.">
        <div role="tablist" className="mb-8 flex border-b border-border">
          {([['earn', 'Frais et conditions'], ['about', 'À propos de nous']] as const).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={cn('-mb-px border-b-2 px-4 pb-3 text-sm font-semibold', tab === key ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>{label}</button>
          ))}
        </div>
        {tab === 'earn' ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
            <div>
              <ol className="divide-y divide-border border-y border-border">
                {rules.map((r, i) => { const Icon = r.icon; return (
                  <li key={r.title} className="grid grid-cols-[32px_1fr] gap-4 py-5">
                    <span className="num text-sm font-semibold text-muted-foreground">0{i + 1}</span>
                    <div><p className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" strokeWidth={1.75} />{r.title}</p><p className="mt-1 text-sm text-muted-foreground">{r.text}</p></div>
                  </li>
                ); })}
              </ol>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href="https://t.me/+pcnv8rUjki82YTJk" target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"><Send className="h-4 w-4" /> Rejoindre le canal officiel</a>
              </div>
            </div>
            <aside>
              <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Règles de la plateforme</h2>
              <dl className="mt-3 divide-y divide-border border-y border-border">
                {facts.map((f) => (
                  <div key={f.label} className="flex items-baseline justify-between gap-4 py-3 text-sm"><dt className="text-muted-foreground">{f.label}</dt><dd className="num font-semibold">{f.value}</dd></div>
                ))}
              </dl>
            </aside>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            <figure>
              <img src={photos.skyline.src} alt={photos.skyline.alt} className="aspect-[4/3] w-full rounded-sm object-cover" loading="lazy" />
              <figcaption className="mt-2 text-xs text-muted-foreground">Photo : {photos.skyline.credit} / Unsplash</figcaption>
            </figure>
            <div>
              <div className="space-y-4 leading-relaxed text-muted-foreground">
                <p>ORACLYS propose un suivi des marchés et un simulateur gratuit. Les points des exercices et du quiz de Noël ne sont pas convertibles en FCFA.</p>
                <p>Les équipements du compte sont distincts des simulations. Les montants inscrits au compte ne prouvent pas l’exécution d’ordres sur une plateforme d’échange.</p>
                <p>{paymentCountries.length ? `Pays avec dépôt et retrait disponibles · ${paymentCountries.map(c => c.name).join(', ')}.` : 'Aucun pays avec dépôt et retrait confirmés actuellement.'}</p>
                <p>{WITHDRAWAL_BUDGET_NOTICE}</p>
              </div>
              <div className="mt-8 grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-border bg-border">
                {[{ k: paymentCountries.length || '—', v: 'Pays desservis' }, { k: '24/7', v: 'Accès au compte' }, { k: 'SasPay', v: 'Mobile Money' }].map((x) => (
                  <div key={x.v} className="bg-card p-4"><p className="num font-display text-xl font-bold">{x.k}</p><p className="mt-0.5 text-xs text-muted-foreground">{x.v}</p></div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default About;
