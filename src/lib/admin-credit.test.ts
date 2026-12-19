import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
import { grantAdminCredit } from './admin-credit';

describe('Administrator credit submission', () => {
  beforeEach(() => mocks.rpc.mockReset().mockResolvedValue({ error: null }));
  it('sends the explicit withdrawal authorisation only with the requested credit', async () => {
    const args = { p_user_id: 'fixture', p_amount: 5000, p_reason: 'Prime', p_withdrawable: true };
    await grantAdminCredit(args);
    expect(mocks.rpc).toHaveBeenCalledWith('admin_credit_user_with_options', args);
  });
  it('keeps the default 10,000 FCFA credit non-withdrawable', async () => {
    await grantAdminCredit({ p_user_id: 'fixture', p_amount: 10000, p_reason: 'Crédit', p_withdrawable: false });
    expect(mocks.rpc.mock.calls[0][1].p_withdrawable).toBe(false);
  });
  it('propagates a refused authorisation instead of reporting success', async () => {
    mocks.rpc.mockResolvedValue({ error: { message: 'Accès refusé' } });
    await expect(grantAdminCredit({ p_user_id: 'fixture', p_amount: 5000, p_reason: '', p_withdrawable: true })).rejects.toThrow('Accès refusé');
  });
});