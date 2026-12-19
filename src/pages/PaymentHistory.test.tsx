import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DepositStatus from './DepositStatus';
import Transactions from './Transactions';

const account = vi.hoisted(() => ({
  user: { id: 'owner' }, profile: { balance: 0 }, refreshProfile: vi.fn(),
}));
const api = vi.hoisted(() => ({ from: vi.fn(), invoke: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => account }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: api.from, functions: { invoke: api.invoke } } }));

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.useRealTimers());

function receipt() {
  const single = vi.fn();
  const eq = vi.fn().mockReturnThis();
  api.from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq, single });
  const show = () => render(
    <MemoryRouter initialEntries={['/deposit/status?id=ref&amount=999999&provider=saspay']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <DepositStatus />
    </MemoryRouter>,
  );
  return { single, eq, show };
}

describe('Deposit verification', () => {
  it('ignores amounts in URLs and restricts receipt reads to the logged-in owner', async () => {
    const { single, eq, show } = receipt();
    single.mockResolvedValue({ data: { status: 'completed', amount: 3000 } });
    show();
    expect(await screen.findByText('Dépôt confirmé')).toBeInTheDocument();
    expect(screen.getByText(/3\s000 FCFA/)).toBeInTheDocument();
    expect(screen.queryByText(/999/)).toBeNull();
    expect(api.from).toHaveBeenCalledWith('deposits');
    expect(eq).toHaveBeenCalledWith('id', 'ref');
    expect(eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(api.invoke).not.toHaveBeenCalled();
  });

  it('does not claim a paid amount or perform a credit when the row cannot be read', async () => {
    const { single, show } = receipt();
    single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });
    show();
    expect(await screen.findByText(/Suivi indisponible/)).toBeInTheDocument();
    expect(screen.queryByText(/FCFA/)).toBeNull();
    expect(screen.queryByText('Dépôt confirmé')).toBeNull();
    expect(account.refreshProfile).not.toHaveBeenCalled();
  });

  it('keeps checking a pending payment after timeout without creating another payment', async () => {
    vi.useFakeTimers();
    const { single, show } = receipt();
    single.mockResolvedValue({ data: { status: 'pending', amount: 3000 } });
    api.invoke.mockResolvedValue({ data: { status: 'completed' } });
    await act(async () => { show(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(300_000); });
    expect(screen.getByText(/suivi continue automatiquement/i)).toBeInTheDocument();
    expect(screen.queryByText('Dépôt confirmé')).toBeNull();
    single.mockResolvedValue({ data: { status: 'failed', amount: 3000, failure_reason: 'Paiement refusé' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.getByText('Paiement refusé')).toBeInTheDocument();
    expect(api.invoke.mock.calls.length).toBeGreaterThan(1);
    expect(api.invoke.mock.calls.every(([name]) => name === 'pawapay-status')).toBe(true);
    expect(account.refreshProfile).not.toHaveBeenCalled();
  });
});

describe('Statement summary', () => {
  it('includes settled rows and active equipment, without counting failed or pending amounts', async () => {
    const row = (amount: number, status: string) => ({
      id: String(amount), status, amount, level: 1, created_at: '2026-12-19T12:00:00Z',
    });
    const tables: Record<string, unknown[]> = {
      deposits: [row(5000, 'completed'), row(3000, 'failed'), row(4000, 'pending')],
      commissions: [row(100, 'completed'), row(200, 'pending')],
      investments: [row(700, 'active'), row(300, 'completed')],
      withdrawals: [row(2000, 'completed'), row(6000, 'processing'), row(8000, 'refunded')],
    };
    api.from.mockImplementation((table: string) => ({
      select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: tables[table] }),
    }));
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Transactions /></MemoryRouter>);
    const heading = await screen.findByRole('heading', { name: 'Historique des transactions' });
    const totals = within(heading.closest('section')!);
    expect(totals.getByText(/5\s100 FCFA/)).toBeInTheDocument();
    expect(totals.getByText(/3\s000 FCFA/)).toBeInTheDocument();
    expect(totals.getByText(/\+2\s100 FCFA/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dépôts' }));
    expect(totals.getByText(/\+5\s000 FCFA/)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: /3\s000 FCFA/ })).toHaveTextContent(/^3\s000 FCFA$/);
    expect(screen.getByRole('cell', { name: /4\s000 FCFA/ })).toHaveTextContent(/^4\s000 FCFA$/);
  });
});
