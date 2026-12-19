import { useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Search, Loader2, Download, Send, RefreshCw, Wallet, Brain } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { paymentLabel, payoutExportRow } from '@/lib/admin-payments';
import { getCountryByCode } from '@/lib/countries';
import { sasPayWithdrawalRoute } from '../../../supabase/functions/_shared/payment-rules';
import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { paymentErrorMessage } from "@/lib/payment-error";

type WalletBalance = { country: string; currency: string; balance: number; frozen: boolean };

interface Withdrawal {
  payment_provider: string;
  provider_reference: string | null;
  pawapay_payout_id: string | null;
  saspay_fee_estimate: number | null;
  saspay_recipient_estimate: number | null;
  id: string;
  user_id: string;
  amount: number;
  fee: number | null;
  net_amount: number | null;
  phone_number: string;
  beneficiary_name: string;
  method: string | null;
  reference: string | null;
  status: string;
  created_at: string;
  operator_code: string | null;
  country_code: string | null;
  isPromoter?: boolean;
  hasActiveReferral?: boolean;
  profile?: {
    full_name: string | null;
    country_code: string | null;
  };
}

interface RtpSummary {
  rate: number;
  totalRealDeposits: number;
  retainedByPlatform: number;
  rtpBudgetTotal: number;
  alreadyPaid: number;
  budgetRemaining: number;
  budgetAfterRecommended?: number;
  pendingNetTotal: number;
}

interface Recommendation {
  withdrawal_id: string;
  priority: number;
  decision: 'pay' | 'wait';
  reason: string;
  account_age_days: number;
  previous_withdrawals: number;
  net_amount: number;
}

export function WithdrawalsTable({ onChange }: { onChange: () => void }) {
  const coverage = useSasPayCoverage();
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [walletBalances, setWalletBalances] = useState<WalletBalance[]>([]);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [rtp, setRtp] = useState<RtpSummary | null>(null);
  const [recommendations, setRecommendations] = useState<Record<string, Recommendation>>({});
  const [analyzing, setAnalyzing] = useState(false);
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [maintenance, setMaintenance] = useState(true);

  const runRtpTriage = async () => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('withdrawal-rtp-triage', {});
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setRtp(data.rtp);
      const map: Record<string, Recommendation> = {};
      for (const r of (data.recommendations || []) as Recommendation[]) {
        map[r.withdrawal_id] = r;
      }
      setRecommendations(map);
      setAiSource(data.source || null);
      toast.success("Analyse RTP terminée");
    } catch (e) {
      toast.error(await paymentErrorMessage(e, 'Analyse RTP indisponible.'));
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    fetchWithdrawals();
  }, []);

  const fetchWithdrawals = async () => {
    setLoading(true);
    setMaintenance(true);
    try {
      const { data: paused, error: pauseError } = await supabase.rpc('withdrawal_maintenance_active');
      setMaintenance(!!pauseError || paused !== false);
      const { data: withdrawalsData, error } = await supabase
        .from('withdrawals')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Promoteurs : crédités de façon fictive → retrait autorisé seulement s'ils ont un filleul actif
      const { data: rolesData } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .eq('role', 'promoter');
      const promoters = new Set((rolesData || []).map((r) => r.user_id));

      const withdrawalsWithProfiles = await Promise.all(
        (withdrawalsData || []).map(async (withdrawal) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, full_name, country_code')
            .eq('user_id', withdrawal.user_id)
            .maybeSingle();

          const isPromoter = promoters.has(withdrawal.user_id);

          let hasActiveReferral = false;
          if (isPromoter && profile?.id) {
            const { data: referrals } = await supabase
              .from('profiles')
              .select('user_id')
              .eq('referred_by', profile.id);

            const referralUserIds = (referrals || []).map((r) => r.user_id);
            if (referralUserIds.length > 0) {
              const { count } = await supabase
                .from('deposits')
                .select('id', { count: 'exact', head: true })
                .in('user_id', referralUserIds)
                .eq('status', 'completed')
                .neq('method', 'manual');
              hasActiveReferral = (count || 0) > 0;
            }
          }

          return {
            ...withdrawal,
            profile: profile || undefined,
            isPromoter,
            hasActiveReferral,
          };
        })
      );

      setWithdrawals(withdrawalsWithProfiles);
    } catch (error) {
      setMaintenance(true);
      toast.error('Impossible de vérifier les demandes de retrait.');
      console.error('Error fetching withdrawals:', error);
    } finally {
      setLoading(false);
    }
  };

  const alreadyIssued = (w: Withdrawal) => !!(w.provider_reference || w.pawapay_payout_id);
  const blockReason = (w: Withdrawal) => {
    if (alreadyIssued(w)) return 'Paiement déjà transmis';
    if (!sasPayWithdrawalRoute(w)) return 'Pays, réseau ou tarif SasPay non éligible';
    if (maintenance || coverage.data?.maintenance) return 'Envoi des retraits suspendu';
    if (!coverage.operators?.[w.operator_code!]?.canPayout) return 'Réseau SasPay indisponible';
    if (w.isPromoter && !w.hasActiveReferral) return 'Promoteur sans filleul actif';
    if (recommendations[w.id]?.decision === 'wait') return "Hors budget RTP — en file d’attente";
    return null;
  };
  const canApprove = (w: Withdrawal) => w.status === 'pending' && !blockReason(w);

  const exportRows = withdrawals.filter(canApprove).map(payoutExportRow).filter(Boolean);
  const exportToCSV = () => {
    if (!exportRows.length) return;
    const csvRows = ['Pays,Reseau,Devise,MSISDN,Montant SasPay,Frais estimes,Net beneficiaire estime', ...exportRows];
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `retraits_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast.success(`${csvRows.length - 1} retrait(s) exporté(s)`);
  };

  const handleReject = async (withdrawal: Withdrawal) => {
    setProcessingId(withdrawal.id);
    try {
      const { error } = await supabase.rpc('refund_withdrawal', {
        p_withdrawal_id: withdrawal.id
      });

      if (error) throw error;

      toast.success(`${withdrawal.amount.toLocaleString('fr-FR')} F remboursés`);
      await fetchWithdrawals();
      onChange();
    } catch (error) {
      console.error('Error rejecting withdrawal:', error);
      toast.error(error instanceof Error ? error.message : 'Remboursement indisponible.');
    } finally {
      setProcessingId(null);
    }
  };

  // The compatibility endpoint uses the stored row and verifies current SasPay pricing.
  const handlePayout = async (withdrawal: Withdrawal) => {
    if (!canApprove(withdrawal)) {
      toast.error(blockReason(withdrawal) || "Retrait non autorisé");
      return;
    }
    setProcessingId(withdrawal.id);
    try {
      const { data, error } = await supabase.functions.invoke('pawapay-payout', {
        body: { withdrawalId: withdrawal.id },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      if (data?.status === 'completed') toast.success('Retrait payé par SasPay.');
      else if (data?.status === 'failed') toast.error(data.message || 'Retrait refusé.');
      else toast.info(data?.message || 'Confirmation du retrait en attente.');
      await fetchWithdrawals();
      onChange();
    } catch (error) {
      console.error('Payout error:', error);
      toast.error(await paymentErrorMessage(error, 'Envoi non confirmé. Vérifiez le statut avant de réessayer.'));
      await fetchWithdrawals();
      onChange();
    } finally {
      setProcessingId(null);
    }
  };

  const handleCheckPayoutStatus = async (withdrawal: Withdrawal) => {
    setProcessingId(withdrawal.id);
    try {
      const { data, error } = await supabase.functions.invoke('pawapay-payout-status', {
        body: { withdrawalId: withdrawal.id },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      if (data?.status === 'completed') toast.success('Retrait payé.');
      else if (data?.status === 'failed') toast.error('Retrait refusé.');
      else toast.info('Vérification du paiement en cours.');
      await fetchWithdrawals();
      onChange();
    } catch (error) {
      toast.error("Erreur: " + await paymentErrorMessage(error, 'inconnue'));
    } finally {
      setProcessingId(null);
    }
  };

  const handleCheckBalances = async () => {
    setLoadingBalances(true);
    setWalletBalances([]);
    try {
      const { data, error } = await supabase.functions.invoke('pawapay-payout-status', {
        body: { mode: 'balances' },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      const balances = data?.balances || [];
      setWalletBalances(Array.isArray(balances) ? balances : []);
      if (!balances.length) toast.info('Aucun solde SasPay disponible pour les pays pris en charge.');
    } catch (error) {
      toast.error("Erreur soldes: " + await paymentErrorMessage(error, 'inconnue'));
    } finally {
      setLoadingBalances(false);
    }
  };

  const detail = (w: Withdrawal) => (
    <div className="mt-1 text-xs text-muted-foreground">
      <p>{paymentLabel(w)}</p>
      {w.payment_provider === 'saspay' && w.saspay_recipient_estimate != null && (
        <p>Frais SasPay estimés {Number(w.saspay_fee_estimate).toLocaleString('fr-FR')} F · Bénéficiaire ≈ {Number(w.saspay_recipient_estimate).toLocaleString('fr-FR')} F</p>
      )}
      {w.status === 'pending' && blockReason(w) && <p className="text-destructive">{blockReason(w)}</p>}
    </div>
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-success/20 text-success border-success/30 text-[10px] sm:text-xs">Validé</Badge>;
      case 'pending':
        return <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px] sm:text-xs">Attente</Badge>;
      case 'processing':
        return <Badge className="bg-info/20 text-info border-info/30 text-[10px] sm:text-xs">Paiement en cours</Badge>;
      case 'failed':
        return <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-[10px] sm:text-xs">Rejeté</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px] sm:text-xs">{status}</Badge>;
    }
  };


  const filteredWithdrawals = withdrawals.filter(withdrawal => {
    const matchesSearch = 
      withdrawal.beneficiary_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      paymentLabel(withdrawal).toLowerCase().includes(searchTerm.toLowerCase()) ||
      withdrawal.phone_number.includes(searchTerm);
    
    const matchesStatus = statusFilter === 'all' || withdrawal.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const formatDate = (date: string) => format(new Date(date), 'dd/MM/yy HH:mm', { locale: fr });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending');
  const pendingCount = pendingWithdrawals.length;
  const pendingTotal = pendingWithdrawals.reduce((sum, w) => sum + Number(w.amount || 0), 0);
  const pendingNetTotal = pendingWithdrawals.reduce((sum, w) => sum + Number(w.net_amount ?? w.amount ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-stretch gap-2 rounded-sm border border-border bg-card p-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Nom, téléphone, pays ou réseau" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[140px]">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous</SelectItem>
            <SelectItem value="pending">Attente</SelectItem>
            <SelectItem value="processing">Paiement en cours</SelectItem>
            <SelectItem value="completed">Validés</SelectItem>
            <SelectItem value="failed">Rejetés</SelectItem>
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="self-start sm:self-auto whitespace-nowrap">{filteredWithdrawals.length} retraits</Badge>

        {/* Solde SasPay */}
        <Button variant="outline" size="sm" onClick={handleCheckBalances} disabled={loadingBalances} className="flex items-center gap-2">
          {loadingBalances ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
          <span className="hidden sm:inline">Solde SasPay</span>
        </Button>

        {/* Export CSV Button */}
        <Button 
          variant="outline" 
          size="sm" 
          onClick={exportToCSV}
          disabled={!exportRows.length}
          className="flex items-center gap-2"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Export CSV</span>
          {exportRows.length > 0 && (
            <Badge className="bg-primary/20 text-primary border-primary/30 ml-1">{exportRows.length}</Badge>
          )}
        </Button>

        {/* Analyse IA RTP */}
        <Button variant="outline" size="sm" onClick={runRtpTriage} disabled={analyzing} className="flex items-center gap-2">
          {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
          <span className="hidden sm:inline">Analyse IA (RTP 30%)</span>
        </Button>
      </div>


      {walletBalances.length > 0 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2">Caisse SasPay (fonds disponibles pour les retraits)</p>
            <div className="flex flex-wrap gap-3">
              {walletBalances.map(b => (
                <Badge key={b.country} variant="secondary" className="text-xs">
                  {getCountryByCode(b.country)?.name ?? b.country} · {b.frozen ? 'Solde gelé' : b.balance.toLocaleString('fr-FR') + ' ' + b.currency}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {rtp && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold">Budget RTP ({Math.round(rtp.rate * 100)}% des dépôts réels sortent, {100 - Math.round(rtp.rate * 100)}% restent à la plateforme)</p>
              <Badge variant="secondary" className="text-[10px]">
                {aiSource === 'ai' ? 'Classement IA' : 'Classement automatique'}
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <p className="text-[10px] text-muted-foreground">Dépôts réels</p>
                <p className="text-sm font-bold">{rtp.totalRealDeposits.toLocaleString('fr-FR')} F</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Gardé plateforme (70%)</p>
                <p className="text-sm font-bold text-info">{rtp.retainedByPlatform.toLocaleString('fr-FR')} F</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Budget payable (30%)</p>
                <p className="text-sm font-bold">{rtp.rtpBudgetTotal.toLocaleString('fr-FR')} F</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Déjà payé</p>
                <p className="text-sm font-bold text-destructive">−{rtp.alreadyPaid.toLocaleString('fr-FR')} F</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Budget restant</p>
                <p className="text-sm font-bold text-success">{rtp.budgetRemaining.toLocaleString('fr-FR')} F</p>
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Recommandés au paiement : {Object.values(recommendations).filter(r => r.decision === 'pay').length} ·
              {' '}En file d'attente : {Object.values(recommendations).filter(r => r.decision === 'wait').length}
              {typeof rtp.budgetAfterRecommended === 'number' && ` · Budget après paiements recommandés : ${rtp.budgetAfterRecommended.toLocaleString('fr-FR')} F`}
            </p>
          </CardContent>
        </Card>
      )}

      {(maintenance || coverage.data?.maintenance) && <p className="text-sm text-destructive">Envois suspendus. La vérification des paiements déjà transmis reste disponible.</p>}
      {coverage.isError && <p className="text-sm text-destructive">{coverage.error.message}</p>}

      {/* Total des retraits en attente */}
      <Card className="border-warning/30 bg-warning/5">
        <CardContent className="p-4 grid grid-cols-3 gap-3">
          <div>
            <p className="text-[10px] sm:text-xs text-muted-foreground">Retraits en attente</p>
            <p className="text-lg sm:text-xl font-bold">{pendingCount}</p>
          </div>
          <div>
            <p className="text-[10px] sm:text-xs text-muted-foreground">Total demandé</p>
            <p className="text-lg sm:text-xl font-bold text-warning">{pendingTotal.toLocaleString('fr-FR')} F</p>
          </div>
          <div>
            <p className="text-[10px] sm:text-xs text-muted-foreground">Après frais ORACLYS</p>
            <p className="text-lg sm:text-xl font-bold text-success">{pendingNetTotal.toLocaleString('fr-FR')} F</p>
          </div>
        </CardContent>
      </Card>

      {/* Mobile Cards */}
      <div className="block lg:hidden space-y-2">
        {filteredWithdrawals.length === 0 ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Aucun retrait</CardContent></Card>
        ) : (
          filteredWithdrawals.map((withdrawal) => (
            <Card key={withdrawal.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{withdrawal.beneficiary_name}</p>
                    <p className="text-sm text-muted-foreground">{withdrawal.phone_number}</p>
                    {detail(withdrawal)}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {getStatusBadge(withdrawal.status)}
                    {withdrawal.isPromoter && withdrawal.status === 'pending' && (
                      <Badge className={withdrawal.hasActiveReferral ? "bg-success/20 text-success border-success/30 text-[10px]" : "bg-destructive/20 text-destructive border-destructive/30 text-[10px]"}>
                        {withdrawal.hasActiveReferral ? "Promoteur · filleul actif" : "Promoteur · aucun filleul actif"}
                      </Badge>
                    )}
                    {withdrawal.status === 'pending' && recommendations[withdrawal.id] && (
                      <Badge className={recommendations[withdrawal.id].decision === 'pay'
                        ? "bg-success/20 text-success border-success/30 text-[10px]"
                        : "bg-warning/20 text-warning border-warning/30 text-[10px]"}>
                        #{recommendations[withdrawal.id].priority} · {recommendations[withdrawal.id].decision === 'pay' ? 'IA : Payer' : 'IA : Attendre'}
                      </Badge>
                    )}
                  </div>


                </div>
                
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <div className="bg-muted/50 rounded-sm p-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Brut</p>
                    <p className="text-xs font-semibold">{Number(withdrawal.amount).toLocaleString('fr-FR')}</p>
                  </div>
                  <div className="bg-muted/50 rounded-sm p-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Frais ORACLYS</p>
                    <p className="text-xs font-semibold text-destructive">-{Number(withdrawal.fee || 0).toLocaleString('fr-FR')}</p>
                  </div>
                  <div className="bg-muted/50 rounded-sm p-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Après frais ORACLYS</p>
                    <p className="text-xs font-semibold text-success">{Number(withdrawal.net_amount || 0).toLocaleString('fr-FR')}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">{formatDate(withdrawal.created_at)}</span>
                  {withdrawal.status === 'pending' && !alreadyIssued(withdrawal) && (
                      <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" className="h-8 px-2 text-info" onClick={() => handlePayout(withdrawal)} disabled={processingId === withdrawal.id || !canApprove(withdrawal)} title={blockReason(withdrawal) || "Payer via SasPay"}>
                        {processingId === withdrawal.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4 mr-1" /> Payer</>}
                      </Button>

                      <Button size="sm" variant="ghost" className="h-8 px-2 text-destructive" aria-label="Rembourser le retrait" onClick={() => handleReject(withdrawal)} disabled={processingId === withdrawal.id}>
                        <X className="h-4 w-4 mr-1" /> Rembourser
                      </Button>
                    </div>
                  )}
                  {(withdrawal.status === 'processing' || (withdrawal.status === 'pending' && alreadyIssued(withdrawal))) && (
                    <Button size="sm" variant="ghost" className="h-8 px-2 text-info" onClick={() => handleCheckPayoutStatus(withdrawal)} disabled={processingId === withdrawal.id}>
                      {processingId === withdrawal.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><RefreshCw className="h-4 w-4 mr-1" /> Statut</>}
                    </Button>
                  )}

                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden lg:block rounded-sm border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bénéficiaire</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead className="text-right">Brut</TableHead>
              <TableHead className="text-right">Frais ORACLYS</TableHead>
              <TableHead className="text-right">Après frais ORACLYS</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredWithdrawals.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Aucun retrait</TableCell></TableRow>
            ) : (
              filteredWithdrawals.map((withdrawal) => (
                <TableRow key={withdrawal.id}>
                  <TableCell className="font-medium">{withdrawal.beneficiary_name}{detail(withdrawal)}</TableCell>
                  <TableCell>{withdrawal.phone_number}</TableCell>
                  <TableCell className="text-right">{Number(withdrawal.amount).toLocaleString('fr-FR')} F</TableCell>
                  <TableCell className="text-right text-muted-foreground">-{Number(withdrawal.fee || 0).toLocaleString('fr-FR')}</TableCell>
                  <TableCell className="text-right font-semibold text-success">{Number(withdrawal.net_amount || 0).toLocaleString('fr-FR')} F</TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      {getStatusBadge(withdrawal.status)}
                      {withdrawal.isPromoter && withdrawal.status === 'pending' && (
                        <Badge className={withdrawal.hasActiveReferral ? "bg-success/20 text-success border-success/30 text-[10px]" : "bg-destructive/20 text-destructive border-destructive/30 text-[10px]"}>
                          {withdrawal.hasActiveReferral ? "Promoteur · filleul actif" : "Promoteur · aucun filleul actif"}
                        </Badge>
                      )}
                      {withdrawal.status === 'pending' && recommendations[withdrawal.id] && (
                        <Badge className={recommendations[withdrawal.id].decision === 'pay'
                          ? "bg-success/20 text-success border-success/30 text-[10px]"
                          : "bg-warning/20 text-warning border-warning/30 text-[10px]"}
                          title={recommendations[withdrawal.id].reason}>
                          #{recommendations[withdrawal.id].priority} · {recommendations[withdrawal.id].decision === 'pay' ? 'IA : Payer' : 'IA : Attendre'}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(withdrawal.created_at)}</TableCell>
                  <TableCell className="text-right">
                    {withdrawal.status === 'pending' && !alreadyIssued(withdrawal) && (
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="text-info hover:bg-info/10" onClick={() => handlePayout(withdrawal)} disabled={processingId === withdrawal.id || !canApprove(withdrawal)} title={blockReason(withdrawal) || "Payer via SasPay"}>
                          {processingId === withdrawal.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </Button>

                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" aria-label="Rembourser le retrait" onClick={() => handleReject(withdrawal)} disabled={processingId === withdrawal.id}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                    {(withdrawal.status === 'processing' || (withdrawal.status === 'pending' && alreadyIssued(withdrawal))) && (
                      <Button variant="ghost" size="icon" className="text-info hover:bg-info/10" onClick={() => handleCheckPayoutStatus(withdrawal)} disabled={processingId === withdrawal.id} title="Vérifier le statut du paiement">
                        {processingId === withdrawal.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                      </Button>
                    )}

                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
