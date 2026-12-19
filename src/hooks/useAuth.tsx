import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { buildSignInEmailCandidates } from '@/lib/signin-phone';
import { validateRegistrationPhone } from '@/lib/registration-phone';
import { toast } from 'sonner';

type Profile = Database['public']['Tables']['profiles']['Row'];
type AuthResult = Promise<{ error: Error | null }>;
interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  sessionError: boolean;
  signUp: (phone: string, password: string, fullName: string, countryCode: string, referralCode?: string) => AuthResult;
  signIn: (phone: string, password: string) => AuthResult;
  signOut: () => Promise<boolean>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const profileKey = (id?: string) => ['account-profile', id] as const;

async function readProfile(id: string, signal?: AbortSignal) {
  const query = supabase.from('profiles').select('*').eq('user_id', id);
  if (signal) query.abortSignal(signal);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [creating, setCreating] = useState(false);
  const user = session?.user ?? null;
  const id = user?.id;

  useEffect(() => {
    let active = true;
    let eventReceived = false;
    const timer = window.setTimeout(() => {
      if (!eventReceived) { setSessionError(true); setLoading(false); }
    }, 15000);
    // Never await another Supabase call inside an auth callback.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, next) => {
      if (!active) return;
      eventReceived = true;
      window.clearTimeout(timer);
      setSession(next);
      setSessionError(false);
      setLoading(false);
    });
    return () => { active = false; window.clearTimeout(timer); subscription.unsubscribe(); };
  }, []);

  const account = useQuery({
    queryKey: profileKey(id),
    enabled: !!id && !creating,
    queryFn: async ({ signal }) => {
      const row = await readProfile(id!, signal);
      if (!row) throw new Error('Profil introuvable');
      return row;
    },
    retry: 1,
    gcTime: 0,
  });
  const refreshProfile = async () => {
    if (id) await account.refetch();
  };

  useEffect(() => {
    if (!id || creating) return;
    const channel = supabase.channel('profile-' + id).on('postgres_changes', {
      event: '*', schema: 'public', table: 'profiles', filter: 'user_id=eq.' + id,
    }, () => { void cache.invalidateQueries({ queryKey: profileKey(id) }); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, cache, creating]);

  const signUp = async (phone: string, password: string, fullName: string, countryCode: string, referralCode?: string) => {
    const check = validateRegistrationPhone(phone, countryCode);
    if (check.isValid === false) return { error: new Error(check.error) };
    // Check the deployed plan before creating an identity. This RPC only validates format.
    const validation = await supabase.rpc('registration_phone_is_valid', {
      p_country: countryCode, p_national: check.nationalNumber,
    });
    if (validation.error || validation.data == null) {
      return { error: new Error('Vérification du numéro indisponible. Réessayez dans quelques instants.') };
    }
    if (!validation.data) {
      return { error: new Error('Ce format de numéro n’est pas encore accepté par le serveur pour ce pays. Vérifiez le pays ou contactez l’assistance.') };
    }
    const email = check.msisdn + '@puzzle.io';
    const referral = referralCode?.trim().toUpperCase();
    let referredBy: string | null = null;
    if (referral) {
      const { data, error } = await supabase.rpc('get_referrer_id_by_code', { p_referral_code: referral });
      if (error) return { error: new Error('Vérification du parrainage impossible. Réessayez.') };
      if (!data) return { error: new Error('Code de parrainage invalide.') };
      referredBy = data;
    }

    const metadata = { full_name: fullName.trim(), phone_number: check.nationalNumber, country_code: countryCode };
    setCreating(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: window.location.origin, data: metadata },
      });
      let signedIn = data.session;
      if (error) {
        if (error.code !== 'user_already_exists' && !/already registered|already_exists/i.test(error.message)) {
          return { error };
        }
        // Preserve recovery for legacy accounts whose first profile insert failed.
        const login = await supabase.auth.signInWithPassword({ email, password });
        if (login.error) return { error: new Error('Ce numéro est déjà enregistré. Connectez-vous à votre compte.') };
        signedIn = login.data.session;
      }
      if (!signedIn) return { error: new Error('Inscription non confirmée. Contactez le service client avant de réessayer.') };
      const owner = signedIn.user.id;
      // Some projects create the profile in a trigger. Never overwrite an existing profile.
      try {
        let profile = await readProfile(owner);
        if (!profile) {
          const inserted = await supabase.from('profiles').insert({
            ...metadata, user_id: owner, referred_by: referredBy, balance: 0,
          });
          if (inserted.error && inserted.error.code !== '23505') throw inserted.error;
          profile = await readProfile(owner);
        }
        if (!profile) throw new Error('Profil introuvable');
        cache.setQueryData(profileKey(owner), profile);
        return { error: null };
      } catch {
        // Let the same credentials resume setup instead of redirecting to a missing profile.
        await supabase.auth.signOut({ scope: 'local' });
        return { error: new Error('Profil incomplet. Réessayez l’inscription avec le même numéro et le même mot de passe pour la terminer.') };
      }
    } finally {
      setCreating(false);
    }
  };

  const signIn = async (phone: string, password: string) => {
    let lastError: Error | null = null;
    for (const email of buildSignInEmailCandidates(phone.trim())) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) return { error: null };
      lastError = error;
      // Other dial codes cannot resolve network failures, server errors or throttling.
      if (error.code !== 'invalid_credentials' && !/invalid login credentials/i.test(error.message)) break;
    }
    return { error: lastError };
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      cache.removeQueries({ queryKey: profileKey(id) });
      return true;
    } catch {
      toast.error('Déconnexion impossible. Vérifiez votre connexion et réessayez.');
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{
      user, session, loading, sessionError, profile: account.data ?? null,
      profileLoading: creating || (!!id && !account.data && account.isFetching),
      signUp, signIn, signOut, refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
