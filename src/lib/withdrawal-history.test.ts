import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/integrations/supabase/types';
import { readWithdrawalHistory } from './withdrawal-history';

function fixture() {
  const request = vi.fn<typeof fetch>();
  const client = createClient<Database>('https://example.supabase.co', 'test', {
    global: { fetch: request },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  return { client, request };
}

const row = { id: 'w', amount: 2000, net_amount: 1700, status: 'completed', created_at: '2026-01-01' };

describe('Withdrawal history across Supabase schema versions', () => {
  it('keeps the original quoted amounts when available', async () => {
    const { client, request } = fixture();
    const quoted = { ...row, saspay_recipient_estimate: 1666, saspay_fee_estimate: 34 };
    request.mockResolvedValueOnce(Response.json([quoted]));
    expect(await readWithdrawalHistory(client, 'me')).toEqual([quoted]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each(['fee', 'recipient'])('keeps the owner filter when the %s column is missing', async field => {
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json({
      code: '42703', message: `column withdrawals.saspay_${field}_estimate does not exist`,
    }, { status: 400 })).mockResolvedValueOnce(Response.json([row]));
    expect(await readWithdrawalHistory(client, 'me')).toEqual([
      { ...row, saspay_recipient_estimate: null, saspay_fee_estimate: null },
    ]);
    expect(request).toHaveBeenCalledTimes(2);
    for (const [url, options] of request.mock.calls) {
      const query = new URL(String(url)).searchParams;
      expect(options?.method).toBe('GET');
      expect(query.get('user_id')).toBe('eq.me');
      expect(query.get('order')).toBe('created_at.desc');
    }
    expect(new URL(String(request.mock.calls[1][0])).searchParams.get('select')).not.toContain('saspay');
  });

  it.each(['42501', '42703'])('reports unrelated errors instead of showing an empty ledger (%s)', async code => {
    const { client, request } = fixture();
    request.mockResolvedValueOnce(Response.json({ code, message: 'withdrawals.net_amount' }, { status: 400 }));
    await expect(readWithdrawalHistory(client, 'me')).rejects.toMatchObject({ code });
    expect(request).toHaveBeenCalledTimes(1);
  });
});
