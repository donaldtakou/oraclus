import { Bot, ChartNoAxesCombined, CircleHelp, House, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';

export default function PublicHeader() {
  const { user } = useAuth();
  const { search } = useLocation();
  const [open, setOpen] = useState(false);
  const params = new URLSearchParams(search);
  const invite = params.get('ref') || params.get('invite') || params.get('code');
  const ref = invite ? '&ref=' + encodeURIComponent(invite) : '';
  const account = user ? '/dashboard' : '/auth?mode=register' + ref;
  const links = [
    { to: user ? '/dashboard' : '/', label: 'Accueil', icon: House },
    { to: '/market' + (ref ? '?' + ref.slice(1) : ''), label: 'Marché', icon: ChartNoAxesCombined },
    { to: '/plans' + (ref ? '?' + ref.slice(1) : ''), label: 'Robots', icon: Bot },
    { to: '/help', label: 'Aide', icon: CircleHelp },
  ];
  return (
    <header className="relative z-40 border-b border-border bg-card" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-5 sm:px-6 lg:px-8">
        <Link to="/" aria-label="Accueil ORACLYS" className="mr-auto lg:mr-6"><Logo size="sm" /></Link>
        <nav aria-label="Navigation principale" id="public-links"
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col border-y border-border bg-card px-5 py-2 text-sm font-medium lg:static lg:mr-auto lg:flex lg:h-full lg:flex-row lg:gap-7 lg:border-0 lg:p-0`}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) =>
              `flex min-h-11 items-center gap-2 lg:border-b-2 ${isActive ? 'border-primary font-semibold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              <Icon size={17} />{label}
            </NavLink>
          ))}
          {!user && <Link to={'/auth?mode=login' + ref} className="flex min-h-11 items-center sm:hidden">Se connecter</Link>}
        </nav>
        {!user && <Link to={'/auth?mode=login' + ref} className="hidden text-sm font-medium hover:text-primary sm:block">Se connecter</Link>}
        <Link to={account} className="btn-primary min-h-10 whitespace-nowrap !px-3 !py-2 !text-xs sm:!px-5 sm:!text-sm">
          {user ? 'Mon compte' : <><span className="sm:hidden">S’inscrire</span><span className="hidden sm:inline">Créer un compte</span></>}
        </Link>
        <button type="button" className="grid h-11 w-10 place-items-center lg:hidden" aria-controls="public-links" aria-expanded={open}
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setOpen(!open)}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
    </header>
  );
}
