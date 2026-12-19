import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import Logo from '@/components/Logo';

export default function NotFound() {
  const { user } = useAuth();
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-lg">
        <Logo size="sm" />
        <p className="eyebrow mt-12 text-accent">Erreur 404</p>
        <h1 className="mt-2 text-3xl font-bold">Page introuvable</h1>
        <p className="my-5 text-muted-foreground">Vérifiez l’adresse ou revenez à l’accueil pour continuer.</p>
        <div className="flex flex-wrap gap-3">
          <Link to={user ? '/dashboard' : '/'} className="btn-primary">Retour à l’accueil</Link>
          <Link to="/help" className="btn-ghost">Service client</Link>
        </div>
      </div>
    </main>
  );
}
