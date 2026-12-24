import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { registrationCountries as countries } from '@/lib/registration-countries';
import additionalPlans from '@/lib/registration-additional-plans.json';
import { previewOnly } from '@/lib/preview';

// Account eligibility depends on the numbering plan. It never authorizes a payment.
export function useRegistrationCountries(enabled: boolean) {
  const plans = useQuery({
    queryKey: ['registration-plan-check-v2', countries.map(c => [c.code, c.phoneExample])],
    enabled: enabled && !previewOnly,
    staleTime: 30 * 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      // Only public examples are used here. signUp checks the actual number separately.
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener('abort', abort, { once: true });
      const timer = setTimeout(abort, 8000);
      try {
        const results = await Promise.allSettled(countries.map(async country => {
          const result = await supabase.rpc('registration_phone_is_valid', {
            p_country: country.code, p_national: country.phoneExample,
          }).abortSignal(controller.signal);
          return !result.error && result.data === true;
        }));
        return countries.filter((country, i) => {
          // Keep the requested registration choices visible even before server activation.
          // signUp still validates the actual number on the server before creating an account.
          if (Object.prototype.hasOwnProperty.call(additionalPlans, country.code)) return true;
          const result = results[i];
          return result.status === 'fulfilled' && result.value;
        });
      } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
      }
    },
  });
  return {
    choices: plans.isSuccess && !plans.isPaused ? plans.data : [],
    checking: plans.isLoading,
    retry: plans.refetch,
  };
}
