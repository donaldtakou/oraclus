import { expect, it } from 'vitest';
import { paymentLabel, accountPhone, payoutExportRow } from './admin-payments';

const row = {
  country_code: 'CI', operator_code: 'WAVE_CIV', payment_provider: 'saspay', method: 'mobile_money',
  phone_number: '0123456789', net_amount: 1700, saspay_fee_estimate: 30, saspay_recipient_estimate: 1670, status: 'pending',
};

it('shows the provider, country and actual network without guessing', () => {
  expect(paymentLabel(row)).toBe("SasPay · Côte d'Ivoire · Wave");
  expect(paymentLabel({...row,method:'manual'})).toBe('Crédit administratif');
  expect(accountPhone('CI',row.phone_number)).toBe('+2250123456789');
  expect(accountPhone('GA','077123456')).toBe('+24177123456');
  expect(payoutExportRow(row)).toBe('CI,wave_ci,XOF,2250123456789,1700,30,1670');
});
it.each([{country_code:'GA'}, {operator_code:null}, {operator_code:'ORANGE_CMR'}, {payment_provider:'pawapay'},
  {provider_reference:'issued'}, {saspay_fee_estimate:null}, {status:'processing'}, {phone_number:'+237690123456'}])(
  'excludes ineligible payouts from the admin export %j', change => {
    expect(payoutExportRow({...row,...change})).toBeNull();
  }
);
