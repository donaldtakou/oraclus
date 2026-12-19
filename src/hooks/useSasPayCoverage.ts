import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { confirmedCoverage, paymentCoverage, registrationChoices, type Coverage } from '@/lib/payment-coverage';
import { paymentErrorMessage } from '@/lib/payment-error';

export const previewOnly = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY === 'local-preview-no-backend';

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
      const message = 'Réseaux SasPay momentanément indisponibles.';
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

export function useRegistrationCountries(enabled: boolean) {
  const coverage = useSasPayCoverage(enabled);
  const plans = useQuery({
    queryKey: ['registration-plan-check', coverage.paymentCountries.map(c => [c.code, c.phoneExample])],
    enabled: enabled && coverage.paymentCountries.length > 0,
    staleTime: 30 * 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      // Public plan examples only. The actual number is checked separately at submit.
      const confirmed = await Promise.all(coverage.paymentCountries.map(async country => {
        const result = await supabase.rpc('registration_phone_is_valid', {
          p_country: country.code, p_national: country.phoneExample,
        }).abortSignal(signal);
        return !result.error && result.data === true ? country.code : null;
      }));
      return confirmed.filter((code): code is string => code !== null);
    },
  });
  return {
    choices: registrationChoices(plans.isSuccess && !plans.isPaused ? plans.data : [], coverage.paymentCountries),
    unavailable: previewOnly || plans.isError || plans.isPaused || coverage.isError || coverage.data?.maintenance === true || coverage.isPaused,
    checking: plans.isLoading || coverage.isLoading,
    retry: () => coverage.paymentCountries.length ? Promise.all([plans.refetch(), coverage.refetch()]) : coverage.refetch(),
  };
}
