import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizePaymentPhone } from '../../supabase/functions/_shared/payment-phone';
import { supportsPayment } from '../../supabase/functions/_shared/payment-rules';

const modulePath = '../../supabase/functions/_shared/iberion.ts';
const iberion = await import(/* @vite-ignore */ modulePath);
afterEach(() => vi.unstubAllGlobals());

describe('Historical IberionPay withdrawals', () => {
  it.each([
    ['CM','MTN_MOMO_CMR','690123456','237690123456'],
    ['BJ','MOOV_BEN','0197123456','2290197123456'],
    ['BF','MOOV_BFA','70123456','22670123456'],
    ['CI','ORANGE_CIV','0712345678','2250712345678'],
    ['CG','AIRTEL_COG','061234567','242061234567'],
    ['GA','AIRTEL_GAB','071234567','24171234567'],
    ['GA','MOOV_GAB','061234567','24161234567'],
  ])('preserves the original %s route and international number', (country, operator, phone, expected) => {
    expect(supportsPayment(country, operator, 'payout')).toBe(true);
    expect(normalizePaymentPhone(phone, country).msisdn).toBe(expected);
  });
  it('keeps Orange Burkina unavailable for legacy payouts', () => {
    expect(supportsPayment('BF', 'ORANGE_BFA', 'payout')).toBe(false);
  });
  it('only reads an already-issued payout and exposes no dispatch function', async () => {
    expect(iberion).not.toHaveProperty('iberionPayout');
    vi.stubGlobal('Deno', { env: { get: () => 'test-only-credential' } });
    vi.stubGlobal('AbortSignal', { timeout: () => new AbortController().signal });
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ data: { status: 'completed' } }));
    vi.stubGlobal('fetch', request);
    const result = await iberion.iberionRequest('/payouts/issued-id');
    expect(result.data.status).toBe('completed');
    expect(request).toHaveBeenCalledOnce();
    const [url, options] = request.mock.calls[0];
    expect(String(url)).toMatch(/\/payouts\/issued-id$/);
    expect(options?.method ?? 'GET').toBe('GET');
    expect(options?.body).toBeUndefined();
  });
});
