import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Workspace, fieldClass } from '@/components/app/Workspace';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import BottomNavigation from '@/components/BottomNavigation';
import { useAuth } from '@/hooks/useAuth';
import { passwordIssue } from '@/lib/auth-form';

const fields = [
  ['current', 'Mot de passe actuel'],
  ['next', 'Nouveau mot de passe'],
  ['confirm', 'Confirmer le mot de passe'],
] as const;

export default function ChangePassword() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const current = String(form.get('current') ?? '');
    const next = String(form.get('next') ?? '');
    const issue = passwordIssue(next);
    if (issue) return setError(issue);
    if (current === next) return setError('Choisissez un mot de passe différent de l’ancien.');
    if (next !== form.get('confirm')) return setError('Les mots de passe ne correspondent pas.');
    if (!user?.email) return setError('Veuillez vous reconnecter pour modifier votre mot de passe.');
    setBusy(true);
    setError('');
    try {
      const verified = await supabase.auth.signInWithPassword({ email: user.email, password: current });
      if (verified.error || verified.data.user?.id !== user.id) {
        setError(verified.error?.code === 'invalid_credentials' ? 'Mot de passe actuel incorrect.' : 'Vérification impossible. Réessayez plus tard.');
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) {
        setError(error.code === 'weak_password' ? 'Choisissez un mot de passe plus difficile à deviner.' : 'Modification refusée. Vérifiez votre session et réessayez.');
        return;
      }
      toast.success('Mot de passe modifié.');
      navigate('/profile/security', { replace: true });
    } catch {
      setError('Impossible de joindre le serveur. Vérifiez votre connexion.');
    } finally { setBusy(false); }
  }

  return (
    <>
      <Workspace kicker="Paramètres" title="Modifier le mot de passe" intro="Choisissez un mot de passe unique pour votre compte ORACLYS.">
        <form onSubmit={submit} onChange={() => setError('')} className="max-w-lg">
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            {fields.map(([id, name]) => <div key={id}>
              <label htmlFor={id} className="mb-2 block text-sm font-semibold">{name}</label>
              <div className="relative">
                <input id={id} name={id} type={visible[id] ? 'text' : 'password'} autoComplete={id === 'current' ? 'current-password' : 'new-password'}
                  className={fieldClass + ' border-foreground/25 pr-12'} required />
                <button type="button" onClick={() => setVisible(v => ({ ...v, [id]: !v[id] }))} aria-label={(visible[id] ? 'Masquer ' : 'Afficher ') + name.toLowerCase()}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground">
                  {visible[id] ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {id === 'next' && <p className="mt-2 text-xs text-muted-foreground">Au moins 8 caractères, avec des lettres et des chiffres.</p>}
            </div>)}
            {error && <p role="alert" className="text-sm text-accent">{error}</p>}
            <button className="btn-primary min-h-12 w-full">{busy ? 'Vérification…' : 'Enregistrer le mot de passe'}</button>
          </fieldset>
        </form>
      </Workspace>
      <BottomNavigation />
    </>
  );
}
