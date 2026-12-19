import { getCountryByCode } from './countries';
import { normalizePaymentPhone } from '../../supabase/functions/_shared/payment-phone';
import { sasPayWithdrawalRoute, currencyForCountry } from '../../supabase/functions/_shared/payment-rules';

type Payment = {
  country_code: string | null;
  operator_code: string | null;
  payment_provider: string;
  method: string | null;
};

export function paymentLabel(row: Payment) {
  if (row.method === 'manual') return 'Crédit administratif';
  const country = getCountryByCode(row.country_code);
  const operator = country?.operators.find(op => op.code === row.operator_code)?.name ?? row.operator_code;
  const provider = row.payment_provider === 'saspay' ? 'SasPay' : row.payment_provider === 'pawapay' ? 'PawaPay' :
    row.payment_provider === 'iberionpay' ? 'IberionPay' : row.payment_provider;
  return [provider, country?.name ?? row.country_code, operator].filter(Boolean).join(' · ');
}

export function accountPhone(country: string | null, phone: string) {
  try { return '+' + normalizePaymentPhone(phone, country ?? '').msisdn; }
  catch { return phone; }
}

export function payoutExportRow(row: Parameters<typeof sasPayWithdrawalRoute>[0] & { phone_number: string; status: string }) {
  const network = sasPayWithdrawalRoute(row);
  if (!network || row.status !== 'pending') return null;
  const country = row.country_code!.toUpperCase();
  try {
    const { msisdn } = normalizePaymentPhone(row.phone_number, country);
    return [country, network, currencyForCountry(country), msisdn, Number(row.net_amount),
      Number(row.saspay_fee_estimate), Number(row.saspay_recipient_estimate)].join(',');
  } catch { return null; }
}
