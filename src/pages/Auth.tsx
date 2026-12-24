import { useEffect, useState, type FormEvent } from 'react';
import { previewOnly } from '@/lib/preview';
import { ArrowLeft, ArrowRight, CircleCheck, CircleHelp, Eye, EyeOff, LockKeyhole, Phone, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useRegistrationCountries } from '@/hooks/useRegistrationCountries';
import { detectRegistrationCountry as detectCountry } from '@/lib/registration-countries';
import { useAuth } from '@/hooks/useAuth';
import { accountDestination, authMessage, passwordIssue } from '@/lib/auth-form';
import Logo from '@/components/Logo';
import { photos } from '@/lib/photos';
import { validateRegistrationPhone } from '@/lib/registration-phone';

const field = 'flex min-h-12 items-center gap-3 rounded-md border border-foreground/25 bg-card px-3.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary';
const input = 'h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/80';
const label = 'mb-2 block text-sm font-semibold';

function PasswordField({ confirm = false, register }: { confirm?: boolean; register: boolean }) {
  const [show, setShow] = useState(false);
  const id = confirm ? 'confirmation' : 'password';
  const name = confirm ? 'Confirmer le mot de passe' : 'Mot de passe';
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <label htmlFor={id} className={label}>{name}</label>
        {!register && <Link to="/help?topic=password" className="mb-2 text-sm font-medium text-accent hover:underline">Mot de passe oublié ?</Link>}
      </div>
      <div className={field}>
        <LockKeyhole aria-hidden className="h-[18px] w-[18px] text-muted-foreground" />
        <input id={id} name={id} type={show ? 'text' : 'password'} className={input} required
          autoComplete={register ? 'new-password' : 'current-password'}
          aria-describedby={register && !confirm ? 'password-hint' : undefined}
          placeholder={confirm ? 'Répétez le mot de passe' : register ? 'Créez un mot de passe' : 'Votre mot de passe'} />
        <button type="button" aria-label={(show ? 'Masquer ' : 'Afficher ') + (confirm ? 'la confirmation' : 'le mot de passe')}
          className="-mr-3 grid h-11 w-11 place-items-center text-muted-foreground hover:text-foreground" onClick={() => setShow(!show)}>
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {register && !confirm && <p id="password-hint" className="mt-1.5 text-xs text-muted-foreground">Au moins 8 caractères, avec des lettres et des chiffres.</p>}
    </div>
  );
}

export default function Auth() {
  const { user, signIn, signUp, loading, sessionError } = useAuth();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const invite = (params.get('invite') || params.get('ref') || params.get('code') || '').trim().toUpperCase();
  const register = params.get('mode') === 'register' || (!!invite && params.get('mode') !== 'login');
  const [phone, setPhone] = useState('');
  const [referral, setReferral] = useState(invite);
  const [chosenCountry, setChosenCountry] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { choices, retry, checking } = useRegistrationCountries(register && !user);
  const country = chosenCountry ? choices.find(c => c.code === chosenCountry) : detectCountry(choices);
  const check = register && country && phone.trim() ? validateRegistrationPhone(phone, country.code) : null;
  const [phoneTouched, setPhoneTouched] = useState(false);
  const phoneError = phoneTouched && check?.isValid === false ? check.error : null;

  useEffect(() => {
    setError('');
    setReferral(invite);
    setPhoneTouched(false);
  }, [invite, register]);

  useEffect(() => {
    if (user && !loading && !submitting) {
      navigate(accountDestination(location.state?.from), { replace: true });
    }
  }, [user, loading, submitting, location.state, navigate]);

  function switchMode(mode: 'register' | 'login') {
    const next = new URLSearchParams(params);
    next.set('mode', mode);
    setParams(next, { replace: true, state: location.state });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || previewOnly || sessionError) return;
    const values = new FormData(event.currentTarget);
    const password = String(values.get('password') ?? '');
    if (!phone.trim()) { setError('Saisissez votre numéro de téléphone.'); return; }
    if (register) {
      if (checking || !country) { setError('Vérifiez votre pays de résidence.'); return; }
      if (!check?.isValid) { setPhoneTouched(true); document.getElementById('auth-phone')?.focus(); return; }
      const issue = passwordIssue(password);
      if (issue) { setError(issue); return; }
      if (password !== values.get('confirmation')) { setError('Les mots de passe ne correspondent pas.'); return; }
    }
    setSubmitting(true);
    setError('');
    try {
      const result = register
        ? await signUp(phone, password, check?.isValid ? check.nationalNumber : phone, country.code, referral)
        : await signIn(phone, password);
      if (result.error) setError(authMessage(result.error, register));
    } catch {
      setError('Le serveur ne répond pas. Vérifiez votre connexion et réessayez.');
    } finally { setSubmitting(false); }
  }

  return (
    <main className="min-h-dvh bg-background lg:grid lg:grid-cols-[minmax(520px,1fr)_1fr]">
      <div className="flex min-h-dvh flex-col px-5 sm:px-10 lg:px-12">
        <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border">
          <Link to="/" aria-label="Accueil ORACLYS"><Logo size="sm" /></Link>
          <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground" to="/"><ArrowLeft size={16} />Accueil</Link>
        </header>
        <section className="mx-auto flex w-full max-w-[448px] flex-1 flex-col justify-center py-6">
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">{register ? 'Créer un compte' : 'Mon espace'}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {register ? 'Votre numéro de mobile servira à vous connecter. L’inscription ne garantit ni la disponibilité des paiements ni un revenu.' : 'Connectez-vous avec votre numéro de téléphone.'}
          </p>
          <div className="mb-5 mt-3 grid grid-cols-2 border-b border-border">
            {(['login', 'register'] as const).map(mode => {
              const active = register === (mode === 'register');
              return <button key={mode} type="button" disabled={submitting} aria-pressed={active} onClick={() => switchMode(mode)}
                className={`-mb-px min-h-12 border-b-2 text-sm font-semibold ${active ? 'border-primary text-accent' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
                {mode === 'login' ? 'Connexion' : 'Inscription'}
              </button>;
            })}
          </div>
          {loading ? <p role="status">Vérification de la session…</p> : sessionError ? (
            <div role="alert"><p>Impossible de vérifier votre session.</p><button className="btn-ghost mt-4" onClick={() => window.location.reload()}>Recharger</button></div>
          ) : register && !choices.length && checking ? (
            <p role="status" className="text-sm">Vérification des formats de numéro acceptés…</p>
          ) : register && !choices.length ? (
            <div role="alert">
              <p className="text-sm leading-relaxed">{previewOnly ? 'Cet aperçu ne permet pas de créer un compte.' : 'Impossible de vérifier les formats de numéro acceptés pour l’inscription. Les comptes existants restent accessibles.'}</p>
              {invite && <p className="mt-2 text-xs">Votre invitation est conservée dans ce lien.</p>}
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={() => void retry()} className="btn-ghost">Réessayer</button>
                <button type="button" onClick={() => switchMode('login')} className="btn-primary">Se connecter</button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} onChange={() => setError('')} aria-busy={submitting}>
              <fieldset disabled={submitting || previewOnly} className="min-w-0 space-y-4">
                {previewOnly && <p role="status" className="text-sm">Aperçu local. Configurez Supabase pour accéder à votre compte.</p>}
                {register && <div>
                  <label htmlFor="auth-country" className={label}>Pays de résidence</label>
                  <select id="auth-country" required className="h-12 w-full rounded-md border border-foreground/25 bg-card px-3 text-base" value={country?.code ?? ''}
                    onChange={event => { setChosenCountry(event.target.value); setPhoneTouched(false); }}>
                    {!country && <option disabled value="">Sélectionnez un pays disponible</option>}
                    {choices.map(c => <option key={c.code} value={c.code}>{c.name} ({c.phoneCode})</option>)}
                  </select>
                </div>}
                <div>
                  <label htmlFor="auth-phone" className={label}>Numéro de téléphone</label>
                  <div className={field}>
                    <Phone aria-hidden className="h-[18px] w-[18px] text-muted-foreground" />
                    {register && country && !/^(\+|00)/.test(phone.trim()) && <span className="border-r border-border pr-3 text-sm font-semibold">{country.phoneCode}</span>}
                    <input id="auth-phone" type="tel" name="phone" autoComplete={register ? 'tel-national' : 'username'} value={phone}
                      onBlur={() => setPhoneTouched(true)} onChange={event => {
                        if (register && country) setChosenCountry(country.code);
                        setPhone(event.target.value);
                      }} className={input} placeholder={register ? country?.phoneExample : 'Numéro local ou international'}
                      required aria-invalid={!!phoneError} aria-describedby={phoneError ? 'phone-error' : undefined} />
                    {check?.isValid && <CircleCheck size={18} className="text-success" aria-label="Format valide" />}
                  </div>
                  {phoneError && <p id="phone-error" className="mt-2 text-sm text-accent">{phoneError}</p>}
                </div>
                <PasswordField key={register ? 'new' : 'existing'} register={register} />
                {register && <>
                  <PasswordField register confirm />
                  <details open={!!invite}>
                    <summary className="cursor-pointer py-1 text-sm font-medium">Code de parrainage <span className="font-normal text-muted-foreground">(facultatif)</span></summary>
                    <label className="sr-only" htmlFor="auth-referral">Code de parrainage</label>
                    <div className={field}>
                      <Ticket aria-hidden size={18} className="text-muted-foreground" />
                      <input id="auth-referral" value={referral} onChange={event => setReferral(event.target.value.toUpperCase())}
                        autoComplete="off" className={input} placeholder="Votre code d’invitation" />
                    </div>
                  </details>
                </>}
                {error && <p role="alert" className="border-l-2 border-primary pl-3 text-sm text-accent">{error}</p>}
                <button type="submit" disabled={register && checking} className="btn-primary min-h-[50px] w-full gap-2 text-base">
                  {submitting ? 'Veuillez patienter…' : register && checking ? 'Vérification des pays…' : register ? 'Créer mon compte' : 'Se connecter'}
                  {!submitting && <ArrowRight size={18} />}
                </button>

              </fieldset>
            </form>
          )}
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-5 text-sm text-muted-foreground">
          <Link className="inline-flex items-center gap-2 hover:underline" to="/help"><CircleHelp size={16} />Besoin d’aide ?</Link>
          <Link className="hover:underline" to="/privacy">Confidentialité</Link>
        </footer>
      </div>
      <figure className="relative hidden lg:block">
        <img src={photos.skyline.src} alt={photos.skyline.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      </figure>
    </main>
  );
}
