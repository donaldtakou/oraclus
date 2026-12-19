import { describe, expect, it } from 'vitest';
import { normalizePaymentPhone } from '../../supabase/functions/_shared/payment-phone';

describe('Payment numbers across the seven countries', () => {
  it.each([
    ['CG', '069955337', '242069955337'],
    ['CG', '+242066367055', '242066367055'],
    ['CG', '00242069955337', '242069955337'],
    ['CG', '242069955337', '242069955337'],
    ['CI', '0123456789', '2250123456789'],
    ['BJ', '0197123456', '2290197123456'],
    ['BF', '70123456', '22670123456'],
    ['CM', '690123456', '237690123456'],
    ['GA', '77123456', '24177123456'],
    ['GA', '077123456', '24177123456'],
    ['SN', '771234567', '221771234567'],
  ])('%s %s retains the correct international number', (country, input, expected) => {
    expect(normalizePaymentPhone(input, country).msisdn).toBe(expected);
  });
  it('rejects an incomplete Congo number rather than inventing a zero', () => {
    expect(() => normalizePaymentPhone('69955337', 'CG')).toThrow('9 chiffres attendus (8/9)');
  });
  it('rejects letters and unsupported countries', () => {
    expect(() => normalizePaymentPhone('06995533A', 'CG')).toThrow('invalide');
    expect(() => normalizePaymentPhone('069955337', 'XX')).toThrow('Pays non supporté');
  });
});