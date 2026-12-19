import { useState } from 'react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace, LedgerRow } from '@/components/app/Workspace';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

const nf = new Intl.NumberFormat('fr-FR');
const RULES = [
  ['Usage unique', "Chaque code ne peut être utilisé qu'une seule fois par compte."],
  ['Publication', 'Un nouveau code est publié dans le groupe chaque soir à partir de 21 h. Il est valable jusqu\'à minuit, pour les 100 premières personnes.'],
  ['Montant', 'Le bonus est une surprise de 100 à 700 FCFA. Il sert à acheter des équipements et ne peut pas être retiré.'],
  ['Fraude', 'Toute tentative de fraude entraîne le blocage du compte.'],
];

const Redeem = () => {
  const { profile, refreshProfile } = useAuth();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [last, setLast] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) { toast.error('Veuillez saisir un code'); return; }
    setLoading(true);
    const { data, error } = await supabase.rpc('redeem_gift_code', { p_code: code.trim() });
    setLoading(false);
    if (error) { toast.error(error.message || "Ce code n'est pas valide ou a expiré"); return; }
    const amount = Number((data as { amount?: number } | null)?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Crédit non confirmé. Consultez vos codes utilisés avant de réessayer.');
      return;
    }
    toast.success(`Surprise ! ${amount.toLocaleString('fr-FR')} FCFA ajoutés à votre solde`);
    setLast(amount);
    setCode('');
    refreshProfile?.();
  };

  const gift = Number(profile?.gift_balance || 0);

  return (
    <>
      <Workspace kicker="Codes cadeaux" title="Échanger un code" intro="Saisissez le code du soir pour recevoir un bonus utilisable sur vos achats d'équipement.">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
          <form onSubmit={handleSubmit}>
            <label htmlFor="code" className="text-sm font-semibold">Code de récompense</label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="EX. ORX-2100" autoComplete="off"
              className="num mt-3 h-16 w-full rounded-sm border border-input bg-card px-5 font-display text-2xl font-semibold tracking-[0.2em] placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/60 focus:border-foreground/60 focus:outline-none" />
            <button type="submit" disabled={loading} className="mt-4 h-12 w-full rounded-sm bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 sm:w-auto sm:px-10">
              {loading ? 'Vérification…' : 'Échanger maintenant'}
            </button>
            {last !== null && <p className="mt-4 text-sm text-success">Dernier code : +{nf.format(last)} FCFA crédités.</p>}

            <h2 className="mt-12 font-display text-lg font-semibold">Règles d'échange</h2>
            <dl className="mt-4 divide-y divide-border border-y border-border">
              {RULES.map(([k, v], i) => (
                <div key={k} className="grid grid-cols-[32px_120px_1fr] gap-3 py-4 text-sm max-sm:grid-cols-[32px_1fr]">
                  <span className="num text-muted-foreground">0{i + 1}</span>
                  <dt className="font-semibold">{k}</dt>
                  <dd className="text-muted-foreground max-sm:col-start-2">{v}</dd>
                </div>
              ))}
            </dl>
          </form>

          <aside className="h-fit rounded-sm border border-border bg-card p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Bonus cadeau disponible</p>
            <p className="num mt-2 font-display text-3xl font-bold">{nf.format(gift)} <span className="text-base font-medium text-muted-foreground">FCFA</span></p>
            <div className="mt-4 border-t border-border pt-2">
              <LedgerRow label="Utilisable pour" value="Équipements" />
              <LedgerRow label="Retirable" value="Non" />
              <LedgerRow label="Horaire du code" value="21 h – minuit" />
            </div>
            <Link to="/coupons" className="mt-4 block text-sm font-semibold text-primary hover:underline">Voir mes codes utilisés →</Link>
          </aside>
        </div>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default Redeem;
