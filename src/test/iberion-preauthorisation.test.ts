import { describe, expect, it } from 'vitest';
import { getCountryByCode } from '@/lib/countries';
import { hasPaymentPreAuthorisation, requiresPaymentPreAuthorisation, supportsPayment } from '../../supabase/functions/_shared/payment-rules';

describe('Provider update of 10 December', () => {
  it('requires a nonempty SMS code for ORANGE_BFA only', () => {
    expect(requiresPaymentPreAuthorisation('ORANGE_BFA')).toBe(true);
    expect(hasPaymentPreAuthorisation('ORANGE_BFA', ' ')).toBe(false);
    expect(hasPaymentPreAuthorisation('ORANGE_BFA', '123456')).toBe(true);
    expect(hasPaymentPreAuthorisation('MOOV_BFA')).toBe(true);
    expect(hasPaymentPreAuthorisation('ORANGE_CMR')).toBe(true);
  });
  it('keeps historic Gabon codes out of the active selector', () => {
    expect(getCountryByCode('GA')).toBeUndefined();
    expect(supportsPayment('GA', 'MOOV_GAB', 'deposit')).toBe(true);
    expect(supportsPayment('GA', 'MOOV_GAB', 'payout')).toBe(true);
    expect(supportsPayment('BF', 'MOOV_GAB')).toBe(false);
  });
});
