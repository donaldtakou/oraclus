import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), query: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQuery: mocks.query }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/lib/preview', () => ({ previewOnly: false }));
import { registrationCountries } from '@/lib/registration-countries';
import { useRegistrationCountries } from './useRegistrationCountries';

async function choicesWith(reply: (code: string) => Promise<{ data: boolean | null; error: unknown }>) {
  let options: any;
  mocks.query.mockImplementation(config => { options = config; return { isSuccess: false, isPaused: false, isLoading: true, refetch: vi.fn() }; });
  mocks.rpc.mockImplementation((_name, { p_country }) => ({ abortSignal: () => reply(p_country) }));
  const pending = useRegistrationCountries(true);
  expect(pending.choices).toEqual([]);
  expect(pending.checking).toBe(true);
  expect(options.queryKey[0]).toBe('registration-plan-check-v2');
  const data = await options.queryFn({ signal: new AbortController().signal });
  mocks.query.mockReturnValue({ data, isSuccess: true, isPaused: false, isLoading: false, refetch: vi.fn() });
  return useRegistrationCountries(true).choices;
}
describe('Requested registration indicators remain visible', () => {
  it('shows RDC +243 and Gabon +241 when the server rejects only these countries', async () => {
    const choices = await choicesWith(async code => ({data: !['CD','GA'].includes(code), error: null}));
    expect(choices).toEqual(registrationCountries);
    expect(choices.find(c => c.code === 'CD')?.phoneCode).toBe('+243');
    expect(choices.find(c => c.code === 'GA')?.phoneCode).toBe('+241');
  });
  it('preserves the old-country server filter without hiding RDC and Gabon', async () => {
    const choices = await choicesWith(async code => ({data: code === 'CM', error: null}));
    expect(choices.map(c => c.code)).toEqual(['CM','CD','GA']);
  });
  it('keeps both requested indicators visible when their checks fail', async () => {
    const choices = await choicesWith(async code => {
      if (code === 'CD') throw new Error('Network unavailable');
      return { data: code === 'CM', error: code === 'GA' ? {message:'Check unavailable'} : null };
    });
    expect(choices.map(c => c.code)).toEqual(['CM','CD','GA']);
  });
  it('does not duplicate requested countries after server activation', async () => {
    const choices = await choicesWith(async () => ({data:true,error:null}));
    expect(choices.filter(c => c.code === 'CD')).toHaveLength(1);
    expect(choices.filter(c => c.code === 'GA')).toHaveLength(1);
  });
});
