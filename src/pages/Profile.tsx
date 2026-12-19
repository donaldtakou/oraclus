import { useState } from 'react';
import { Bell, BookOpen, Building2, ChevronRight, Eye, EyeOff, Gift, History, ListChecks, LogOut, MessageCircle, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { useAuth } from '@/hooks/useAuth';
import Logo from '@/components/Logo';
import { formatCurrency } from '@/lib/plans';

const groups = [
  { title: 'Mon compte', items: [
    { icon: UserRound, label: 'Informations personnelles', path: '/profile/edit' },
    { icon: ShieldCheck, label: 'Sécurité et mot de passe', path: '/profile/security' },
    { icon: Bell, label: 'Notifications', path: '/profile/notifications' },
  ] },
  { title: 'Historique', items: [
    { icon: History, label: 'Relevé de compte', path: '/transactions' },
    { icon: Wallet, label: 'Dépôts', path: '/transactions?type=deposit' },
    { icon: Wallet, label: 'Retraits', path: '/transactions?type=withdrawal' },
  ] },
  { title: 'Activités', items: [
    { icon: ListChecks, label: 'Tâches quotidiennes', path: '/tasks' },
    { icon: Gift, label: 'Mes codes cadeaux', path: '/coupons' },
    { icon: BookOpen, label: 'Robots de trading · Simulation', path: '/plans' },
    { icon: BookOpen, label: 'Catalogue des équipements', path: '/equipements' },
  ] },
  { title: 'Informations', items: [
    { icon: Building2, label: 'À propos et règles de la plateforme', path: '/about' },
    { icon: BookOpen, label: 'Confidentialité', path: '/privacy' },
    { icon: MessageCircle, label: 'Service client', path: '/help' },
  ] },
];

export default function Profile() {
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  const handleLogout = async () => {
    setLeaving(true);
    if (await signOut()) navigate('/auth?mode=login', { replace: true });
    else setLeaving(false);
  };

  if (!profile) return null;
  const name = profile.full_name?.trim();
  return (
    <main className="min-h-screen bg-background pb-28">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <Logo size="sm" />
          <button onClick={handleLogout} disabled={leaving} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-accent">
            <LogOut size={16} />{leaving ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 lg:px-8">
        <section className="mt-5 rounded-md border-t-2 border-primary bg-foreground p-5 text-background sm:p-7">
          <Link to="/profile/edit" className="flex items-center gap-3">
            {profile.avatar_url && <img alt="" src={profile.avatar_url} className="h-12 w-12 rounded-md object-cover" />}
            <div className="min-w-0">
              <h1 className="truncate text-lg">{name && !/^[+\d\s.-]+$/.test(name) ? name : 'Mon profil'}</h1>
              <p className="num text-sm text-background/75">{profile.phone_number.replace(/.(?=.{3})/g, '•')}</p>
            </div>
            <ChevronRight className="ml-auto h-5 w-5 shrink-0" />
          </Link>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest text-background/75">Solde</span>
            <button className="grid h-11 w-11 place-items-center" onClick={() => setVisible(!visible)} aria-label={visible ? 'Masquer le solde' : 'Afficher le solde'}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p className="num break-words font-display text-2xl font-bold sm:text-4xl">{visible ? formatCurrency(profile.balance) : '•••• FCFA'}</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Link to="/deposit" className="btn-primary min-h-12">Recharger</Link>
            <Link to="/withdraw" className="grid min-h-12 place-items-center rounded-md border border-background/40 text-sm font-semibold hover:bg-background/10">Retirer</Link>
          </div>
        </section>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          {groups.map(group => <section key={group.title}>
            <h2 className="eyebrow">{group.title}</h2>
            <ul className="mt-2 divide-y divide-border rounded-md border border-border bg-card">
              {group.items.map(({ icon: Icon, label, path }) => <li key={path}>
                <Link to={path} className="flex items-center gap-3 px-4 py-4 text-sm font-medium hover:bg-secondary">
                  <Icon size={18} className="shrink-0 text-muted-foreground" />
                  <span className="flex-1">{label}</span><ChevronRight size={16} className="text-muted-foreground" />
                </Link>
              </li>)}
            </ul>
          </section>)}
        </div>
      </div>
      <BottomNavigation />
    </main>
  );
}
