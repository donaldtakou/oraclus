import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';
import basePlans from './registration-phone-plans.json';
import additionalPlans from './registration-additional-plans.json';

// Registration only: payment countries and plans remain unchanged.
export const registrationPlans = { ...basePlans, ...additionalPlans };
const plans = registrationPlans;

export type RegistrationCountry = keyof typeof plans;

export type RegistrationPhoneResult =
  | { isValid: true; nationalNumber: string; msisdn: string }
  | { isValid: false; error: string };

/** Registration only: do not tighten legacy sign-in or payment validation. */
export function validateRegistrationPhone(input: string, country: string): RegistrationPhoneResult {
  if (!Object.prototype.hasOwnProperty.call(plans, country)) {
    return { isValid: false, error: 'Pays non pris en charge.' };
  }
  const plan = plans[country as RegistrationCountry];
  let number = input.trim().replace(/[\s().-]/g, '');
  const international = number.startsWith('+') || number.startsWith('00');
  if (number.startsWith('+')) number = number.slice(1);
  else if (number.startsWith('00')) number = number.slice(2);
  if (!/^[0-9]+$/.test(number)) {
    return { isValid: false, error: 'Numéro de téléphone invalide : utilisez uniquement des chiffres.' };
  }
  if (international) {
    if (!number.startsWith(plan.dial)) {
      return { isValid: false, error: 'Numéro de téléphone invalide : l’indicatif ne correspond pas au pays choisi.' };
    }
    number = number.slice(plan.dial.length);
  } else if (number.startsWith(plan.dial) && number.length > plan.length) {
    number = number.slice(plan.dial.length);
  }
  if (number.length !== plan.length) {
    return { isValid: false, error: `Numéro de téléphone invalide : ${plan.length} chiffres attendus.` };
  }
  const msisdn = plan.dial + number;
  const parsed = parsePhoneNumberFromString('+' + msisdn, country as CountryCode);
  const type = parsed?.getType();
  // Benin 0125–0129 is classified as mixed fixed/mobile. Rejecting the entire family would block real mobiles.
  const mobileType = type === 'MOBILE' || (country === 'BJ' && /^012[5-9]/.test(number) && type === 'FIXED_LINE_OR_MOBILE');
  if (!new RegExp(`^(?:${plan.pattern})$`).test(number) || !parsed?.isValid() || !mobileType) {
    return { isValid: false, error: 'Numéro de téléphone invalide : préfixe mobile non reconnu pour ce pays.' };
  }
  return { isValid: true, nationalNumber: number, msisdn };
}
