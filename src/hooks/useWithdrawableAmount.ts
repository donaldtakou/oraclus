import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

// Lifetime earnings and local exercise points never determine the withdrawal limit.
export function useWithdrawableAmount() {
  const { user, profile } = useAuth();
  const owner = user?.id;
  const query = useQuery({
    queryKey: ['withdrawable-amount', owner, profile?.balance, profile?.gift_balance, profile?.updated_at],
    enabled: !!owner && profile?.user_id === owner,
    gcTime: 0,
    refetchOnWindowFocus: 'always',
    refetchInterval: 30_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!owner || profile?.user_id !== owner) throw new Error('Compte indisponible.');
      const { data, error } = await supabase.rpc('get_withdrawable_amount', { p_user_id: owner }).abortSignal(signal);
      if (error || typeof data !== 'number' || !Number.isFinite(data) || data < 0 || data > Number(profile.balance)) {
        throw new Error('Montant retirable indisponible.');
      }
      return data;
    },
  });
  return {
    amount: query.isSuccess && !query.isPaused && !!owner && profile?.user_id === owner ? query.data : null,
    loading: query.isLoading,
    retry: () => void query.refetch(),
  };
}
