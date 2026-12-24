import { countries, detectCountry, type Country } from './countries';
import additionalPlans from './registration-additional-plans.json';

export type RegistrationCountryChoice = Pick<Country, 'code' | 'name' | 'flag' | 'phoneCode' | 'phoneLength' | 'phoneExample'>;
const names = {
  CD: ['République démocratique du Congo', '🇨🇩', ['Africa/Kinshasa', 'Africa/Lubumbashi']],
  GA: ['Gabon', '🇬🇦', ['Africa/Libreville']],
} as const;

// Never add registration-only countries to the payment-country list.
export const registrationCountries: RegistrationCountryChoice[] = [
  ...countries,
  ...(Object.keys(additionalPlans) as (keyof typeof additionalPlans)[]).map(code => ({
    code, name: names[code][0], flag: names[code][1],
    phoneCode: '+' + additionalPlans[code].dial,
    phoneLength: additionalPlans[code].length, phoneExample: additionalPlans[code].example,
  })),
];

export function detectRegistrationCountry(choices = registrationCountries): RegistrationCountryChoice | undefined {
  if (!choices.length) return undefined;
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const local = choices.find(c => (names[c.code as keyof typeof names]?.[2] as readonly string[] | undefined)?.includes(zone));
    if (local) return local;
    const existing = choices.filter(c => !Object.prototype.hasOwnProperty.call(additionalPlans, c.code));
    const detected = detectCountry(existing as Country[]);
    // Preserve existing timezone and language detection, including new country regions.
    for (const lang of navigator.languages ?? [navigator.language]) {
      const region = lang?.split('-')[1]?.toUpperCase();
      const match = choices.find(c => c.code === region);
      if (match && Object.prototype.hasOwnProperty.call(additionalPlans, match.code)) return match;
    }
    if (detected) return detected;
  } catch { /* Browser locale unavailable. */ }
  return choices[0];
}
