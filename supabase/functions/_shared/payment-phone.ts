// Payment number normalization is deliberately separate from registration validation.
const plans: Record<string, { dial: string; length: number; lengths?: number[] }> = {
  CM: { dial: '237', length: 9 }, BF: { dial: '226', length: 8 },
  CI: { dial: '225', length: 10 }, BJ: { dial: '229', length: 10 },
  CG: { dial: '242', length: 9 }, GA: { dial: '241', length: 8 },
  CD: { dial: '243', length: 9, lengths: [7, 9] }, TD: { dial: '235', length: 8 },
  GN: { dial: '224', length: 9 }, ML: { dial: '223', length: 8 },
  NE: { dial: '227', length: 8 }, SN: { dial: '221', length: 9 }, TG: { dial: '228', length: 8 },
};

export function normalizePaymentPhone(phone: string, countryCode: string) {
  const code = countryCode.toUpperCase();
  const plan = plans[code];
  if (!plan) throw new Error('Pays non supporté');
  if (!/^\+?[\d\s().-]*$/.test(phone.trim())) throw new Error('Numéro de téléphone invalide');
  let national = phone.replace(/\D/g, '');
  if ((phone.trim().startsWith('+') && !national.startsWith(plan.dial)) ||
      (national.startsWith('00') && !national.startsWith('00' + plan.dial))) throw new Error('Indicatif incompatible avec le pays sélectionné');
  if (national.startsWith('00' + plan.dial)) national = national.slice(plan.dial.length + 2);
  else if (national.startsWith(plan.dial) && national.length > plan.length) national = national.slice(plan.dial.length);
  // Only Gabon's optional domestic trunk prefix is removed; zeros in other countries are significant.
  if (code === 'GA' && national.length === plan.length + 1 && national.startsWith('0')) national = national.slice(1);
  const validLengths = plan.lengths ?? [plan.length];
  if (!validLengths.includes(national.length)) throw new Error(`Numéro incomplet : ${validLengths.join(' ou ')} chiffres attendus (${national.length}/${plan.length})`);
  return { national, msisdn: plan.dial + national };
}
