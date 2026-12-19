import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { countries } from '@/lib/countries';
import { paymentErrorMessage } from '@/lib/payment-error';

type Coverage = {
  provider: 'saspay';
  connected: boolean;
  environment: 'production' | 'sandbox';
  maintenance: boolean;
  operators: Record<string, { canDeposit: boolean; payoutConfigured: boolean; canPayout: boolean }>;
};

export const previewOnly = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY === 'local-preview-no-backend';

export function useSasPayCoverage(enabled = true) {
  const query = useQuery({
    queryKey: ['saspay-coverage'],
    enabled: enabled && !previewOnly,
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<Coverage>('pawapay-check-availability');
      const message = 'Réseaux SasPay momentanément indisponibles.';
      if (error) throw new Error(await paymentErrorMessage(error, message));
      if (!data?.connected || data.provider !== 'saspay' || !data.operators || !data.environment) throw new Error(message);
      return data;
    },
  });
  const operators = query.isError ? undefined : query.data?.operators;
  const active = countries.filter(c =>
    c.operators.some(op => operators?.[op.code]?.canDeposit === true) &&
    c.operators.some(op => operators?.[op.code]?.payoutConfigured === true));
  return {
    ...query,
    registrationCountries: previewOnly ? countries : active,
    payoutCountries: countries.filter(c => c.operators.some(op => operators?.[op.code]?.payoutConfigured === true)),
    operators,
  };
}
