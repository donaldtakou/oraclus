import { Workspace } from '@/components/app/Workspace';
import BottomNavigation from '@/components/BottomNavigation';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

const sections = [
  {
    title: '1. Collecte des informations',
    body: "Nous collectons uniquement les informations nécessaires au fonctionnement de la plateforme : numéro de téléphone, nom du bénéficiaire, opérateur mobile money et historique des transactions.",
  },
  {
    title: '2. Utilisation des données',
    body: "Vos données servent à vérifier votre identité, traiter vos dépôts et retraits, calculer vos revenus et prévenir la fraude ainsi que la création de comptes multiples.",
  },
  {
    title: '3. Partage des données',
    body: "Aucune donnée personnelle n'est vendue. Elles ne sont transmises qu'à nos partenaires de paiement mobile money afin d'exécuter vos transactions.",
  },
  {
    title: '4. Sécurité',
    body: "Ne partagez jamais votre mot de passe ni vos codes SMS. Sur un appareil partagé, déconnectez-vous après chaque utilisation.",
  },
  {
    title: '5. Conservation et suppression',
    body: "Les données sont conservées le temps de la relation contractuelle. Vous pouvez demander la suppression de votre compte auprès du service client.",
  },
  {
    title: '6. Contact',
    body: "Pour toute question relative à la confidentialité, contactez le service client depuis la page Aide.",
  },
];

const Privacy = () => {
  const { profile } = useAuth();
  return (
  <>
    <Workspace kicker="Informations légales" title="Politique de confidentialité" right={<Link to="/help" className="text-sm font-semibold text-accent">Service client</Link>}>
      <div className="max-w-2xl divide-y divide-border">
        {sections.map((s) => (
          <section key={s.title} className="py-5 first:pt-0">
            <h2 className="font-display text-base font-semibold">{s.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>
    </Workspace>
    {profile && <BottomNavigation />}
  </>
  );
};

export default Privacy;
