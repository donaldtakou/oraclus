import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

import { AdminSidebar, AdminSection } from '@/components/admin/AdminSidebar';
import { DashboardOverview } from '@/components/admin/DashboardOverview';
import { UsersTable } from '@/components/admin/UsersTable';
import { DepositsTable } from '@/components/admin/DepositsTable';
import { WithdrawalsTable } from '@/components/admin/WithdrawalsTable';
import { CommissionsTable } from '@/components/admin/CommissionsTable';
import { GiftCodeCard } from '@/components/admin/GiftCodeCard';

const Admin = () => {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [pendingStats, setPendingStats] = useState({ pendingDeposits: 0, pendingWithdrawals: 0 });

  useEffect(() => {
    fetchPendingCounts();
  }, []);

  const fetchPendingCounts = async () => {
    try {
      const [depositsResult, withdrawalsResult] = await Promise.all([
        supabase.from('deposits').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('withdrawals').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      ]);

      setPendingStats({
        pendingDeposits: depositsResult.count || 0,
        pendingWithdrawals: withdrawalsResult.count || 0,
      });
    } catch (error) {
      console.error('Error fetching pending counts:', error);
    }
  };

  const getSectionTitle = () => {
    switch (activeSection) {
      case 'dashboard': return "Vue d'ensemble";
      case 'users': return 'Utilisateurs';
      case 'deposits': return 'Dépôts';
      case 'withdrawals': return 'Retraits';
      case 'referrals': return 'Parrainages';
      default: return 'Admin Panel';
    }
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return <><GiftCodeCard /><DashboardOverview /></>;
      case 'users':
        return <UsersTable />;
      case 'deposits':
        return <DepositsTable onChange={fetchPendingCounts} />;
      case 'withdrawals':
        return <WithdrawalsTable onChange={fetchPendingCounts} />;
      case 'referrals':
        return <CommissionsTable />;
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <AdminSidebar
        activeSection={activeSection}
        onSectionChange={(section) => {
          setActiveSection(section);
          fetchPendingCounts();
        }}
        stats={pendingStats}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden pt-14 lg:pt-0">
        <header className="hidden border-b border-border px-6 py-5 lg:flex lg:items-end lg:gap-4">
          <div>
            <button onClick={() => navigate('/dashboard')} className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" /> Retour à l'espace membre
            </button>
            <h1 className="font-display text-2xl font-bold">{getSectionTitle()}</h1>
          </div>
        </header>
        <div className="grid grid-cols-2 border-b border-border">
          {[
            { k: 'Dépôts en attente', v: pendingStats.pendingDeposits, s: 'deposits' as AdminSection },
            { k: 'Retraits en attente', v: pendingStats.pendingWithdrawals, s: 'withdrawals' as AdminSection },
          ].map((q, i) => (
            <button key={q.k} onClick={() => { setActiveSection(q.s); fetchPendingCounts(); }}
              className={`flex items-baseline justify-between gap-3 px-4 py-3 text-left hover:bg-secondary/50 lg:px-6 ${i === 0 ? 'border-r border-border' : ''}`}>
              <span className="text-xs text-muted-foreground">{q.k}</span>
              <span className={`num font-display text-lg font-semibold ${q.v > 0 ? 'text-primary' : ''}`}>{q.v}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <main className="flex-1 overflow-auto p-3 sm:p-4 lg:p-6">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default Admin;
