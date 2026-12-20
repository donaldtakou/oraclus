import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn(), caller: vi.fn(), admin: vi.fn(), check: vi.fn(), settle: vi.fn() }));
vi.mock('../../supabase/functions/_shared/payment-service.ts', () => ({
  caller: mocks.caller, adminClient: mocks.admin, checkPayment: mocks.check, settle: mocks.settle,
  json: (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
}));
vi.mock('../../supabase/functions/_shared/saspay.ts', () => ({
  sasPayRequest: mocks.request,
}));

let handler: (req: Request) => Promise<Response>;
vi.stubGlobal('Deno', { env: { get: () => 'https://oraclys.example' }, serve: (fn: typeof handler) => { handler = fn; } });
const path = '../../supabase/functions/pawapay-deposit/index.ts';
await import(/* @vite-ignore */ path);
const from = vi.fn();
const inserts: Record<string, unknown>[] = [];
let accountCountry = 'BF';
beforeEach(() => {
  vi.clearAllMocks();
  accountCountry = 'BF';
  inserts.length = 0;
  mocks.caller.mockResolvedValue({ user: { id: 'mock-user', email:'22670123456@puzzle.io' } });
  mocks.check.mockResolvedValue('pending');
  mocks.request.mockReset().mockImplementation(async path => path === '/pricing/my-rates/' ? {
    ok:true,data:[{country_code:'BF',network_code:'orange_bf',currency:'XOF',payin:{
      available:true,tiers:[{currency:'XOF',min_amount:'200.00',max_amount:'10000.00'}],
    }}],
  } : { ok:true, status:201, data:{id:'provider-id',amount:'7000.00',currency:'XOF',checkout_url:'https://pay.saspay.me/checkout/test'} });
  from.mockImplementation((table: string) => {
    let row: Record<string, unknown> = {};
    const query: Record<string, unknown> = {};
    query.insert = vi.fn((value) => { row = value; inserts.push(value); return query; });
    for (const method of ['select', 'update', 'eq']) query[method] = vi.fn(() => query);
    query.maybeSingle = vi.fn(async () => ({ data: table === 'profiles' ? {country_code:accountCountry,full_name:'Test'} : inserts[0], error:null }));
    query.single = vi.fn(async () => ({ data: row, error: null }));
    query.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve);
    return query;
  });
  mocks.admin.mockReturnValue({ from });
});
const body = { amount: 7000, phoneNumber: '22670123456', countryCode: 'BF', pawapayCode: 'ORANGE_BFA', currency: 'XOF' };
function submit(values: Record<string, unknown> = {}) {
  return handler(new Request('http://localhost/deposit', { method: 'POST', body: JSON.stringify({ ...body, ...values }) }));
}
describe('SasPay checkout via the compatibility endpoint', () => {
  it.each(['GA','CG','CD','GN','TD'])('rejects a deposit for %s before contacting the provider', async countryCode => {
    const response = await submit({countryCode});
    expect(response.status).toBe(400);
    expect(mocks.request).not.toHaveBeenCalled();
    expect(inserts).toHaveLength(0);
  });
  it('rejects a Cameroon test deposit without creating a charge if provider pricing is offline', async () => {
    accountCountry = 'CM';
    mocks.request.mockResolvedValue({ ok: false, status: 503 });
    const response = await submit({ countryCode: 'CM', phoneNumber: '+237690123456', amount: 3000 });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: 'Tarifs de dépôt SasPay indisponibles.' });
    expect(mocks.request.mock.calls.map(([path]) => path)).toEqual(['/pricing/my-rates/']);
    expect(inserts).toHaveLength(0);
    expect(mocks.settle).not.toHaveBeenCalled();
  });
  it('leaves OTP handling to hosted checkout and never stores a supplied code', async () => {
    const response = await submit({preAuthorisationCode:'123456'});
    expect(await response.json()).toMatchObject({success:true,checkoutUrl:'https://pay.saspay.me/checkout/test'});
    expect(inserts[0]).toMatchObject({payment_provider:'saspay',operator_code:null,phone_number:'22670123456'});
    expect(inserts[0]).not.toHaveProperty('preAuthorisationCode');
    expect(mocks.request).toHaveBeenCalledWith('/checkout-sessions/','payin',expect.objectContaining({
      body:expect.objectContaining({currency:'XOF',country:'BF',amount:'7000.00',customer_phone:'+22670123456'}),
    }));
    expect(mocks.request.mock.calls[1][2].body).not.toHaveProperty('preAuthorisationCode');
  });
  it('rejects a country mismatch or amount with no available pay-in tier', async () => {
    expect((await submit({countryCode:'CM',phoneNumber:'690123456'})).status).toBe(400);
    expect((await submit({amount:11000})).status).toBe(422);
    expect(inserts).toHaveLength(0);
  });
  it('does not create a second session after an uncertain response', async () => {
    const requestId='00000000-0000-4000-8000-000000000001';
    const base=mocks.request.getMockImplementation()!;
    mocks.request.mockImplementation(async (path: string) => path === '/checkout-sessions/' ? {ok:false,status:0} : base(path));
    for (let i=0;i<2;i++) {
      const result=await submit({requestId});
      expect(await result.json()).toMatchObject({status:'pending',depositId:requestId});
    }
    expect(inserts).toHaveLength(1);
    expect(mocks.request.mock.calls.filter(([path]) => path === '/checkout-sessions/')).toHaveLength(1);
    expect(mocks.settle).not.toHaveBeenCalled();
  });
  it('marks a confirmed refusal failed', async () => {
    const base=mocks.request.getMockImplementation()!;
    mocks.request.mockImplementation(async (path: string) => path === '/checkout-sessions/' ? {ok:false,status:402} : base(path));
    expect(await (await submit()).json()).toMatchObject({status:'failed'});
    expect(mocks.settle).toHaveBeenCalledWith(expect.anything(),'deposit',expect.anything(),'failed');
  });
});
