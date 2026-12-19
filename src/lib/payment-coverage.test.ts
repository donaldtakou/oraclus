import { describe, expect, it } from 'vitest';
import { confirmedCoverage, paymentCoverage, registrationChoices, type Coverage } from './payment-coverage';

describe('SasPay country selection', () => {
  const routes = paymentCoverage({
    MTN_MOMO_CMR: { canDeposit: true, payoutConfigured: false, canPayout: false },
    ORANGE_CMR: { canDeposit: false, payoutConfigured: true, canPayout: false },
    MTN_MOMO_BEN: { canDeposit: true, payoutConfigured: false, canPayout: false },
    WAVE_SEN: { canDeposit: false, payoutConfigured: true, canPayout: true },
    MOOV_TGO: { canDeposit: true, payoutConfigured: true, canPayout: true },
    MOOV_GAB: { canDeposit: true, payoutConfigured: true, canPayout: true },
  });
  it('excludes paused, one-way and unsupported routes while preserving configured payouts for existing accounts', () => {
    expect(routes.paymentCountries.map(c => c.code)).toEqual(['TG']);
    expect(routes.payoutCountries.map(c => c.code)).toEqual(['CM', 'SN', 'TG']);
    expect(registrationChoices(['TG'], routes.paymentCountries).map(c => c.code)).toEqual(['TG']);
    expect(registrationChoices(['CM'], routes.paymentCountries)).toEqual([]);
    expect(registrationChoices([], routes.paymentCountries)).toEqual([]);
  });
  it('never makes a payment route available from an outage or an empty result', () => {
    expect(paymentCoverage(undefined)).toEqual({ paymentCountries: [], payoutCountries: [] });
    expect(registrationChoices([], [])).toEqual([]);
    expect(registrationChoices([], undefined)).toEqual([]);
    expect(registrationChoices(['ML', 'NE', 'TG'], undefined)).toEqual([]);
  });
  it('requires an explicit production connection and known maintenance status', () => {
    const live: Coverage = { provider: 'saspay', connected: true, environment: 'production', maintenance: false, operators: {} };
    expect(confirmedCoverage(live)).toBe(live);
    expect(confirmedCoverage({ ...live, connected: false })).toBeNull();
    expect(confirmedCoverage({ ...live, environment: 'sandbox' })).toBeNull();
    expect(confirmedCoverage({ ...live, maintenance: undefined })).toBeNull();
    expect(confirmedCoverage(null)).toBeNull();
  });
});
