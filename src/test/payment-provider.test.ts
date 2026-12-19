import { describe, it, expect } from 'vitest';
import { sasPayNetwork, supportsPayment, supportsPaymentCurrency, terminalPaymentStatus, validSignatureTimestamp, payoutKey } from '../../supabase/functions/_shared/payment-rules';
import { normalizePaymentPhone } from '../../supabase/functions/_shared/payment-phone';
describe('IberionPay payment rules', () => {
  it('accepts Cameroon MTN and Orange', () => {
    expect(supportsPayment('CM', 'MTN_MOMO_CMR')).toBe(true);
    expect(supportsPayment('CM', 'ORANGE_CMR')).toBe(true);
  });
  it.each(['BF','BJ','CI','CG','GA'])('rejects a Cameroon operator for %s', country => {
    expect(supportsPayment(country, 'MTN_MOMO_CMR')).toBe(false);
  });
  it.each([
    ['CM','XAF',['MTN_MOMO_CMR','ORANGE_CMR']],
    ['BJ','XOF',['MTN_MOMO_BEN','MOOV_BEN']],
    ['BF','XOF',['MOOV_BFA','ORANGE_BFA']],
    ['CI','XOF',['MTN_MOMO_CIV','ORANGE_CIV']],
    ['CG','XAF',['MTN_MOMO_COG','AIRTEL_COG']],
    ['GA','XAF',['AIRTEL_GAB','MOOV_GAB']],
  ] as const)('supports documented deposits and currency for %s', (country,currency,operators) => {
    for (const operator of operators) {
      expect(supportsPayment(country,operator)).toBe(true);
      expect(supportsPaymentCurrency(country,operator,currency)).toBe(true);
      expect(supportsPaymentCurrency(country,operator,currency==='XAF'?'XOF':'XAF')).toBe(false);
      expect(supportsPayment(country,operator,'payout')).toBe(operator!=='ORANGE_BFA');
    }
  });
  it('maps SasPay routes separately from historical operator codes', () => {
    expect(sasPayNetwork('CI','WAVE_CIV','deposit')).toBe('wave_ci');
    expect(sasPayNetwork('CI','MOOV_CIV','payout')).toBe('moov_ci');
    expect(sasPayNetwork('SN','ORANGE_SEN','payout')).toBe('orange_sn');
    expect(sasPayNetwork('ZZ','ORANGE_SEN','payout')).toBeNull();
    expect(sasPayNetwork('GA','MOOV_GAB','deposit')).toBeNull();
    expect(sasPayNetwork('CI','MOOV_GAB','payout')).toBeNull();
  });
  it('rejects unsupported Cameroon operators', () => expect(supportsPayment('CM','AIRTEL_COG')).toBe(false));
  it('settles only a provider-confirmed completed payment', () => expect(terminalPaymentStatus('completed')).toBe('completed'));
  it('fails only a provider-confirmed failed payment', () => expect(terminalPaymentStatus('failed')).toBe('failed'));
  it.each(['collecting','collected','paying_out','refund_required','initiated','','timeout'])('never treats %s as success or failure', status => {
    expect(terminalPaymentStatus(status)).toBeNull();
  });
  it('rejects stale or malformed signed callback timestamps', () => {
    expect(validSignatureTimestamp('1000',1300)).toBe(true);
    expect(validSignatureTimestamp('1000',1301)).toBe(false);
    expect(validSignatureTimestamp('NaN',1000)).toBe(false);
    expect(validSignatureTimestamp('',1000)).toBe(false);
  });
  it('uses a stable distinct idempotency key per withdrawal', () => {
    expect(payoutKey('123')).toBe('withdrawal_123');
    expect(payoutKey('123')).not.toBe(payoutKey('124'));
  });
  it('sends national Cameroon numbers after common payment normalization', () => {
    expect(normalizePaymentPhone('+237 690123456','CM').national).toBe('690123456');
    expect(normalizePaymentPhone('690123456','CM').national).toBe('690123456');
  });
});
