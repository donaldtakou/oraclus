import { countries, type Country } from '@/lib/countries';

export type OperatorAvailability = Record<string, {
  canDeposit: boolean;
  payoutConfigured: boolean;
  canPayout: boolean;
}>;

export type Coverage = {
  provider: 'saspay';
  connected: boolean;
  environment: 'production' | 'sandbox';
  maintenance: boolean;
  operators: OperatorAvailability;
};

export function confirmedCoverage(data?: Coverage | null) {
  return data?.connected === true && data.provider === 'saspay' && data.operators &&
    !Array.isArray(data.operators) && typeof data.operators === 'object' &&
    data.environment === 'production' && typeof data.maintenance === 'boolean' ? data : null;
}

export function paymentCoverage(operators?: OperatorAvailability) {
  const payoutCountries = countries.filter(country =>
    country.operators.some(op => operators?.[op.code]?.payoutConfigured === true));
  return {
    payoutCountries,
    paymentCountries: payoutCountries.filter(country =>
      country.operators.some(op => operators?.[op.code]?.canDeposit === true) &&
      country.operators.some(op => operators?.[op.code]?.payoutConfigured === true && operators[op.code].canPayout === true)),
  };
}

// A supported numbering plan alone cannot establish production payment coverage.
export function registrationChoices(confirmedPlans: string[], routes: Country[] = []) {
  return routes.filter(country => confirmedPlans.includes(country.code));
}
