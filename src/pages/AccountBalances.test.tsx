import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Dashboard from './Dashboard';
import Withdraw from './Withdraw';
import Deposit from './Deposit';
import { toast } from 'sonner';

const session = vi.hoisted(() => ({
  user: { id: 'owner' }, refreshProfile: vi.fn(),
  profile: { user_id: 'owner', country_code: 'CM', balance: 5700, total_earned: 12000, gift_balance: 700 },
}));
const api = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), read: vi.fn() }));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => session }));
vi.mock('@/components/robots/RobotCatalog', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: session.user } } }) },
    rpc: api.rpc,
    functions: { invoke: api.invoke },
    from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: [] }) }) }) }),
  },
}));

function view(Page = Dashboard) {
  const client = new QueryClient();
  const tree = () => <QueryClientProvider client={client}>
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Page /></MemoryRouter>
  </QueryClientProvider>;
  const rendered = render(tree());
  return { redraw: () => rendered.rerender(tree()), client };
}

beforeEach(() => {
  vi.resetAllMocks();
  session.profile.balance = 5700;
  api.rpc.mockReturnValue({ abortSignal: api.read });
  api.invoke.mockResolvedValue({ data: { operators: [] } });
});

describe('Account and eligible withdrawal amounts', () => {
  it('presents distinct account, historical and withdrawal amounts and hides all three together', async () => {
    api.read.mockResolvedValue({ data: 5000 });
    view();
    const panel = within(screen.getByLabelText('Mon solde'));
    expect(await panel.findByText(/5\s000 FCFA/)).toBeInTheDocument();
    expect(api.rpc).toHaveBeenCalledWith('get_withdrawable_amount', { p_user_id: 'owner' });
    expect(panel.getByText(/12\s000 FCFA/)).toBeInTheDocument();
    expect(panel.getByText(/5\s700/)).toBeInTheDocument();
    fireEvent.click(panel.getByRole('button', { name: 'Masquer les montants' }));
    expect(panel.queryByText(/5\s000|12\s000|5\s700/)).toBeNull();
  });

  it('rechecks after a balance update and distinguishes a failed lookup from a verified zero', async () => {
    api.read.mockResolvedValueOnce({ data: 5000 }).mockResolvedValueOnce({ error: { code: 'offline' } }).mockResolvedValue({ data: 0 });
    const { redraw } = view();
    await screen.findByText(/5\s000 FCFA/);
    session.profile.balance = 700;
    redraw();
    expect(await screen.findByText(/Indisponible/)).toBeInTheDocument();
    expect(screen.queryByText(/5\s000 FCFA/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText(/^0 FCFA$/)).toBeInTheDocument();
  });

  it('shows the capped amount without hiding the full balance or adding gift funds twice', async () => {
    api.read.mockResolvedValue({ data: 5000 });
    view(Withdraw);
    const panel = within(screen.getByLabelText('Soldes'));
    expect(await panel.findByText(/5\s000 FCFA/)).toBeInTheDocument();
    expect(panel.getByText(/5\s700 FCFA/)).toBeInTheDocument();
    expect(panel.getByText(/12\s000 FCFA/)).toBeInTheDocument();
    expect(panel.getByText(/Cadeaux non dépensés/)).toHaveTextContent(/700 FCFA/);
  });

  it.each([null, -1, 5800, NaN])('never treats an invalid withdrawal limit (%s) as a verified amount', async data => {
    api.read.mockResolvedValue({ data });
    view(Withdraw);
    await waitFor(() => expect(within(screen.getByLabelText('Soldes')).getByText('Indisponible')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Confirmer le retrait' })).toBeDisabled();
    expect(api.invoke.mock.calls.every(([name]) => name === 'saspay-payout-quote')).toBe(true);
  });
});

describe('Payment safety', () => {
  it('never sends a deposit when the server returns an incomplete connection result', async () => {
    api.invoke.mockResolvedValue({ data: { provider: 'saspay', connected: false, operators: {} } });
    view(Deposit);
    expect(await screen.findByText(/ne peut pas vérifier les réseaux/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Numéro Mobile Money')).not.toBeInTheDocument();
    expect(api.invoke.mock.calls.map(([name]) => name)).toEqual(['pawapay-check-availability']);
  });

  it('does not duplicate a deposit when the form is submitted twice', async () => {
    const operators = { MTN_MOMO_CMR: { canDeposit: true, canPayout: true, payoutConfigured: true } };
    api.invoke.mockResolvedValueOnce({ data: { provider: 'saspay', connected: true, environment: 'production', maintenance: false, operators } })
      .mockResolvedValueOnce({ data: { error: 'Requête refusée' } });
    view(Deposit);
    fireEvent.change(await screen.findByLabelText('Autre montant'), { target: { value: '3000' } });
    fireEvent.change(screen.getByLabelText('Numéro Mobile Money'), { target: { value: '690123456' } });
    const button = screen.getByRole('button', { name: 'Continuer vers SasPay' });
    expect(button).toBeEnabled();
    const form = button.closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Requête refusée'));
    expect(api.invoke.mock.calls.filter(([name]) => name === 'saspay-deposit')).toHaveLength(1);
  });

  it('never reports a queued withdrawal as paid, even with a legacy message or a repeated submit', async () => {
    api.read.mockResolvedValue({ data: 5000 });
    api.invoke.mockImplementation(async (name: string, options) => {
      if (name === 'withdrawal-auto') return { data: { success: true, status: 'pending', maintenance: true, message: 'Retrait payé.' } };
      if (options.body.amount) return { data: { quote: { fee: 51, recipientAmount: 2499, feeChargeMode: 'DEDUCTED' } } };
      return { data: { operators: ['MTN_MOMO_CMR'] } };
    });
    view(Withdraw);
    fireEvent.change(screen.getByLabelText('Autre montant'), { target: { value: '3000' } });
    fireEvent.click(await screen.findByRole('radio', { name: /MTN/ }));
    fireEvent.change(screen.getByLabelText('Nom du bénéficiaire'), { target: { value: 'Test local' } });
    fireEvent.change(screen.getByLabelText('Numéro Mobile Money'), { target: { value: '690123456' } });
    const button = screen.getByRole('button', { name: 'Confirmer le retrait' });
    await waitFor(() => expect(button).toBeEnabled());
    const form = button.closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith(expect.stringContaining('en attente')));
    expect(toast.success).not.toHaveBeenCalled();
    expect(api.invoke.mock.calls.filter(([name]) => name === 'withdrawal-auto')).toHaveLength(1);
  });
});
