import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, profile, profileLoading, refreshProfile, signOut } = useAuth();
  const location = useLocation();

  if (loading || profileLoading) {
    return <div role="status" className="grid min-h-screen place-items-center text-sm text-muted-foreground">Chargement du compte…</div>;
  }
  if (!user) return <Navigate to="/auth?mode=login" state={{ from: location }} replace />;
  if (!profile) {
    return (
      <main className="grid min-h-screen place-items-center px-5">
        <div className="max-w-md border-t-2 border-primary py-6">
          <h1 className="text-2xl">Profil indisponible</h1>
          <p role="alert" className="my-4 text-sm leading-relaxed text-muted-foreground">Votre session est ouverte, mais nous n’avons pas pu charger votre profil. Réessayez avant d’effectuer une opération.</p>
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary" onClick={refreshProfile}>Réessayer</button>
            <Link className="btn-ghost" to="/help">Obtenir de l’aide</Link>
          </div>
          <button className="mt-5 text-sm underline" onClick={() => void signOut()}>Se déconnecter</button>
        </div>
      </main>
    );
  }
  return <>{children}</>;
}
