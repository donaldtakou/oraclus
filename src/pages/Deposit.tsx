import { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getCountryByCode, validatePhoneNumber } from '@/lib/countries';
import { formatCurrency } from '@/lib/plans';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Workspace, Step, LedgerRow, fieldClass, Segmented } from '@/components/app/Workspace';
import { paymentErrorBody, paymentErrorMessage } from '@/lib/payment-error';
import { Button } from '@/components/ui/button';
import DepositNotice from '@/components/DepositNotice';
import { DEPOSIT_MIN } from '@/lib/userLevels';
import { useSasPayCoverage } from '@/hooks/useSasPayCoverage';

const quickAmounts = [2000, 3500, 7000, 12000, 35000, 70000];
const MAX_DEPOSIT = 500000;

const Deposit = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const selectedCountry = getCountryByCode(profile?.country_code);
  const numAmount = Number(amount) || 0;
  const phoneValidation = useMemo(() => phone ? validatePhoneNumber(phone, selectedCountry) : null, [phone, selectedCountry]);
  const coverage = useSasPayCoverage(!!selectedCountry);
  const countryAvailable = coverage.paymentCountries.some(country => country.code === selectedCountry?.code);
  const countryUnavailableReason = !profile ? 'Chargement du profil…' : coverage.isLoading ? 'Vérification des réseaux…' :
    coverage.error?.message || 'Les dépôts SasPay sont indisponibles pour le pays de ce compte.';

  const canSubmit = countryAvailable && Number.isSafeInteger(numAmount) && numAmount >= DEPOSIT_MIN && numAmount <= MAX_DEPOSIT && !!phoneValidation?.isValid;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    if (!selectedCountry || !countryAvailable) { toast.error(countryUnavailableReason); return; }
    if (numAmount < DEPOSIT_MIN || numAmount > MAX_DEPOSIT) { toast.error(`Le montant doit être compris entre ${formatCurrency(DEPOSIT_MIN)} et ${formatCurrency(MAX_DEPOSIT)}.`); return; }
    if (!phoneValidation?.isValid) { toast.error(phoneValidation?.error || 'Numéro invalide'); return; }

    inFlight.current = true;
    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { toast.error('Veuillez vous connecter.'); return; }
      const { data, error } = await supabase.functions.invoke('saspay-deposit', {
        body: { requestId, amount: numAmount, phoneNumber: phoneValidation.formattedMSISDN, countryCode: selectedCountry.code },
      });
      if (error || data?.error) {
        const failure = data ?? await paymentErrorBody(error);
        if (failure.status === 'failed' && failure.depositId === requestId) setRequestId(crypto.randomUUID());
        toast.error(data?.error || await paymentErrorMessage(error, 'Connexion impossible. Vérifiez votre réseau et réessayez.'));
        return;
      }
      if (data?.success && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (data?.success && data.depositId) {
        navigate(`/deposit/status?id=${data.depositId}&amount=${numAmount}&provider=saspay`);
        return;
      }
      toast.error('Réponse SasPay invalide. Consultez votre historique avant de réessayer.');
    } catch (error) {
      console.error('SasPay deposit error:', error);
      toast.error(await paymentErrorMessage(error, 'Connexion impossible. Ne relancez pas le dépôt avant de vérifier son statut.'));
    } finally {
      inFlight.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Workspace kicker="Portefeuille" title="Effectuer un dépôt" intro="Le solde est crédité après confirmation du paiement. Vérifiez les conditions de retrait avant tout dépôt.">
      <p className="mb-5 border-l-2 border-primary pl-3 text-sm leading-relaxed">
        <strong>Le remboursement du dépôt n’est pas garanti.</strong>{' '}
        <a href="#deposit-terms" className="font-medium text-accent underline">Lire les frais, les limites et les risques</a>
      </p>
      {!selectedCountry || !countryAvailable ? (
        <div className="rounded-md border border-border bg-card p-6">
          <p className="font-medium">Dépôt Mobile Money {selectedCountry?.name}</p>
          <p className="mt-2 text-sm text-muted-foreground">{countryUnavailableReason}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
          <div>
            <Step n={1} title="Montant" hint={`Minimum ${DEPOSIT_MIN.toLocaleString('fr-FR')} FCFA · maximum ${MAX_DEPOSIT.toLocaleString('fr-FR')} FCFA`}>
              <Segmented options={quickAmounts} value={amount} onChange={setAmount} format={(value) => value.toLocaleString('fr-FR')} />
              <label htmlFor="deposit-amount" className="mb-2 mt-5 block text-sm font-medium">Autre montant</label>
              <div className="relative max-w-xs">
                <input id="deposit-amount" type="number" inputMode="numeric" min={DEPOSIT_MIN} max={MAX_DEPOSIT} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" className={`${fieldClass} num pr-16`} />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">FCFA</span>
              </div>
            </Step>

            <Step n={2} title="Numéro Mobile Money">
              <div className="flex max-w-md gap-2">
                <span className="flex h-12 shrink-0 items-center gap-1 rounded-sm border border-input bg-secondary px-3 text-sm text-muted-foreground">{selectedCountry.flag} {selectedCountry.phoneCode}</span>
                <input type="tel" inputMode="numeric" aria-label="Numéro Mobile Money" value={phone} onChange={(event) => setPhone(event.target.value.replace(/[^\d\s]/g, ''))} placeholder={selectedCountry.phoneExample} maxLength={15}
                  className={`${fieldClass} num ${!phoneValidation ? '' : phoneValidation.isValid ? '!border-success' : '!border-destructive'}`} />
              </div>
              {phoneValidation && (
                <p className={`mt-2 flex items-center gap-1 text-xs ${phoneValidation.isValid ? 'text-success' : 'text-destructive'}`}>
                  {phoneValidation.isValid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                  {phoneValidation.isValid ? `Format valide · ${selectedCountry.phoneCode} ${phoneValidation.cleanedNumber}` : phoneValidation.error}
                </p>
              )}
            </Step>
          </div>

          <aside className="lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-md border border-border bg-card p-5">
              <p className="eyebrow">Récapitulatif</p>
              <div className="mt-3">
                <LedgerRow label="Solde actuel" value={formatCurrency(Number(profile?.balance || 0))} />
                <LedgerRow label="Paiement" value="SasPay · Mobile Money" />
                <LedgerRow label="Montant de la recharge" value={formatCurrency(numAmount)} strong />
              </div>
              <Button type="submit" aria-describedby="deposit-funding" disabled={isSubmitting || !canSubmit} className="btn-primary mt-5 h-auto w-full !py-3.5">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                {isSubmitting ? 'Ouverture de SasPay…' : 'Continuer vers SasPay'}
              </Button>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">Un dépôt ne garantit aucun revenu. <a href="#deposit-terms" className="underline">Consulter les conditions</a></p>
            </div>
          </aside>
        </form>
      )}
      <div className="mt-6"><DepositNotice /></div>
    </Workspace>
  );
};

export default Deposit;
