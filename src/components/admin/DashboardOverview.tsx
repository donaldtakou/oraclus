import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Users, ArrowDownCircle, ArrowUpCircle, Clock, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { StatsChart } from "./StatsChart";
import { format, subDays } from "date-fns";
import { fr } from "date-fns/locale";

interface DashboardStats {
  totalUsers: number;
  totalDeposits: number;
  totalWithdrawals: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  pendingWithdrawalsAmount: number;
  pendingDepositsAmount: number;
  platformBalance: number;
}

interface RegistrationData {
  date: string;
  count: number;
}

interface TransactionData {
  date: string;
  deposits: number;
  withdrawals: number;
}

export function DashboardOverview() {
  const coverage = useSasPayCoverage();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
    pendingDeposits: 0,
    pendingWithdrawals: 0,
    pendingWithdrawalsAmount: 0,
    pendingDepositsAmount: 0,
    platformBalance: 0,
  });
  const [registrationData, setRegistrationData] = useState<RegistrationData[]>([]);
  const [transactionData, setTransactionData] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [
        usersResult,
        depositsResult,
        withdrawalsResult,
        pendingDepositsResult,
        pendingWithdrawalsResult,
      ] = await Promise.all([
        supabase.from('profiles').select('id, created_at', { count: 'exact' }),
        supabase.from('deposits').select('amount').eq('status', 'completed').or('method.is.null,method.neq.manual'),
        supabase.from('withdrawals').select('net_amount').eq('status', 'completed'),
        supabase.from('deposits').select('id, amount', { count: 'exact' }).eq('status', 'pending'),
        supabase.from('withdrawals').select('id, amount, net_amount', { count: 'exact' }).eq('status', 'pending'),
      ]);

      const totalDeposits = depositsResult.data?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;
      const totalWithdrawals = withdrawalsResult.data?.reduce((sum, w) => sum + Number(w.net_amount || 0), 0) || 0;
      const pendingDepositsAmount = pendingDepositsResult.data?.reduce((sum, d) => sum + Number(d.amount || 0), 0) || 0;
      const pendingWithdrawalsAmount = pendingWithdrawalsResult.data?.reduce((sum, w) => sum + Number(w.amount || 0), 0) || 0;

      setStats({
        totalUsers: usersResult.count || 0,
        totalDeposits,
        totalWithdrawals,
        pendingDeposits: pendingDepositsResult.count || 0,
        pendingWithdrawals: pendingWithdrawalsResult.count || 0,
        pendingDepositsAmount,
        pendingWithdrawalsAmount,
        platformBalance: totalDeposits - totalWithdrawals,
      });

      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = subDays(new Date(), 6 - i);
        return format(date, 'yyyy-MM-dd');
      });

      const registrations: RegistrationData[] = last7Days.map(date => {
        const count = usersResult.data?.filter(u => 
          u.created_at && u.created_at.startsWith(date)
        ).length || 0;
        return { date: format(new Date(date), 'dd MMM', { locale: fr }), count };
      });
      setRegistrationData(registrations);

      const sevenDaysAgo = subDays(new Date(), 7).toISOString();
      const [recentDeposits, recentWithdrawals] = await Promise.all([
        supabase.from('deposits').select('amount, created_at').eq('status', 'completed').or('method.is.null,method.neq.manual').gte('created_at', sevenDaysAgo),
        supabase.from('withdrawals').select('net_amount, created_at').eq('status', 'completed').gte('created_at', sevenDaysAgo),
      ]);

      const transactions: TransactionData[] = last7Days.map(date => {
        const dayDeposits = recentDeposits.data?.filter(d => d.created_at?.startsWith(date))
          .reduce((sum, d) => sum + Number(d.amount), 0) || 0;
        const dayWithdrawals = recentWithdrawals.data?.filter(w => w.created_at?.startsWith(date))
          .reduce((sum, w) => sum + Number(w.net_amount || 0), 0) || 0;
        return { 
          date: format(new Date(date), 'dd MMM', { locale: fr }), 
          deposits: dayDeposits, 
          withdrawals: dayWithdrawals 
        };
      });
      setTransactionData(transactions);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const statsCards: { title: string; value: string | number; subtitle?: string; icon: typeof Users; color: string }[] = [
    { title: 'Utilisateurs', value: stats.totalUsers, icon: Users, color: 'text-muted-foreground' },
    { title: 'Dépôts réels', value: `${(stats.totalDeposits / 1000).toFixed(0)}k`, icon: ArrowDownCircle, color: 'text-success' },
    { title: 'Total Retraits', value: `${(stats.totalWithdrawals / 1000).toFixed(0)}k`, icon: ArrowUpCircle, color: 'text-destructive' },
    { title: 'Dép. attente', value: `${stats.pendingDepositsAmount.toLocaleString('fr-FR')} F`, subtitle: `${stats.pendingDeposits} demande(s)`, icon: Clock, color: 'text-warning' },
    { title: 'Ret. attente', value: `${stats.pendingWithdrawalsAmount.toLocaleString('fr-FR')} F`, subtitle: `${stats.pendingWithdrawals} demande(s)`, icon: Clock, color: 'text-warning' },
    { title: 'Dépôts − retraits', value: `${(stats.platformBalance / 1000).toFixed(0)}k`, icon: Wallet, color: 'text-primary' },
  ];

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-3 sm:p-4">
                <div className="h-12 sm:h-16 bg-muted rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">SasPay · Mobile Money</h2>
            <button type="button" disabled={coverage.isFetching} onClick={() => coverage.refetch()} className="text-sm font-medium text-primary">Actualiser</button>
          </div>
          {coverage.isLoading ? <p>Vérification des réseaux…</p> : coverage.isError || coverage.isPaused || !coverage.data ? (
            <p className="text-sm text-destructive">ORACLYS n’a pas pu confirmer les réseaux de production et l’état des retraits. L’accès au compte reste indépendant de cette vérification.</p>
          ) : <>
            <p className="text-sm text-muted-foreground">
              Production · {coverage.data.maintenance ? 'Envois suspendus' : 'Envois autorisés'} · {coverage.paymentCountries.length} pays avec dépôt et retrait actifs
            </p>
            <div className="divide-y divide-border text-sm">
              {coverage.paymentCountries.map(c => (
                <div key={c.code} className="grid gap-1 py-2 sm:grid-cols-3 sm:gap-4">
                  <span className="font-medium">{c.name} · {c.currency}</span>
                  <span>Dépôt · {c.operators.filter(o => coverage.operators?.[o.code]?.canDeposit).map(o => o.name).join(', ')}</span>
                  <span>Retrait · {c.operators.filter(o => coverage.operators?.[o.code]?.payoutConfigured && coverage.operators[o.code].canPayout).map(o => o.name).join(', ')}</span>
                </div>
              ))}
            </div>
          </>}
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-3 xl:grid-cols-6">
        {statsCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className="bg-card p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Icon className={`h-4 w-4 flex-shrink-0 ${stat.color}`} strokeWidth={1.75} />
                <span className="truncate">{stat.title}</span>
              </div>
              <p className="num mt-2 truncate font-display text-xl font-semibold">{stat.value}</p>
              {stat.subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{stat.subtitle}</p>}
            </div>
          );
        })}
      </div>
      <StatsChart registrationData={registrationData} transactionData={transactionData} />
    </div>
  );
}
