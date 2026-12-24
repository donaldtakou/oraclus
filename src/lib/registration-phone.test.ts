import { describe, expect, it } from 'vitest';
import { validateRegistrationPhone } from './registration-phone';

describe('Registration mobile numbering rules', () => {
  it.each([
    ['CM', '690123456', '237690123456'],
    ['BF', '44123456', '22644123456'],
    ['CI', '0123456789', '2250123456789'],
    ['BJ', '0197123456', '2290197123456'],
    ['ML', '70123456', '22370123456'],
    ['NE', '96123456', '22796123456'],
    ['TG', '90123456', '22890123456'],
    ['SN', '771234567', '221771234567'],
    ['CD', '991234567', '243991234567'],
    ['GA', '06031234', '24106031234'],
    ['GA', '77123456', '24177123456'],
    ['GA', '07123456', '24107123456'],
  ])('accepts the current mobile format for %s', (country, input, msisdn) => {
    expect(validateRegistrationPhone(input, country)).toEqual({ isValid: true, nationalNumber: msisdn.slice(3), msisdn });
  });
  it.each([
    ['CM', '123456789'], ['BF', '99123456'], ['CI', '0312345678'],
    ['BJ', '0177123456'], ['CG', '091234567'], ['GA', '08123456'], ['SN', '741234567'],
  ])('rejects unrecognized mobile prefixes for %s', (country, input) => {
    expect(validateRegistrationPhone(input, country).isValid).toBe(false);
  });
  it.each([
    ['CM', '222123456'], ['BF', '25375360'], ['CI', '2720344373'],
    ['BJ', '0121310165'], ['CG', '222812345'], ['GA', '011446811'], ['SN', '338690369'],
  ])('rejects fixed-line numbers for %s', (country, input) => {
    expect(validateRegistrationPhone(input, country).isValid).toBe(false);
  });
  it.each(['690123456', '6 90 12 34 56', '+237 690123456', '00237690123456', '237690123456'])('normalizes %s to one identity', (input) => {
    expect(validateRegistrationPhone(input, 'CM')).toEqual({ isValid: true, nationalNumber: '690123456', msisdn: '237690123456' });
  });
  it.each([
    ['CG', '061234567'], ['TD', '66123456'], ['GN', '622123456'],
  ])('rejects even correctly formatted registrations in %s', (code, phone) => {
    expect(validateRegistrationPhone(phone, code)).toEqual({ isValid: false, error: 'Pays non pris en charge.' });
  });
  it('rejects Benin’s retired eight-digit format', () => {
    expect(validateRegistrationPhone('97123456', 'BJ').isValid).toBe(false);
  });
  it('does not reject Benin’s mobile-capable mixed 0125–0129 families', () => {
    for (const prefix of ['0125', '0126', '0127', '0128', '0129']) {
      expect(validateRegistrationPhone(prefix + '123456', 'BJ').isValid).toBe(true);
    }
  });
  it.each(['+242061234567', '69012345', '6901234567', '690abc456', '690123456 ext 1', '', '+237+690123456'])('rejects malformed or mismatched input %s', (input) => {
    expect(validateRegistrationPhone(input, 'CM').isValid).toBe(false);
  });
  it('rejects an unsupported country without falling back to Cameroon', () => {
    expect(validateRegistrationPhone('690123456', 'XX').isValid).toBe(false);
  });
  it.each(['620123456', '661234567', '701234567', '751012345', '721123456'])('accepts valid mobile ranges outside the payment operator list: %s', (input) => {
    expect(validateRegistrationPhone(input, input.startsWith('6') ? 'CM' : 'SN').isValid).toBe(true);
  });
});
