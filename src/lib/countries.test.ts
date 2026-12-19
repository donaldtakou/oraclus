import { afterEach, describe, expect, it, vi } from 'vitest';
import { countries, detectCountry, getCountryByCode } from './countries';
import { SASPAY_NETWORKS, sasPayNetwork } from '../../supabase/functions/_shared/payment-rules';
import plans from './registration-phone-plans.json';

afterEach(() => vi.restoreAllMocks());
const tz = (zone: string) => vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: zone } as Intl.ResolvedDateTimeFormatOptions);

describe('SasPay countries', () => {
  it('keeps signup, operator selection and both payment directions in sync', () => {
    const codes = ['BF','BJ','CI','CM','ML','NE','SN','TG'];
    expect(countries.map(c => c.code).sort()).toEqual(codes);
    expect(Object.keys(plans).sort()).toEqual(codes);
    expect(Object.keys(SASPAY_NETWORKS).sort()).toEqual(codes);
    for (const c of countries) {
      expect(c.currency).toBe(c.code === 'CM' ? 'XAF' : 'XOF');
      expect(c.operators.map(o => o.code)).toEqual(Object.keys(SASPAY_NETWORKS[c.code]));
      for (const op of c.operators) {
        expect(sasPayNetwork(c.code, op.code, 'deposit')).toBeTruthy();
        expect(sasPayNetwork(c.code, op.code, 'payout')).toBeTruthy();
      }
    }
  });
  it.each(['GA','CG','CD','TD','GN','ZZ',''])('does not offer %s or default its payments to Cameroon', code => {
    expect(getCountryByCode(code)).toBeUndefined();
    expect(sasPayNetwork(code, 'MTN_MOMO_CMR', 'payout')).toBeNull();
  });
  it.each([['Africa/Douala','CM'],['Africa/Porto-Novo','BJ'],['Africa/Ouagadougou','BF'],['Africa/Abidjan','CI'],['Africa/Bamako','ML'],['Africa/Niamey','NE'],['Africa/Dakar','SN'],['Africa/Lome','TG']])('detects %s as %s', (zone, code) => {
    tz(zone);
    expect(detectCountry().code).toBe(code);
  });
  it('skips a removed time zone, then checks the browser languages', () => {
    tz('Africa/Libreville');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-GA','fr-TG']);
    expect(detectCountry().code).toBe('TG');
    expect(detectCountry(countries.filter(c => c.code !== 'TG')).code).toBe('CM');
  });
});
