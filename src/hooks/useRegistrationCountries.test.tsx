import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useRegistrationCountries } from './useRegistrationCountries';
import { countries } from '@/lib/countries';

const api = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: api.rpc, functions: { invoke: api.invoke } } }));
vi.mock('@/lib/preview', () => ({ previewOnly: false }));

function view(register: boolean) {
  const client = new QueryClient();
  client.setQueryData(['saspay-coverage'], {
    provider: 'saspay', connected: true, environment: 'production', maintenance: false,
    operators: { MTN_MOMO_CMR: { canDeposit: true, canPayout: true, payoutConfigured: true } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useRegistrationCountries(register), { wrapper });
}

beforeEach(() => {
  vi.resetAllMocks();
  api.invoke.mockRejectedValue(new Error('No provider available'));
  api.rpc.mockImplementation((_, args) => ({
    abortSignal: async () => {
      if (args.p_country === 'BJ') throw new Error('offline');
      if (args.p_country === 'CI') return { data: true, error: { code: 'offline' } };
      return { data: args.p_country === 'CM', error: null };
    },
  }));
});

it('performs no payment or phone-plan check at sign-in', () => {
  view(false);
  expect(api.rpc).not.toHaveBeenCalled();
  expect(api.invoke).not.toHaveBeenCalled();
});

it('only allows verified phone plans during an outage and never requests payment coverage', async () => {
  const { result } = view(true);
  await waitFor(() => expect(result.current.choices.map(c => c.code)).toEqual(['CM']));
  for (const country of countries) {
    expect(api.rpc).toHaveBeenCalledWith('registration_phone_is_valid', {
      p_country: country.code, p_national: country.phoneExample,
    });
  }
  expect(api.invoke).not.toHaveBeenCalled();
});

it('never grants account eligibility from cached payment coverage', async () => {
  api.rpc.mockReturnValue({ abortSignal: async () => ({ data: null, error: { code: 'offline' } }) });
  const { result } = view(true);
  await waitFor(() => expect(result.current.checking).toBe(false));
  expect(result.current.choices).toEqual([]);
  expect(api.invoke).not.toHaveBeenCalled();
});
