import { SASPAY_NETWORKS, currencyForCountry, supportsSasPayCountry } from '../../supabase/functions/_shared/payment-rules';
import { normalizePaymentPhone } from '../../supabase/functions/_shared/payment-phone';
import plans from './registration-phone-plans.json';

export interface Country {
  code: string;
  name: string;
  flag: string;
  phoneCode: string;
  currency: string;
  phoneLength: number;
  phoneExample: string;
  operators: { code: string; name: string }[];
}

const names: Record<keyof typeof plans, [string, string, string]> = {
  CM: ['Cameroun', '🇨🇲', 'Africa/Douala'],
  BJ: ['Bénin', '🇧🇯', 'Africa/Porto-Novo'],
  BF: ['Burkina Faso', '🇧🇫', 'Africa/Ouagadougou'],
  CI: ["Côte d'Ivoire", '🇨🇮', 'Africa/Abidjan'],
  ML: ['Mali', '🇲🇱', 'Africa/Bamako'],
  NE: ['Niger', '🇳🇪', 'Africa/Niamey'],
  SN: ['Sénégal', '🇸🇳', 'Africa/Dakar'],
  TG: ['Togo', '🇹🇬', 'Africa/Lome'],
};

const operatorNames: Record<string, string> = {
  MTN: 'MTN MoMo', ORANGE: 'Orange Money', MOOV: 'Moov Money', WAVE: 'Wave',
  CELTIIS: 'Celtiis Cash', MOBICASH: 'Mobi Cash', AIRTEL: 'Airtel Money',
  FREE: 'Free Money', WIZALL: 'Wizall', TOGOCEL: 'Togocel Money',
};

// The UI stores the exact operator identifier accepted by the quote and dispatch endpoints.
export const countries: Country[] = (Object.keys(names) as (keyof typeof plans)[])
  .filter(supportsSasPayCountry)
  .map(code => ({
    code, name: names[code][0], flag: names[code][1], currency: currencyForCountry(code)!,
    phoneCode: '+' + plans[code].dial, phoneLength: plans[code].length, phoneExample: plans[code].example,
    operators: Object.keys(SASPAY_NETWORKS[code]).map(operator => ({
      code: operator, name: operatorNames[operator.split('_')[0]] ?? operator,
    })),
  }));

export const getCountryByCode = (code?: string | null) => countries.find(c => c.code === code?.toUpperCase());

export const cleanPhoneNumber = (phone: string) => phone.replace(/[\s\-()]/g, '').replace(/^\+/, '');

export function validatePhoneNumber(phone: string, country?: Country) {
  try {
    const { national, msisdn } = normalizePaymentPhone(phone, country?.code ?? '');
    return { isValid: true, cleanedNumber: national, formattedMSISDN: msisdn, error: '' };
  } catch (error) {
    return { isValid: false, cleanedNumber: '', formattedMSISDN: '', error: error instanceof Error ? error.message : 'Numéro invalide' };
  }
}

// Device settings only. Never infer the payout country from the browser or a phone prefix.
export function detectCountry(choices = countries): Country {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const local = choices.find(c => names[c.code as keyof typeof names][2] === zone);
    if (local) return local;
    for (const lang of navigator.languages ?? [navigator.language]) {
      const region = lang?.split('-')[1]?.toUpperCase();
      const match = choices.find(c => c.code === region);
      if (match) return match;
    }
  } catch { /* Browser locale unavailable. */ }
  return choices[0];
}
