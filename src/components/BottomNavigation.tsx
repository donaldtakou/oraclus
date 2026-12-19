import { NavLink, useLocation } from 'react-router-dom';
import { House, Users, Boxes, Headset, UserRound, ChartNoAxesCombined } from 'lucide-react';

const navItems = [
  { path: '/dashboard', icon: House, label: 'Accueil', also: ['/equipements'] },
  { path: '/market', icon: ChartNoAxesCombined, label: 'Marché', also: [] },
  { path: '/team', icon: Users, label: 'Équipe', also: [] },
  { path: '/investments', icon: Boxes, label: 'Actifs', also: ['/plans'] },
  { path: '/help', icon: Headset, label: 'Service', also: [] },
  { path: '/profile', icon: UserRound, label: 'Moi', also: [] },
];

/** Flat tab bar with permanent labels, like native mobile apps. */
const BottomNavigation = () => {
  const { pathname } = useLocation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card safe-area-bottom">
      <div className="mx-auto grid max-w-2xl grid-cols-6">
        {navItems.map(({ path, icon: Icon, label, also }) => {
          const active = pathname === path || also.includes(pathname);
          return (
            <NavLink key={path} to={path} className={`flex min-w-0 flex-col items-center gap-1 py-2.5 text-[10px] sm:text-[11px] ${active ? 'font-bold text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
              <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={active ? 2.3 : 1.8} />
              {label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavigation;
