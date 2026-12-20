import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ client: vi.fn(), send: vi.fn() }));
vi.mock('npm:@supabase/supabase-js@2', () => ({ createClient: mocks.client }));
vi.mock('../../supabase/functions/_shared/payment-service.ts', () => ({ sendWithdrawal: mocks.send }));
vi.mock('../../supabase/functions/_shared/saspay-rates.ts', () => ({
  getSasPayPayoutRates: async () => ({ok:true,entries:[]}),
  quoteSasPayPayout: () => ({fee:34,recipientAmount:1666,feeChargeMode:'DEDUCTED'}),
}));
vi.mock('../../supabase/functions/_shared/cron-auth.ts', () => ({ authenticateCronRequest: () => null }));
const handlers: ((request: Request) => Promise<Response>)[] = [];
vi.stubGlobal('Deno', { env: { get: () => 'test-only-value' }, serve: (handler: typeof handlers[number]) => handlers.push(handler) });
const initialPath = '../../supabase/functions/withdrawal-auto/index.ts';
const retryPath = '../../supabase/functions/withdrawal-auto-retry/index.ts';
await import(/* @vite-ignore */ initialPath);
await import(/* @vite-ignore */ retryPath);
const row = { id: 'mock-withdrawal', user_id: 'mock-user', amount: 2000, net_amount: 1700, status: 'pending', country_code: 'CM', operator_code: 'MTN_MOMO_CMR', phone_number: '237690123456', payment_provider: 'saspay', saspay_fee_estimate:34,saspay_recipient_estimate:1666, beneficiary_name: 'Test simulé' };
let currentRole: 'promoter' | 'admin' | null = null;
let currentRealDeposits = 10000;
let retryRow = row;
let maintenance = false;
let schemaError = false;
let budgetError = false;
beforeEach(() => {
  currentRole = null;
  retryRow = row;
  currentRealDeposits = 10000;
  maintenance = false;
  schemaError = false;
  budgetError = false;
  vi.clearAllMocks();
  mocks.send.mockResolvedValue({ success: true, auto: true, status: 'processing' });
  const client = {
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'mock-user' } }, error: null })) },
    rpc: vi.fn(async (name: string) => ({ data: name === 'withdrawal_maintenance_active' ? maintenance : row.id, error: null })),
    from: vi.fn((table: string) => {
      const result = table === 'deposits' ? [{ amount: currentRealDeposits, method: 'mobile_money' }] : table === 'withdrawals' ? [retryRow] : table === 'user_roles' && currentRole ? [{ user_id: row.user_id, role: currentRole }] : [];
      const query: Record<string, unknown> = {};
      for (const key of ['select', 'eq', 'in', 'update']) query[key] = vi.fn(() => query);
      query.limit = vi.fn(async () => ({ data: schemaError ? null : [], error: schemaError ? { code: '42703' } : null }));
      query.maybeSingle = vi.fn(async () => ({ data: row, error: null }));
      query.single = vi.fn(async () => ({ data: row, error: null }));
      query.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: result, error: budgetError && table === 'withdrawals' ? { code: 'offline' } : null }).then(resolve);
      return query;
    }),
  };
  mocks.client.mockReturnValue(client);
});

describe('Withdrawal checks before a debit', () => {
  it.each(['missing fields', 'unreadable budget', 'changed fee'])('prevents a debit for %s', async failure => {
    schemaError = failure === 'missing fields';
    budgetError = failure === 'unreadable budget';
    const response = await handlers[0](new Request('http://localhost/withdrawal', {
      method: 'POST', headers: { Authorization: 'Bearer simulated' },
      body: JSON.stringify({ amount: 2000, phone: '690123456', beneficiaryName: 'Test simulé', countryCode: 'CM',
        operatorCode: 'MTN_MOMO_CMR', expectedSasPayFee: failure === 'changed fee' ? 32 : 34, expectedSasPayRecipient: 1666 }),
    }));
    expect(response.status).toBe(failure === 'changed fee' ? 409 : 503);
    expect(mocks.client.mock.results[0].value.rpc).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
});

describe('Promoter and administrator payout priority', () => {
  it.each([null, 'promoter', 'admin'] as const)('keeps a %s account request pending during maintenance', async (role) => {
    currentRole = role; maintenance = true;
    const handler = handlers[0]; if (!handler) throw new Error('Initial handler missing');
    const response = await handler(new Request('http://localhost/withdrawal', { method:'POST', headers:{ Authorization:'Bearer simulated' }, body:JSON.stringify({ amount:2000, phone:'690123456', beneficiaryName:'Test simulé', countryCode:'CM', operatorCode:'MTN_MOMO_CMR',expectedSasPayFee:34,expectedSasPayRecipient:1666 }) }));
    expect(await response.json()).toMatchObject({ success:true, status:'pending', maintenance:true, withdrawalId:row.id });
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('stops scheduled and administrator retries during maintenance', async () => {
    maintenance = true;
    const handler = handlers[1]; if (!handler) throw new Error('Retry handler missing');
    const response = await handler(new Request('http://localhost/retry', { method:'POST' }));
    expect(await response.json()).toMatchObject({ maintenance:true, paid:0, paidIds:[] });
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it.each(['promoter', 'admin'] as const)('dispatches the %s account’s 2,000 FCFA request even with zero platform budget', async (role) => {
    currentRole = role;
    currentRealDeposits = 0;
    const handler = handlers[0];
    if (!handler) throw new Error('Initial handler missing');
    const response = await handler(new Request('http://localhost/withdrawal', { method: 'POST', headers: { Authorization: 'Bearer simulated' }, body: JSON.stringify({ amount: 2000, phone:'690123456', beneficiaryName:'Test simulé', countryCode:'CM', operatorCode:'MTN_MOMO_CMR',expectedSasPayFee:34,expectedSasPayRecipient:1666 }) }));
    expect((await response.json()).auto).toBe(true);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it.each(['promoter', 'admin'] as const)('retries the %s account’s 1,700 FCFA net payout even with zero platform budget', async (role) => {
    currentRole = role;
    currentRealDeposits = 0;
    const handler = handlers[1];
    if (!handler) throw new Error('Retry handler missing');
    const response = await handler(new Request('http://localhost/retry', { method: 'POST' }));
    expect((await response.json()).paidIds).toEqual([row.id]);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it('keeps a regular account queued instead of dispatching beyond the platform budget', async () => {
    currentRealDeposits = 0;
    const handler = handlers[0];
    if (!handler) throw new Error('Initial handler missing');
    const response = await handler(new Request('http://localhost/withdrawal', { method: 'POST', headers: { Authorization: 'Bearer simulated' }, body: JSON.stringify({ amount: 2000, phone:'690123456', beneficiaryName:'Test simulé', countryCode:'CM', operatorCode:'MTN_MOMO_CMR',expectedSasPayFee:34,expectedSasPayRecipient:1666 }) }));
    expect((await response.json()).auto).toBe(false);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not retry a regular account’s 1,700 FCFA payout with zero platform budget', async () => {
    currentRealDeposits = 0;
    const handler = handlers[1];
    if (!handler) throw new Error('Retry handler missing');
    const response = await handler(new Request('http://localhost/retry', { method: 'POST' }));
    expect((await response.json()).paidIds).toEqual([]);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
describe('Countries unavailable for SasPay', () => {
  it.each(['GA','CG','CD','TD','GN'])('rejects %s before a debit and skips any pending payout', async countryCode => {
    retryRow={...row,country_code:countryCode,operator_code:'MOOV_GAB'};
    const response = await handlers[0](new Request('http://localhost/withdrawal', { method:'POST', headers:{ Authorization:'Bearer simulated' },
      body: JSON.stringify({ amount:2000, phone:'061234567', beneficiaryName:'Test simulé', countryCode, operatorCode:'MOOV_GAB' }) }));
    expect(response.status).toBe(400);
    const retry = await handlers[1](new Request('http://localhost/retry', {method:'POST'}));
    expect((await retry.json()).paidIds).toEqual([]);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
