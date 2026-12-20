import { previewOnly } from '@/lib/preview';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { confirmedCoverage, paymentCoverage, type Coverage } from '@/lib/payment-coverage';
import { paymentErrorMessage } from '@/lib/payment-error';

export function useSasPayCoverage(enabled = true) {
  const query = useQuery({
    queryKey: ['saspay-coverage'],
    enabled: enabled && !previewOnly,
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<Coverage>('pawapay-check-availability', { timeout: 6000 });
      const message = 'ORACLYS ne peut pas vérifier les réseaux de paiement pour le moment.';
      if (error) throw new Error(await paymentErrorMessage(error, message));
      const confirmed = confirmedCoverage(data);
      if (!confirmed) throw new Error(message);
      return confirmed;
    },
  });
  const operators = query.isSuccess && !query.isPaused ? query.data?.operators : undefined;
  const coverage = paymentCoverage(operators);
  return {
    ...query, ...coverage, operators,
    paymentCountries: query.data?.maintenance === false ? coverage.paymentCountries : [],
  };
}
