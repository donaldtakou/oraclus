import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { SASPAY_NETWORKS } from '../../supabase/functions/_shared/payment-rules';
import plans from './registration-phone-plans.json';
import { validateRegistrationPhone } from './registration-phone';

describe('Registration database and client parity', () => {
  it('uses the same validator for public preflight and registration triggers', () => {
    const sql = readFileSync('drizzle/migrations/0009_registration_phone_preflight.sql', 'utf8');
    expect(sql).toContain('public.registration_phone_is_valid(p_country text, p_national text)');
    expect(sql).toContain('SELECT public.validate_registration_phone(p_national, p_country)');
    expect(sql).toContain('TO anon, authenticated, service_role');
  });
  it('keeps the applied SQL numbering snapshot identical to the client snapshot', () => {
    const sql = readFileSync('drizzle/migrations/0008_saspay_registration_and_settlement.sql', 'utf8');
    const snapshot = sql.match(/jsonb_each\('([^']+)'::jsonb\)/)?.[1];
    expect(snapshot).toBeDefined();
    expect(JSON.parse(snapshot ?? '{}')).toEqual(plans);
    const routes = sql.match(/'([^']+)'::jsonb -> upper\(p_country\)/)?.[1];
    expect(JSON.parse(routes ?? '{}')).toEqual(Object.fromEntries(
      Object.entries(SASPAY_NETWORKS).map(([code, networks]) => [code, Object.keys(networks)])
    ));
    const deposits = sql.match(/upper\(coalesce\(NEW.country_code, ''\)\) NOT IN \(([^)]+)\)/)?.[1];
    expect(deposits?.replace(/'/g, '').split(',').sort()).toEqual(Object.keys(plans).sort());
  });
  for (const [country, plan] of Object.entries(plans)) {
    it(`keeps all prefix families consistent with mobile metadata for ${country}`, () => {
      const pattern = new RegExp(`^(?:${plan.pattern})$`);
      // Exercise every four-digit prefix, not just the documented example.
      for (let prefix = 0; prefix < 10000; prefix++) {
        const local = String(prefix).padStart(4, '0') + '1'.repeat(plan.length - 4);
        if (!pattern.test(local)) continue;
        const parsed = parsePhoneNumberFromString('+' + plan.dial + local);
        expect(parsed?.isValid(), local).toBe(true);
        const allowedTypes = country === 'BJ' && /^012[5-9]/.test(local) ? ['FIXED_LINE_OR_MOBILE'] : ['MOBILE'];
        expect(allowedTypes, local).toContain(parsed?.getType());
        expect(validateRegistrationPhone(local, country).isValid, local).toBe(true);
      }
    });
  }
});
