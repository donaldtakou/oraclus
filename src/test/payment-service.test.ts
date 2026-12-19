import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('npm:@supabase/supabase-js@2', () => ({ createClient: vi.fn() }));
vi.mock('npm:@supabase/supabase-js@2/cors', () => ({ corsHeaders: {} }));
const { iberionRequest, iberionPayout } = vi.hoisted(() => ({ iberionRequest: vi.fn(), iberionPayout: vi.fn() }));
vi.mock('../../supabase/functions/_shared/iberion.ts', () => ({
  iberionRequest, iberionPayout, iberionErrorMessage: () => 'Paiement en attente',
  terminalPaymentStatus: (s: string) => s === 'completed' || s === 'failed' ? s : null,
}));
const sasPay = vi.hoisted(() => vi.fn());
vi.mock('../../supabase/functions/_shared/saspay.ts', () => ({ sasPayRequest: sasPay }));
// Dynamic import keeps Deno-only server globals out of the client typechecking graph.
const servicePath = '../../supabase/functions/_shared/payment-service.ts';
const { checkPayment, sendWithdrawal } = await import(/* @vite-ignore */ servicePath);
const row = { id:'00000000-0000-4000-8000-000000000001', user_id:'u', amount:2000, net_amount:1700,
  payment_provider:'iberionpay',provider_reference:'provider-id',status:'pending',country_code:'CM',operator_code:'MTN_MOMO_CMR',phone_number:'690123456' };
const pending = { ...row, payment_provider:'saspay', provider_reference:null, saspay_fee_estimate:34, saspay_recipient_estimate:1666 };
const pricing = {ok:true, data:[{country_code:'CM',network_code:'mtn_cm',currency:'XAF',payout:{available:true,tiers:[
  {currency:'XAF',min_amount:'0',max_amount:'5000',fee_charge_mode:'DEDUCTED',percent:'2',fixed:'0'}
]}}]};
function db(locked = true) {
  const query: Record<string, unknown> = {};
  for (const key of ['update','eq','is']) query[key] = vi.fn(() => query);
  query.select = vi.fn(async () => ({ data:locked?[{id:row.id}]:[],error:null }));
  query.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data:null,error:null }).then(resolve);
  return { from:vi.fn(() => query), rpc:vi.fn(async () => ({data:false,error:null})), query };
}
beforeEach(() => {
  vi.clearAllMocks();
  sasPay.mockReset().mockImplementation(async path => path === '/pricing/my-rates/' ? pricing : {ok:false,status:0});
});
describe('Payment settlement and dispatch', () => {
  it('holds every unsent payout pending during maintenance without a provider call or status change', async () => {
    const admin = db(); admin.rpc.mockResolvedValue({ data:true, error:null });
    const result = await sendWithdrawal(admin, pending);
    expect(result).toMatchObject({ success:true, status:'pending', auto:false, maintenance:true });
    expect(iberionPayout).not.toHaveBeenCalled(); expect(admin.query.update).not.toHaveBeenCalled();
  });
  it('does not dispatch when the maintenance lookup fails', async () => {
    const admin = db(); admin.rpc.mockRejectedValue(new Error('unavailable'));
    expect((await sendWithdrawal(admin, pending)).status).toBe('pending');
    expect(iberionPayout).not.toHaveBeenCalled(); expect(admin.query.update).not.toHaveBeenCalled();
  });
  it('re-reads a successful 2,000 F charge before atomic settlement', async () => {
    const admin=db();vi.mocked(iberionRequest).mockResolvedValue({ok:true,status:200,error:null,data:{amount:2000,status:'completed'}});
    expect(await checkPayment(admin,'deposit',row)).toBe('completed');
    expect(admin.rpc).toHaveBeenCalledWith('settle_provider_payment',{p_kind:'deposit',p_id:row.id,p_provider:'iberionpay',p_status:'completed'});
  });
  it('settles a failed payout through the refund operation', async () => {
    const admin=db();vi.mocked(iberionRequest).mockResolvedValue({ok:true,status:200,error:null,data:{net:1700,status:'failed'}});
    expect(await checkPayment(admin,'withdrawal',row)).toBe('failed');
    expect(admin.rpc).toHaveBeenCalledWith('settle_provider_payment',expect.objectContaining({p_kind:'withdrawal',p_status:'failed'}));
  });
  it('continues confirming an already-issued payment during maintenance', async () => {
    const admin=db(); admin.rpc.mockResolvedValue({data:true,error:null});
    vi.mocked(iberionRequest).mockResolvedValue({ok:true,status:200,error:null,data:{net:1700,status:'completed'}});
    expect(await checkPayment(admin,'withdrawal',row)).toBe('completed');
    expect(admin.rpc).toHaveBeenCalledWith('settle_provider_payment',expect.objectContaining({p_kind:'withdrawal',p_status:'completed'}));
    expect(iberionPayout).not.toHaveBeenCalled();
  });
  it('never settles a 2,000 F charge using a mismatched 1,000 F result', async () => {
    const admin=db();vi.mocked(iberionRequest).mockResolvedValue({ok:true,status:200,error:null,data:{amount:1000,status:'completed'}});
    expect(await checkPayment(admin,'deposit',row)).toBe('pending');expect(admin.rpc).not.toHaveBeenCalled();
  });
  it('leaves settled records exactly as they are', async () => {
    const admin=db();expect(await checkPayment(admin,'deposit',{...row,status:'completed'})).toBe('completed');
    expect(admin.from).not.toHaveBeenCalled();expect(iberionRequest).not.toHaveBeenCalled();expect(admin.rpc).not.toHaveBeenCalled();
  });
  it('does not settle collected or refund-required charges', async () => {
    for (const status of ['collected','refund_required']) {
      const admin=db();vi.mocked(iberionRequest).mockResolvedValue({ok:true,status:200,error:null,data:{amount:2000,status}});
      expect(await checkPayment(admin,'deposit',row)).toBe('pending');expect(admin.rpc).not.toHaveBeenCalled();
    }
  });
  it('never sends an already-issued payout again', async () => {
    const admin=db();await sendWithdrawal(admin,row);expect(iberionPayout).not.toHaveBeenCalled();
  });
  it('never sends when another dispatcher won the lock', async () => {
    const admin=db(false);
    await sendWithdrawal(admin, pending);
    expect(sasPay).toHaveBeenCalledTimes(1);
    expect(sasPay).toHaveBeenCalledWith('/pricing/my-rates/', 'payout');
  });
  it('does not dispatch new payments for a legacy binding or an unknown quote', async () => {
    for (const item of [{...pending,payment_provider:'iberionpay'}, {...pending,payment_provider:'pawapay'},
      {...pending, country_code:'GA',operator_code:'MOOV_GAB'}, {...pending,saspay_fee_estimate:null}]) {
      expect((await sendWithdrawal(db(),item)).success).toBe(false);
    }
    expect(iberionPayout).not.toHaveBeenCalled();
    expect(sasPay).not.toHaveBeenCalled();
  });
  it('uses a stable key and keeps an uncertain payout processing', async () => {
    const admin=db();
    const result=await sendWithdrawal(admin,pending);
    expect(result.status).toBe('processing');
    expect(sasPay).toHaveBeenCalledWith('/payouts/initialize/', 'payout', expect.objectContaining({
      idempotencyKey:'withdrawal_'+pending.id,
      body:expect.objectContaining({method:'mtn_cm',fee_charge_mode:'DEDUCTED',amount:'1700.00',
        customer:{phone:'+237690123456'},recipient:{msisdn:'690123456'}})
    }));
    expect(admin.query.update).toHaveBeenCalledTimes(1);
  });
  it('does not refund a possibly issued withdrawal when rates change', async () => {
    const admin=db();
    const result=await sendWithdrawal(admin,{...pending,status:'processing',saspay_fee_estimate:50,saspay_recipient_estimate:1650});
    expect(result.status).toBe('processing');
    expect(admin.rpc).toHaveBeenCalledTimes(1);
    expect(admin.query.update).not.toHaveBeenCalled();
    expect(sasPay).toHaveBeenCalledTimes(1);
  });
  it('credits a verified SasPay checkout via the atomic RPC', async () => {
    const admin=db();
    sasPay.mockResolvedValueOnce({ok:true,data:{id:'provider-id',country:'CM',currency:'XAF',amount:'2000.00',metadata:{depositId:row.id}}})
      .mockResolvedValueOnce({ok:true,data:{id:'provider-id',status:'PAID',transaction_status:'SUCCESS'}});
    expect(await checkPayment(admin,'deposit',{...row,payment_provider:'saspay'})).toBe('completed');
    expect(admin.rpc).toHaveBeenCalledWith('settle_provider_payment', {p_id:row.id,p_provider:'saspay',p_kind:'deposit',p_status:'completed'});
  });
});
