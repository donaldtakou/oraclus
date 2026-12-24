import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import additionalPlans from './registration-additional-plans.json';
import basePlans from './registration-phone-plans.json';
import { registrationPlans, validateRegistrationPhone } from './registration-phone';

// Isolate locale tests from payment infrastructure without changing payment code.
vi.mock('./countries', () => ({
  countries: [{ code: 'CM', name: 'Cameroun', flag: '🇨🇲', phoneCode: '+237', phoneLength: 9, phoneExample: '690123456' }],
  detectCountry: (choices: { code: string }[]) => choices[0],
}));
import { registrationCountries, detectRegistrationCountry } from './registration-countries';

describe('RDC and Gabon registration only', () => {
  it.each([
    ['CD', '991234567', '991234567', '243991234567'],
    ['CD', '+243 991 234 567', '991234567', '243991234567'],
    ['CD', '00243991234567', '991234567', '243991234567'],
    ['CD', '243991234567', '991234567', '243991234567'],
    ['GA', '06031234', '06031234', '24106031234'],
    ['GA', '+241 06 03 12 34', '06031234', '24106031234'],
    ['GA', '0024106031234', '06031234', '24106031234'],
    ['GA', '24106031234', '06031234', '24106031234'],
    ['GA', '+24177123456', '77123456', '24177123456'],
  ])('accepts and normalizes %s %s', (country, phone, nationalNumber, msisdn) => {
    expect(validateRegistrationPhone(phone, country)).toEqual({ isValid: true, nationalNumber, msisdn });
  });
  it.each([
    ['CD', '+241991234567'], ['GA', '+24306031234'],
    ['CD', '99123456'], ['CD', '9912345678'], ['GA', '0603123'], ['GA', '060312345'],
    ['CD', '121234567'], ['GA', '01144681'], ['CD', '881234567'], ['GA', '08123456'],
    ['CD', '99abc4567'], ['GA', '+241+06031234'],
  ])('rejects invalid or non-mobile %s %s', (country, phone) => {
    expect(validateRegistrationPhone(phone, country).isValid).toBe(false);
  });
  it('adds only RDC and Gabon to registration choices', () => {
    expect(registrationCountries.map(c => [c.code, c.phoneCode])).toEqual([['CM', '+237'], ['CD', '+243'], ['GA', '+241']]);
    expect(basePlans).not.toHaveProperty('CD');
    expect(basePlans).not.toHaveProperty('GA');
  });
  it('does not invent a selected country while server choices are empty', () => {
    expect(detectRegistrationCountry([])).toBeUndefined();
  });
  it.each([['CD', 'Africa/Kinshasa'], ['CD', 'Africa/Lubumbashi'], ['GA', 'Africa/Libreville']])('detects %s from %s', (code, zone) => {
    const spy = vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ timeZone: zone }) } as Intl.DateTimeFormat);
    try { expect(detectRegistrationCountry()?.code).toBe(code); } finally { spy.mockRestore(); }
  });
  it.each(['CD', 'GA'])('detects the %s browser region', (code) => {
    vi.stubGlobal('navigator', { languages: ['fr-' + code], language: 'fr-' + code });
    const spy = vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ timeZone: 'Europe/Paris' }) } as Intl.DateTimeFormat);
    try { expect(detectRegistrationCountry()?.code).toBe(code); } finally { spy.mockRestore(); vi.unstubAllGlobals(); }
  });
  it('keeps server and client registration plans identical without changing payment routes', () => {
    const sql = readFileSync('drizzle/migrations/0011_registration_cd_ga.sql', 'utf8');
    expect(JSON.parse(sql.match(/jsonb_each\('([^']+)'::jsonb\)/)?.[1] ?? '{}')).toEqual(registrationPlans);
    expect(sql).not.toMatch(/CREATE OR REPLACE FUNCTION public\.(?!validate_registration_phone)/);
    expect(sql).not.toMatch(/(?:UPDATE|INSERT INTO|ALTER TABLE|CREATE TRIGGER) /);
  });
  for (const [country, plan] of Object.entries(additionalPlans)) {
    it(`matches mobile metadata across prefix families for ${country}`, () => {
      const pattern = new RegExp(`^(?:${plan.pattern})$`);
      for (let prefix = 0; prefix < 10000; prefix++) {
        const local = String(prefix).padStart(4, '0') + '1'.repeat(plan.length - 4);
        if (!pattern.test(local)) continue;
        const parsed = parsePhoneNumberFromString('+' + plan.dial + local);
        expect(parsed?.isValid(), local).toBe(true);
        expect(parsed?.getType(), local).toBe('MOBILE');
        expect(validateRegistrationPhone(local, country).isValid, local).toBe(true);
      }
    });
  }
});
