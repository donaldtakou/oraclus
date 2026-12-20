import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowUpCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getCountryByCode, validatePhoneNumber } from '@/lib/countries';
import { formatCurrency } from '@/lib/plans';
import { useAuth } from '@/hooks/useAuth';
import { useWithdrawableAmount } from '@/hooks/useWithdrawableAmount';
import { WITHDRAWAL_CONFIG, WITHDRAWAL_TERMS, WITHDRAWAL_BUDGET_NOTICE } from '@/lib/userLevels';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Workspace, Step, LedgerRow, fieldClass, Segmented, OperatorList } from '@/components/app/Workspace';
import { paymentErrorMessage } from '@/lib/payment-error';
import { Button } from '@/components/ui/button';
import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';
import { WITHDRAWAL_MAINTENANCE_MESSAGE, WITHDRAWAL_QUEUED_MESSAGE } from '../../supabase/functions/_shared/withdrawal-maintenance';

type SasPayQuote = { fee: number; recipientAmount: number; feeChargeMode: 'DEDUCTED' };
type PayoutResponse = { success?: boolean; maintenance?: boolean; status?: string; error?: string; message?: string; recipientAmount?: number; providerFee?: number; quote?: SasPayQuote };

const Withdraw = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [payoutCountry, setPayoutCountry] = useState<string | null>(null);
  const [isPromoter, setIsPromoter] = useState(false);
  const [canSelectCountry, setCanSelectCountry] = useState(false);
  const coverage = useSasPayCoverage(canSelectCountry);
  const countries = coverage.data?.maintenance === false
    ? coverage.payoutCountries.filter(c => c.operators.some(o => coverage.operators?.[o.code]?.canPayout === true))
    : [];
  const selectedCountry = canSelectCountry && payoutCountry
    ? countries.find(c => c.code === payoutCountry) : getCountryByCode(profile?.country_code);
  const [selectedOperator, setSelectedOperator] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inFlight = useRef(false);
  const withdrawal = useWithdrawableAmount();
  const withdrawable = withdrawal.amount;
  const unspentGift = Number(profile?.gift_balance ?? 0);
  const earned = Number(profile?.total_earned ?? 0);
  const balance = Number(profile?.balance || 0);
  const availableBalance = withdrawable ?? 0;
  const isCapped = withdrawable !== null && withdrawable < balance;
  const numAmount = Number(amount) || 0;
  const feeAmount = Math.round((numAmount * WITHDRAWAL_CONFIG.feePercent) / 100);
  const netAmount = numAmount - feeAmount;
  const phoneCheck = validatePhoneNumber(phone, selectedCountry);
  const quickAmounts = [WITHDRAWAL_CONFIG.minAmount, WITHDRAWAL_CONFIG.minAmount * 2, WITHDRAWAL_CONFIG.minAmount * 5];
  const sasPayCountryAvailable = !!selectedCountry;
  const countryUnavailableReason = 'Les retraits SasPay sont indisponibles pour ce pays.';

  const operatorsQuery = useQuery({
    queryKey: ['saspay-payout-operators', selectedCountry?.code],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('saspay-payout-quote', { body: { countryCode: selectedCountry?.code } });
      if (error || data?.error) throw new Error(data?.error || await paymentErrorMessage(error, 'Tarifs SasPay indisponibles.'));
      return Array.isArray(data?.operators) ? data.operators as string[] : [];
    },
    enabled: sasPayCountryAvailable,
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
  });
  const availableOperators = operatorsQuery.isError ? [] : selectedCountry?.operators.filter(operator => operatorsQuery.data?.includes(operator.code)) ?? [];
  const opsLoading = sasPayCountryAvailable && operatorsQuery.isLoading;

  const quoteQuery = useQuery({
    queryKey: ['saspay-payout-quote', selectedCountry?.code, selectedOperator, netAmount],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('saspay-payout-quote', {
        body: { countryCode: selectedCountry?.code, operatorCode: selectedOperator, amount: netAmount },
      });
      if (error || data?.error || !data?.quote) throw new Error(data?.error || await paymentErrorMessage(error, 'Tarif SasPay indisponible.'));
      return data.quote as SasPayQuote;
    },
    enabled: sasPayCountryAvailable && !!selectedOperator && availableOperators.some(operator => operator.code === selectedOperator) && numAmount >= WITHDRAWAL_CONFIG.minAmount && numAmount <= WITHDRAWAL_CONFIG.maxAmount && netAmount > 0,
    staleTime: 30_000,
    retry: false,
  });

  useEffect(() => {
    if (!user) return;
    supabase.from('user_roles').select('role').eq('user_id', user.id).in('role', ['admin', 'promoter'])
      .then(({ data }) => {
        setIsPromoter(!!data?.some(row => row.role === 'promoter'));
        setCanSelectCountry(!!data?.length);
      });
  }, [user]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    if (!selectedCountry) { toast.error(countryUnavailableReason); return; }
    if (withdrawable === null) { toast.error('Le montant retirable n’a pas pu être vérifié.'); return; }
    if (!availableOperators.some(operator => operator.code === selectedOperator)) { toast.error('Réseau SasPay indisponible.'); return; }
    if (quoteQuery.isFetching || quoteQuery.isError || quoteQuery.data?.feeChargeMode !== 'DEDUCTED') { toast.error('Attendez le calcul des frais SasPay avant de confirmer.'); return; }
    if (numAmount < WITHDRAWAL_CONFIG.minAmount || numAmount > WITHDRAWAL_CONFIG.maxAmount) { toast.error(`Montant compris entre ${formatCurrency(WITHDRAWAL_CONFIG.minAmount)} et ${formatCurrency(WITHDRAWAL_CONFIG.maxAmount)} requis.`); return; }
    if (numAmount % 100 !== 0) { toast.error('Le montant doit être un multiple de 100 FCFA.'); return; }
    if (numAmount > availableBalance) { toast.error(isCapped ? `Solde retirable disponible : ${formatCurrency(availableBalance)}` : 'Solde insuffisant.'); return; }
    if (!selectedOperator || !beneficiaryName.trim() || !phoneCheck.isValid) { toast.error('Vérifiez le bénéficiaire et son numéro.'); return; }

    inFlight.current = true;
    setIsLoading(true);
    try {
      const { data: responseData, error } = await supabase.functions.invoke('withdrawal-auto', {
        body: {
          amount: numAmount,
          phone: phoneCheck.formattedMSISDN,
          beneficiaryName: beneficiaryName.trim(),
          operatorCode: selectedOperator,
          countryCode: selectedCountry?.code,
          expectedSasPayFee: quoteQuery.data.fee,
          expectedSasPayRecipient: quoteQuery.data.recipientAmount,
        },
      });
      if (error) {
        if (error.context?.status === 409) await quoteQuery.refetch();
        await refreshProfile();
        throw error;
      }
      const data = responseData as PayoutResponse | null;
      if (data?.error || data?.status === 'failed') {
        if (data.quote) await quoteQuery.refetch();
        await refreshProfile();
        toast.error(data.error || data.message || 'Échec du retrait.');
        return;
      }
      await refreshProfile();
      if (!data?.success) {
        toast.error('Vérifiez votre historique avant toute nouvelle demande.');
        return;
      }
      if (data.status === 'completed') {
        toast.success('Retrait confirmé.');
        navigate('/dashboard');
      } else {
        toast.info(data.maintenance ? WITHDRAWAL_MAINTENANCE_MESSAGE : data.status === 'processing'
          ? 'Retrait en cours de vérification. Ne faites pas une deuxième demande.'
          : WITHDRAWAL_QUEUED_MESSAGE);
        navigate('/transactions?type=withdrawal', { replace: true });
      }
    } catch (error) {
      console.error(error);
      toast.error(await paymentErrorMessage(error, 'Connexion impossible. Ne soumettez pas une deuxième demande avant de vérifier son statut.'));
    } finally {
      inFlight.current = false;
      setIsLoading(false);
    }
  };

  const canSubmit = withdrawable !== null && sasPayCountryAvailable && !opsLoading && availableOperators.some(operator => operator.code === selectedOperator) &&
    numAmount >= WITHDRAWAL_CONFIG.minAmount && numAmount <= WITHDRAWAL_CONFIG.maxAmount && numAmount % 100 === 0 &&
    numAmount <= availableBalance && !!selectedOperator && !!beneficiaryName.trim() && phoneCheck.isValid &&
    !!quoteQuery.data && quoteQuery.data.feeChargeMode === 'DEDUCTED' && !quoteQuery.isFetching && !quoteQuery.isError;

  const fcfa = (value: number) => value.toLocaleString('fr-FR');
  return (
    <Workspace kicker="Portefeuille" title="Demander un retrait" intro={WITHDRAWAL_TERMS}>
      <p className="mb-5 border-l-2 border-warning pl-3 text-sm leading-relaxed">{WITHDRAWAL_BUDGET_NOTICE}</p>
      <section aria-label="Soldes" className="mb-8 grid grid-cols-1 divide-y divide-border rounded-md border border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4"><p className="text-xs text-muted-foreground">Solde du compte</p><p className="num mt-1 font-display text-xl font-semibold">{formatCurrency(balance)}</p></div>
        <div className="p-4">
          <p className="text-xs text-muted-foreground">Revenus cumulés</p>
          <p className="num mt-1 font-display text-xl font-semibold">{formatCurrency(earned)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Historique des gains, y compris ceux déjà dépensés ou retirés.</p>
        </div>
        <div className="bg-secondary/40 p-4">
          <p className="text-xs text-muted-foreground">Retirable avant frais</p>
          <p className="num mt-1 font-display text-xl font-semibold text-primary">{withdrawable !== null ? formatCurrency(withdrawable) : withdrawal.loading ? 'Vérification…' : 'Indisponible'}</p>
          {withdrawable === null && !withdrawal.loading && <button type="button" className="mt-2 text-sm underline" onClick={withdrawal.retry}>Réessayer</button>}
          {unspentGift > 0 && <p className="mt-1 text-[11px] text-muted-foreground">Cadeaux non dépensés · {formatCurrency(unspentGift)}, réservés aux équipements et non retirables.</p>}
          {withdrawable !== null && withdrawable < Math.max(balance - unspentGift, 0) && <p className="mt-1 text-[11px] text-muted-foreground">Les crédits administrateur restent non retirables, sauf autorisation explicite. Vos commissions éligibles et vos fonds personnels restent pris en compte.</p>}
        </div>
      </section>
      {isPromoter && <p className="mb-6 border-l-2 border-success pl-3 text-xs font-medium text-success">Compte promoteur — retraits prioritaires</p>}
      {!selectedCountry && <p className="mb-6 rounded-md border border-border bg-card p-4 text-sm">{profile ? countryUnavailableReason : 'Chargement du profil…'}</p>}

      {canSelectCountry && (
        <div className="mb-4 max-w-xs">
          <label htmlFor="payout-country" className="mb-2 block text-sm font-medium">Pays de réception</label>
          <select id="payout-country" value={countries.some(c => c.code === selectedCountry?.code) ? selectedCountry?.code : ''} onChange={(event) => { setPayoutCountry(event.target.value); setSelectedOperator(''); setPhone(''); }} className={fieldClass}>
            <option value="" disabled>{coverage.isLoading ? 'Vérification…' : countries.length ? 'Choisir un pays' : 'Aucun autre pays disponible'}</option>
            {countries.map(country => <option key={country.code} value={country.code}>{country.flag} {country.name}</option>)}
          </select>
        </div>
      )}
      {selectedCountry && <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <Step n={1} title="Montant à retirer" hint={`Minimum ${fcfa(WITHDRAWAL_CONFIG.minAmount)} FCFA · multiples de 100 FCFA · maximum ${fcfa(WITHDRAWAL_CONFIG.maxAmount)} FCFA`}>
            <Segmented options={quickAmounts} value={amount} onChange={setAmount} format={fcfa} />
            <label htmlFor="withdraw-amount" className="mb-2 mt-5 block text-sm font-medium">Autre montant</label>
            <div className="relative max-w-xs">
              <input id="withdraw-amount" type="number" inputMode="numeric" min={WITHDRAWAL_CONFIG.minAmount} max={WITHDRAWAL_CONFIG.maxAmount} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Entrez le montant du retrait" className={`${fieldClass} num pr-16`} />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">FCFA</span>
            </div>
          </Step>

          <Step n={2} title="Mode de réception" hint={opsLoading ? 'Vérification des tarifs SasPay…' : undefined}>
            {!opsLoading && sasPayCountryAvailable && availableOperators.length === 0 && <p className="text-sm text-destructive">{operatorsQuery.error?.message || 'Aucun réseau SasPay disponible pour ce pays.'}</p>}
            <OperatorList ops={availableOperators} value={selectedOperator} onChange={setSelectedOperator} />
            {quoteQuery.isFetching && <p className="mt-3 text-xs text-muted-foreground">Calcul des frais SasPay…</p>}
            {quoteQuery.isError && <p className="mt-3 text-xs text-destructive">{quoteQuery.error.message}</p>}
          </Step>

          <Step n={3} title="Bénéficiaire">
            <label htmlFor="withdraw-name" className="mb-2 block text-sm font-medium">Nom du bénéficiaire</label>
            <input id="withdraw-name" type="text" value={beneficiaryName} onChange={(event) => setBeneficiaryName(event.target.value)} placeholder="Nom complet" className={`${fieldClass} max-w-md`} />
            <label className="mb-2 mt-5 block text-sm font-medium">Numéro Mobile Money ({selectedCountry.phoneLength} chiffres)</label>
            <div className="flex max-w-md gap-2">
              <span className="flex h-12 shrink-0 items-center gap-1 rounded-sm border border-input bg-secondary px-3 text-sm text-muted-foreground">{selectedCountry.flag} {selectedCountry.phoneCode}</span>
              <input type="tel" inputMode="numeric" aria-label="Numéro Mobile Money" value={phone} onChange={(event) => setPhone(event.target.value.replace(/[^\d\s]/g, ''))} placeholder={selectedCountry.phoneExample}
                className={`${fieldClass} num ${phone.length === 0 ? '' : phoneCheck.isValid ? '!border-success' : '!border-destructive'}`} />
            </div>
            {phone.length > 0 && <p className={`mt-2 flex items-center gap-1 text-xs ${phoneCheck.isValid ? 'text-success' : 'text-destructive'}`}>
              {phoneCheck.isValid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {phoneCheck.isValid ? `Numéro valide · ${selectedCountry.phoneCode} ${phoneCheck.cleanedNumber}` : phoneCheck.error}
            </p>}
          </Step>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-md border border-border bg-card p-5">
            <p className="eyebrow">Récapitulatif</p>
            <div className="mt-3">
              <LedgerRow label="Montant brut" value={formatCurrency(numAmount)} />
              <LedgerRow label={`Frais ORACLYS (${WITHDRAWAL_CONFIG.feePercent}%)`} value={`−${formatCurrency(numAmount >= WITHDRAWAL_CONFIG.minAmount ? feeAmount : 0)}`} tone="neg" />
              <LedgerRow label="Montant envoyé à SasPay" value={formatCurrency(numAmount >= WITHDRAWAL_CONFIG.minAmount ? netAmount : 0)} />
              <LedgerRow label="Frais SasPay estimés (déduits)" value={quoteQuery.data ? `−${formatCurrency(quoteQuery.data.fee)}` : '—'} tone="neg" />
              <LedgerRow label="Vous recevrez environ" value={quoteQuery.isSuccess && quoteQuery.data?.feeChargeMode === 'DEDUCTED' ? formatCurrency(quoteQuery.data.recipientAmount) : '—'} strong />
            </div>
            <Button type="submit" disabled={isLoading || !canSubmit} className="btn-primary mt-5 w-full !py-3.5">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpCircle className="h-4 w-4" />}
              {isLoading ? 'Enregistrement…' : 'Confirmer le retrait'}
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">Le tarif final est confirmé par SasPay au moment du paiement. Mode de frais : DEDUCTED.</p>
          </div>
        </aside>
      </form>}
    </Workspace>
  );
};

export default Withdraw;
