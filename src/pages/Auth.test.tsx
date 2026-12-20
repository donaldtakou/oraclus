import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/hooks/useAuth';
import Auth from './Auth';
import { countries } from '@/lib/countries';

const availability = vi.hoisted(() => ({ down: false }));
const api = vi.hoisted(() => {
  const rpc = vi.fn();
  const insert = vi.fn();
  const maybeSingle = vi.fn();
  const signUp = vi.fn();
  const signInWithPassword = vi.fn();
  const signOut = vi.fn();
  const profile = { select: () => ({ eq: () => ({ maybeSingle, abortSignal: () => ({ maybeSingle }) }) }), insert };
  return {
    rpc, insert, maybeSingle, signUp, signOut, signInWithPassword,
    client: {
      rpc, from: () => profile,
      auth: {
        signUp, signOut, signInWithPassword,
        onAuthStateChange: (callback: (event: string, session: null) => void) => {
          callback('INITIAL_SESSION', null);
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        },
      },
    },
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: api.client }));
vi.mock('@/hooks/useRegistrationCountries', () => ({
  useRegistrationCountries: () => ({ choices: availability.down ? [] : countries, checking: false, retry: vi.fn() }),
}));

function form(invite = '') {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={['/auth?mode=register' + invite]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider><Routes><Route path="/auth" element={<Auth />} /></Routes></AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return cache;
}

function submit(phone = '+225 01 23 45 67 89', invite = '') {
  const cache = form(invite);
  fireEvent.change(screen.getByLabelText('Pays de résidence'), { target: { value: 'CI' } });
  fireEvent.change(screen.getByLabelText('Numéro de téléphone'), { target: { value: phone } });
  for (const field of ['Mot de passe', 'Confirmer le mot de passe']) {
    fireEvent.change(screen.getByLabelText(field), { target: { value: 'Test-4682-x' } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
  return cache;
}

describe('Registration with validated phone plans', () => {
  beforeEach(() => {
    availability.down = false;
    vi.resetAllMocks();
    api.rpc.mockResolvedValue({ data: true, error: null });
    api.signUp.mockResolvedValue({ data: { session: { user: { id: 'new-user' } } }, error: null });
  });

  it('keeps sign-in available if the phone plan cannot be verified', async () => {
    availability.down = true;
    form();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de vérifier les formats');
    expect(screen.queryByLabelText('Pays de résidence')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    api.signInWithPassword.mockResolvedValue({ error: null });
    fireEvent.change(screen.getByLabelText('Numéro de téléphone'), { target: { value: '+237690123456' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'Test-4682-x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    await waitFor(() => expect(api.signInWithPassword).toHaveBeenCalledTimes(1));
    expect(api.rpc).not.toHaveBeenCalled();
    expect(api.signUp).not.toHaveBeenCalled();
  });

  it('validates the national number and saves the new profile with the referral', async () => {
    const profile = { user_id: 'new-user', phone_number: '0123456789', country_code: 'CI', referred_by: 'referrer', balance: 0 };
    api.rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: 'referrer' });
    api.maybeSingle.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: profile });
    api.insert.mockResolvedValue({ error: null });
    const cache = submit(undefined, '&ref=invite');
    await waitFor(() => expect(cache.getQueryData(['account-profile', 'new-user'])).toEqual(profile));
    expect(api.rpc).toHaveBeenCalledWith('registration_phone_is_valid', { p_country: 'CI', p_national: '0123456789' });
    expect(api.rpc).toHaveBeenCalledWith('get_referrer_id_by_code', { p_referral_code: 'INVITE' });
    expect(api.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: '2250123456789@puzzle.io' }));
    expect(api.insert).toHaveBeenCalledWith(expect.objectContaining(profile));
  });

  it('rejects invalid mobile prefixes locally', () => {
    submit('0312345678');
    expect(screen.getByText(/préfixe mobile non reconnu/)).toBeInTheDocument();
    expect(api.rpc).not.toHaveBeenCalled();
    expect(api.signUp).not.toHaveBeenCalled();
  });

  it('reports a server plan mismatch before creating an identity', async () => {
    api.rpc.mockResolvedValue({ data: false, error: null });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce format de numéro');
    expect(api.signUp).not.toHaveBeenCalled();
  });

  it('leaves the form available to resume profile setup after an insert error', async () => {
    api.maybeSingle.mockResolvedValue({ data: null });
    api.insert.mockResolvedValue({ error: { code: '42501' } });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Profil incomplet');
    expect(api.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(screen.getByRole('button', { name: 'Créer mon compte' })).toBeEnabled();
  });
});
