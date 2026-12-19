import { Link } from 'react-router-dom';
import { ChevronRight, KeyRound, Phone, UserRound } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { useAuth } from '@/hooks/useAuth';

export default function Security() {
  const { profile } = useAuth();
  const rows = [
    { icon: KeyRound, label: 'Modifier le mot de passe', hint: 'Confirmez votre mot de passe actuel.', path: '/profile/password' },
    { icon: UserRound, label: 'Informations personnelles', hint: 'Vérifiez votre nom et votre pays.', path: '/profile/edit' },
    { icon: Phone, label: 'Numéro de connexion', hint: (profile?.phone_number.replace(/.(?=.{3})/g, '•') ?? '') + ' · Contacter le service client', path: '/help' },
  ];
  return (
    <>
      <Workspace kicker="Paramètres" title="Sécurité du compte" intro="Ne communiquez jamais votre mot de passe ou vos codes SMS, même à une personne se présentant comme membre du service client.">
        <ul className="max-w-2xl divide-y divide-border border-b border-border">
          {rows.map(({ icon: Icon, label, hint, path }) => (
            <li key={path}>
              <Link to={path} className="flex items-center gap-4 py-5 hover:text-accent">
                <Icon size={20} /><div className="flex-1"><p className="font-semibold">{label}</p><p className="mt-1 text-sm text-muted-foreground">{hint}</p></div>
                <ChevronRight size={18} />
              </Link>
            </li>
          ))}
        </ul>
      </Workspace>
      <BottomNavigation />
    </>
  );
}
