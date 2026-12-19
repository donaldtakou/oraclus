import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const role = useQuery({
    queryKey: ['admin-access', user?.id],
    enabled: !!user,
    retry: 1,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_admin');
      if (error) throw error;
      return data === true;
    },
  });
  if (loading || role.isLoading) return <p role="status" className="grid min-h-screen place-items-center">Vérification des accès…</p>;
  if (!user) return <Navigate to="/auth?mode=login" state={{ from: location }} replace />;
  if (role.isError) return (
    <main className="mx-auto max-w-lg space-y-4 px-5 py-16">
      <h1 className="text-xl">Vérification des accès impossible</h1>
      <button className="btn-primary" onClick={() => void role.refetch()}>Réessayer</button>
      <Link to="/dashboard" className="ml-4 text-sm underline">Retour au compte</Link>
    </main>
  );
  return role.data ? <>{children}</> : <Navigate to="/dashboard" replace />;
}
