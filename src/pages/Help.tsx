import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ChevronDown, CircleHelp, UsersRound } from 'lucide-react';
import { Workspace } from '@/components/app/Workspace';
import { COMMISSION_RATES, WITHDRAWAL_CONFIG } from '@/lib/userLevels';
import BottomNavigation from '@/components/BottomNavigation';

const Help = () => {
  const { registrationCountries } = useSasPayCoverage();
  const { user, profile } = useAuth();
  const [params] = useSearchParams();
  const [openFaq, setOpenFaq] = useState<number | null>(params.get('topic') === 'password' ? 0 : null);

  const faqs = [
    { question: 'J’ai oublié mon mot de passe. Que faire ?', answer: 'Si votre compte est encore ouvert sur un autre appareil et que vous connaissez votre mot de passe actuel, modifiez-le dans Profil puis Sécurité. Sinon, demandez au service client la procédure de récupération. Ne publiez jamais votre numéro, votre mot de passe ou un code SMS dans un groupe.' },
    { question: 'Pourquoi mon numéro est-il refusé ?', answer: 'Pour vous connecter, utilisez le numéro enregistré, avec ou sans indicatif. Pour une inscription, vérifiez le pays et le format affiché. Si les réseaux sont indisponibles, les inscriptions sont suspendues jusqu’à leur rétablissement.' },
    { question: 'Comment faire un dépôt ?', answer: 'Dans Dépôt, saisissez au moins 2 000 FCFA et votre numéro Mobile Money. Choisissez le réseau et confirmez sur la page de paiement SasPay.' },
    { question: 'Comment fonctionnent les équipements ?', answer: 'Consultez le prix, la durée et le revenu quotidien indiqués sur chaque plan avant de confirmer votre achat.' },
    { question: 'Comment fonctionne le parrainage ?', answer: `Partagez votre lien depuis la page Équipe. Les taux de commission sur les dépôts éligibles sont de ${COMMISSION_RATES.level1} %, ${COMMISSION_RATES.level2} % et ${COMMISSION_RATES.level3} % selon le niveau.` },
    { question: 'Quelles sont les conditions de retrait ?', answer: `Retrait minimum ${WITHDRAWAL_CONFIG.minAmount.toLocaleString('fr-FR')} FCFA. Les frais SasPay déduits du montant reçu s’ajoutent aux frais ORACLYS de ${WITHDRAWAL_CONFIG.feePercent} %.` },
    { question: 'Quels pays sont éligibles ?', answer: registrationCountries.length ? registrationCountries.map(c => `${c.flag} ${c.name}`).join(' · ') + '. Les réseaux disponibles dépendent du montant et de l’opération.' : 'La liste des pays est momentanément indisponible.' },
  ];

  const contacts = [
    { href: 'https://t.me/+pcnv8rUjki82YTJk', icon: UsersRound, label: 'Canal officiel', meta: 'Telegram' },
  ];
  return (
    <>
      <Workspace kicker="Assistance" title="Service client" intro="Retrouvez les réponses aux questions sur votre compte et vos opérations."
        right={<Link className="text-sm font-semibold text-accent" to={user ? '/dashboard' : '/auth?mode=login'}>{user ? 'Mon compte' : 'Connexion'}</Link>}>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <section>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><CircleHelp className="h-5 w-5 text-muted-foreground" />Questions fréquentes</h2>
            <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card px-4">
              {faqs.map((faq, index) => (
                <li key={index}>
                  <button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index} className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium hover:text-primary">
                    {faq.question}
                    <ChevronDown className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${openFaq === index ? 'rotate-180' : ''}`} />
                  </button>
                  {openFaq === index && <p className="pb-4 text-sm text-muted-foreground">{faq.answer}</p>}
                </li>
              ))}
            </ul>
          </section>
          <aside>
            <h2 className="font-display text-lg font-semibold">Nous contacter</h2>
            <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {contacts.map(({ href, icon: Icon, label, meta }) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-4 text-[15px] hover:bg-secondary/60">
                    <Icon className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
                    <span className="flex-1 font-medium">{label}</span>
                    <span className="text-xs text-muted-foreground">{meta}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">Ne communiquez jamais votre mot de passe ni un code reçu par SMS.</p>
            {profile && <Link className="mt-4 inline-block text-sm font-semibold text-accent" to="/profile/password">Modifier mon mot de passe</Link>}
          </aside>
        </div>
      </Workspace>
      {profile && <BottomNavigation />}
    </>
  );
};

export default Help;
