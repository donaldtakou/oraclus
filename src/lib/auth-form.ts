export function passwordIssue(password: string) {
  if (password.length < 8) return 'Utilisez au moins 8 caractères.';
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) return 'Ajoutez des lettres et des chiffres.';
  const common = ['password', 'motdepasse', '12345678', 'azerty', 'qwerty', 'abc123', 'iloveyou', 'admin123'];
  if (common.some(word => password.toLowerCase().includes(word))) return 'Ce mot de passe est trop courant.';
  return null;
}

export function authMessage(error: Error, register: boolean) {
  const { status, code } = error as Error & { status?: number; code?: string };
  if (status === 429 || code?.startsWith('over_')) return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
  if (status === 0 || (status && status >= 500) || /network|fetch|timeout/i.test(error.message)) {
    return 'Connexion au serveur impossible. Vérifiez votre réseau et réessayez.';
  }
  if (register) {
    if (/^(Vérification du (parrainage|numéro)|Code de parrainage|Ce numéro|Ce format de numéro|Profil incomplet|Inscription non confirmée|Numéro de téléphone)/.test(error.message)) return error.message;
    if (code === 'signup_disabled') return 'Le serveur a suspendu les nouvelles inscriptions. Réessayez plus tard.';
    if (code === 'weak_password' || /weak|password should/i.test(error.message)) return 'Choisissez un mot de passe plus difficile à deviner.';
    return 'Inscription impossible pour le moment. Réessayez ou contactez le service client.';
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) return 'Numéro ou mot de passe incorrect.';
  return 'Impossible de vous connecter. Réessayez ou consultez l’aide.';
}

// Accept only local application paths saved by the route guards.
export function accountDestination(from?: { pathname?: string; search?: string }) {
  const path = from?.pathname;
  if (!path || !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(path) || /^\/(auth|r)(\/|$)/i.test(path)) return '/dashboard';
  return path + (from.search?.startsWith('?') ? from.search : '');
}
