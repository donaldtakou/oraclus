import { useState, useEffect, useMemo, useCallback } from 'react';
import { ArrowLeft, ArrowDownRight, ArrowUpRight, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/plans';
import { readWithdrawalHistory } from '@/lib/withdrawal-history';
import BottomNavigation from '@/components/BottomNavigation';
import { format, isToday, isYesterday, isThisWeek } from 'date-fns';
import { fr } from 'date-fns/locale';

interface Transaction {
  id: string;
  type: 'deposit' | 'withdrawal' | 'investment' | 'commission';
  amount: number;
  status: string;
  created_at: string;
  details?: string;
}

function confirmed(tx: Transaction) {
  return tx.status === 'completed' || (tx.type === 'investment' && tx.status === 'active');
}
const isIn = (type: Transaction['type']) => type === 'deposit' || type === 'commission';

const Transactions = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filter, setFilter] = useState<'all' | 'deposit' | 'withdrawal' | 'investment' | 'commission'>(() => {
    const t = new URLSearchParams(window.location.search).get('type');
    return t === 'deposit' || t === 'withdrawal' ? t : 'all';
  });

  const fetchTransactions = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const [depositsRes, withdrawals, investmentsRes, commissionsRes] = await Promise.all([
        supabase.from('deposits').select('id, amount, status, created_at, phone_number').eq('user_id', user.id).order('created_at', { ascending: false }),
        readWithdrawalHistory(supabase, user.id),
        supabase.from('investments').select('id, amount, status, created_at, plan_id').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('commissions').select('id, amount, level, status, created_at').eq('referrer_id', user.id).order('created_at', { ascending: false }),
      ]);
      const error = depositsRes.error ?? investmentsRes.error ?? commissionsRes.error;
      if (error) throw error;

      const allTransactions: Transaction[] = [
        ...(depositsRes.data || []).map(d => ({ id: d.id, type: 'deposit' as const, amount: Number(d.amount), status: d.status, created_at: d.created_at, details: d.phone_number })),
        ...withdrawals.map(w => ({ id: w.id, type: 'withdrawal' as const, amount: Number(w.amount), status: w.status, created_at: w.created_at, details: w.saspay_recipient_estimate != null && w.saspay_fee_estimate != null ? `Bénéficiaire ≈ ${formatCurrency(Number(w.saspay_recipient_estimate))} · Frais SasPay estimés ${formatCurrency(Number(w.saspay_fee_estimate))}` : w.net_amount != null ? `Net ${formatCurrency(w.net_amount)}` : undefined })),
        ...(investmentsRes.data || []).map(i => ({ id: i.id, type: 'investment' as const, amount: Number(i.amount), status: i.status, created_at: i.created_at, details: 'Plan d\'investissement' })),
        ...(commissionsRes.data || []).map(c => ({ id: c.id, type: 'commission' as const, amount: Number(c.amount), status: c.status, created_at: c.created_at, details: `Niveau ${c.level}` })),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setTransactions(allTransactions);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const filteredTransactions = filter === 'all' ? transactions : transactions.filter(t => t.type === filter);

  // Summarise settled activity only. Pending requests can already reserve funds.
  const settled = filteredTransactions.filter(confirmed);
  const totalIn = settled.reduce((sum, t) => isIn(t.type) ? sum + t.amount : sum, 0);
  const totalOut = settled.reduce((sum, t) => isIn(t.type) ? sum : sum + t.amount, 0);

  // Group by date
  const grouped = useMemo(() => {
    const groups: { label: string; items: Transaction[] }[] = [];
    const today: Transaction[] = [];
    const yesterday: Transaction[] = [];
    const thisWeek: Transaction[] = [];
    const older: Transaction[] = [];

    filteredTransactions.forEach(tx => {
      const d = new Date(tx.created_at);
      if (isToday(d)) today.push(tx);
      else if (isYesterday(d)) yesterday.push(tx);
      else if (isThisWeek(d)) thisWeek.push(tx);
      else older.push(tx);
    });

    if (today.length) groups.push({ label: "Aujourd'hui", items: today });
    if (yesterday.length) groups.push({ label: 'Hier', items: yesterday });
    if (thisWeek.length) groups.push({ label: 'Cette semaine', items: thisWeek });
    if (older.length) groups.push({ label: 'Plus ancien', items: older });
    return groups;
  }, [filteredTransactions]);

  const getLabel = (type: string) => {
    const labels: Record<string, string> = { deposit: 'Dépôt', withdrawal: 'Retrait', investment: 'Investissement', commission: 'Commission' };
    return labels[type] || type;
  };

  const statusMeta: Record<string, [string, string]> = {
    completed: ['Terminé', 'text-success'], pending: ['En attente', 'text-muted-foreground'], processing: ['En cours', 'text-muted-foreground'],
    refunded: ['Remboursé', 'text-muted-foreground'], cancelled: ['Annulé', 'text-muted-foreground'], failed: ['Échoué', 'text-destructive'], active: ['Actif', 'text-foreground'],
  };
  const net = totalIn - totalOut;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 lg:px-8">
          <button onClick={() => navigate(-1)} aria-label="Retour" className="-ml-2 flex h-9 w-9 items-center justify-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground"><ArrowLeft className="h-[18px] w-[18px]" /></button>
          <span className="text-sm font-medium text-muted-foreground">Relevé de compte</span>
        </div>
      </header>

      {loadFailed ? (
        <div role="alert" className="mx-auto max-w-6xl px-4 py-12 text-center">
          <p>Impossible de charger le relevé complet.</p>
          <button className="mt-3 text-primary underline" onClick={fetchTransactions}>Réessayer</button>
        </div>
      ) : <div className="mx-auto max-w-6xl px-4 lg:px-8">
        <section className="border-b border-border py-8">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Historique des transactions</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Les totaux couvrent les opérations confirmées et les achats actifs du relevé affiché. Un retrait en attente peut déjà réduire le solde disponible.</p>
          <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <div className="flex h-2 overflow-hidden bg-secondary">
                <div className="bg-success" style={{ width: `${(totalIn / (totalIn + totalOut || 1)) * 100}%` }} />
                <div className="bg-primary" style={{ width: `${(totalOut / (totalIn + totalOut || 1)) * 100}%` }} />
              </div>
              <div className="mt-3 flex gap-8 text-sm">
                <p><span className="mr-2 inline-block h-2 w-2 bg-success" />Entrées <span className="num ml-1 font-semibold">{formatCurrency(totalIn)}</span></p>
                <p><span className="mr-2 inline-block h-2 w-2 bg-primary" />Sorties <span className="num ml-1 font-semibold">{formatCurrency(totalOut)}</span></p>
              </div>
            </div>
            <div className="sm:text-right"><p className="text-xs text-muted-foreground">Flux net confirmé</p><p className={`num font-display text-2xl font-semibold ${net >= 0 ? 'text-success' : 'text-destructive'}`}>{net >= 0 ? '+' : '−'}{formatCurrency(Math.abs(net))}</p></div>
          </div>
        </section>

        <nav aria-label="Filtrer" className="-mx-4 flex gap-6 overflow-x-auto border-b border-border px-4 scrollbar-hide">
          {[
            { key: 'all', label: 'Tout' }, { key: 'deposit', label: 'Dépôts' }, { key: 'withdrawal', label: 'Retraits' },
            { key: 'investment', label: 'Investissements' }, { key: 'commission', label: 'Commissions' },
          ].map((tab) => (
            <button key={tab.key} onClick={() => setFilter(tab.key as typeof filter)} aria-pressed={filter === tab.key}
              className={`-mb-px whitespace-nowrap border-b-2 py-3 text-sm transition-colors ${filter === tab.key ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              {tab.label}
            </button>
          ))}
        </nav>

        {grouped.length === 0 ? (
          <div className="py-16 text-center"><Calendar className="mx-auto h-6 w-6 text-muted-foreground" /><p className="mt-3 text-sm text-muted-foreground">Aucune transaction</p></div>
        ) : grouped.map((group) => (
          <section key={group.label} className="pt-6">
            <h2 className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.label}</h2>
            <table className="w-full text-sm">
              <thead className="sr-only"><tr><th>Opération</th><th>Détails</th><th>Statut</th><th>Montant</th></tr></thead>
              <tbody className="divide-y divide-border border-y border-border">
                {group.items.map((tx) => {
                  const [label, tone] = statusMeta[tx.status] || [tx.status, 'text-muted-foreground'];
                  const counted = confirmed(tx);
                  const incoming = isIn(tx.type);
                  return (
                    <tr key={tx.type + tx.id}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${counted && incoming ? 'bg-success/10 text-success' : 'bg-secondary text-foreground'}`}>{incoming ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}</span>
                          <div><p className="font-medium">{getLabel(tx.type)}</p><p className="num text-xs text-muted-foreground">{format(new Date(tx.created_at), 'dd MMM · HH:mm', { locale: fr })}<span className="sm:hidden"> · <span className={tone}>{label}</span></span></p></div>
                        </div>
                      </td>
                      <td className="hidden py-3 text-muted-foreground md:table-cell">{tx.details}</td>
                      <td className={`hidden py-3 sm:table-cell ${tone}`}>{label}</td>
                      <td className={`num py-3 text-right font-medium ${!counted ? 'text-muted-foreground' : incoming ? 'text-success' : ''}`}>{counted && (incoming ? '+' : '−')}{formatCurrency(tx.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ))}
      </div>}

      <BottomNavigation />
    </div>
  );
};

export default Transactions;
