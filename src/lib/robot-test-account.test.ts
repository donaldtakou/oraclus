import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
import { creditRobotTestBalance, getRobotTestAccount, purchaseRobotForTest, recordRobotTestSession } from './robot-test-account';

const purchaseId = '00000000-0000-4000-8000-000000000001';

describe('robot test wallet RPCs', () => {
  beforeEach(() => mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null }));

  it('validates and reads a separate non-negative test balance', async () => {
    mocks.rpc.mockResolvedValue({
      data: { balance: 5000, purchases: [{
        id: purchaseId, robot_id: 1, price: 3000, sessions_completed: 0,
        status: 'active', started_at: '2026-12-20T00:00:00Z', completed_at: null,
      }] },
      error: null,
    });
    await expect(getRobotTestAccount()).resolves.toMatchObject({ balance: 5000, purchases: [{ robot_id: 1 }] });
    expect(mocks.rpc).toHaveBeenCalledWith('get_robot_test_account');
  });

  it('routes administrator credits only to the non-withdrawable test wallet RPC', async () => {
    await creditRobotTestBalance({ userId: 'target-user', amount: 10000, reason: 'Scenario test' });
    expect(mocks.rpc).toHaveBeenCalledWith('admin_credit_robot_test_balance', {
      p_user_id: 'target-user', p_amount: 10000, p_reason: 'Scenario test',
    });
  });

  it('returns the database purchase identifier and propagates insufficient funds', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: purchaseId, error: null });
    await expect(purchaseRobotForTest(1)).resolves.toBe(purchaseId);
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Solde de test insuffisant' } });
    await expect(purchaseRobotForTest(1)).rejects.toThrow('Solde de test insuffisant');
  });

  it('submits the precise UTC session date and validates the reward', async () => {
    mocks.rpc.mockResolvedValue({ data: 103, error: null });
    await expect(recordRobotTestSession(purchaseId, 20806)).resolves.toBe(103);
    expect(mocks.rpc).toHaveBeenCalledWith('record_robot_test_session', {
      p_purchase_id: purchaseId, p_session_day: new Date(20806 * 86_400_000).toISOString().slice(0, 10),
    });
  });
});
