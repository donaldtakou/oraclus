import { useState } from "react";
import { LayoutDashboard, Users, ArrowDownCircle, ArrowUpCircle, Users2, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

type AdminSection = 'dashboard' | 'users' | 'deposits' | 'withdrawals' | 'referrals';

interface AdminSidebarProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  stats: {
    pendingDeposits: number;
    pendingWithdrawals: number;
  };
}

const menuItems = [
  { id: 'dashboard' as AdminSection, label: 'Vue d\'ensemble', icon: LayoutDashboard },
  { id: 'users' as AdminSection, label: 'Utilisateurs', icon: Users },
  { id: 'deposits' as AdminSection, label: 'Dépôts', icon: ArrowDownCircle },
  { id: 'withdrawals' as AdminSection, label: 'Retraits', icon: ArrowUpCircle },
  { id: 'referrals' as AdminSection, label: 'Parrainages', icon: Users2 },
];

function SidebarContent({ 
  activeSection, 
  onSectionChange, 
  stats,
  onItemClick 
}: AdminSidebarProps & { onItemClick?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-8 px-1">
        <p className="font-display text-lg font-extrabold tracking-tight">ORACLYS</p>
        <p className="text-xs text-muted-foreground">Console d'administration</p>
      </div>
      <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Gestion</p>
      <nav className="flex-1 space-y-0.5">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const badgeCount = item.id === 'deposits' ? stats.pendingDeposits : item.id === 'withdrawals' ? stats.pendingWithdrawals : 0;
          const active = activeSection === item.id;
          return (
            <button key={item.id} onClick={() => { onSectionChange(item.id); onItemClick?.(); }} aria-current={active ? 'page' : undefined}
              className={cn('flex w-full items-center gap-3 rounded-sm border-l-2 px-3 py-2.5 text-left text-sm',
                active ? 'border-primary bg-secondary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:bg-secondary/50 hover:text-foreground')}>
              <Icon className="h-[18px] w-[18px] flex-shrink-0" strokeWidth={1.75} />
              <span className="flex-1">{item.label}</span>
              {badgeCount > 0 && <span className="num rounded-sm bg-primary px-1.5 py-0.5 text-[11px] font-bold text-primary-foreground">{badgeCount}</span>}
            </button>
          );
        })}
      </nav>
      <p className="px-3 pt-6 text-[11px] text-muted-foreground">Accès réservé aux administrateurs.</p>
    </div>
  );
}

export function AdminSidebar({ activeSection, onSectionChange, stats }: AdminSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile Menu Button - Fixed at top */}
      <div className="fixed left-0 right-0 top-0 z-50 flex items-center gap-3 border-b border-border bg-background p-2.5 lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="flex-shrink-0">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[280px] p-4">
            <SidebarContent
              activeSection={activeSection}
              onSectionChange={onSectionChange}
              stats={stats}
              onItemClick={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>
        <h1 className="truncate font-display text-base font-semibold">
          {menuItems.find(m => m.id === activeSection)?.label || 'Admin'}
        </h1>
      </div>

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 flex-shrink-0 border-r border-border bg-background px-3 py-6 lg:block">
        <SidebarContent
          activeSection={activeSection}
          onSectionChange={onSectionChange}
          stats={stats}
        />
      </aside>
    </>
  );
}

export type { AdminSection };
