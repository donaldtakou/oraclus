// Legacy provider restrictions remain here for payments already bound to IberionPay.
export const PAYMENT_COUNTRIES: Record<string, { providerCountry: string; currency: string; operators: string[] }> = {
  CM: { providerCountry: 'CMR', currency: 'XAF', operators: ['MTN_MOMO_CMR', 'ORANGE_CMR'] },
  BJ: { providerCountry: 'BEN', currency: 'XOF', operators: ['MTN_MOMO_BEN', 'MOOV_BEN', 'CELTIIS_BEN'] },
  BF: { providerCountry: 'BFA', currency: 'XOF', operators: ['MOOV_BFA', 'ORANGE_BFA'] },
  CI: { providerCountry: 'CIV', currency: 'XOF', operators: ['MTN_MOMO_CIV', 'ORANGE_CIV', 'MOOV_CIV', 'WAVE_CIV'] },
  CG: { providerCountry: 'COG', currency: 'XAF', operators: ['MTN_MOMO_COG', 'AIRTEL_COG'] },
  GA: { providerCountry: 'GAB', currency: 'XAF', operators: ['AIRTEL_GAB', 'MOOV_GAB'] },
  CD: { providerCountry: 'COD', currency: 'CDF', operators: ['AIRTEL_COD', 'ORANGE_COD', 'VODACOM_COD'] },
  TD: { providerCountry: 'TCD', currency: 'XAF', operators: [] },
  GN: { providerCountry: 'GIN', currency: 'GNF', operators: ['MTN_MOMO_GIN'] },
  ML: { providerCountry: 'MLI', currency: 'XOF', operators: ['MOBICASH_MLI', 'MOOV_MLI', 'ORANGE_MLI'] },
  NE: { providerCountry: 'NER', currency: 'XOF', operators: ['AIRTEL_NER'] },
  SN: { providerCountry: 'SEN', currency: 'XOF', operators: ['FREE_SEN', 'ORANGE_SEN', 'WAVE_SEN', 'WIZALL_SEN'] },
  TG: { providerCountry: 'TGO', currency: 'XOF', operators: ['MOOV_TGO', 'TOGOCEL'] },
}

// SasPay has active XAF/XOF routes for these countries in its current published catalogue.
// Other published routes are withheld until the wallet ledger can safely handle their currency.
export const SASPAY_NETWORKS: Record<string, Record<string, string>> = {
  CM: { MTN_MOMO_CMR: 'mtn_cm', ORANGE_CMR: 'orange_cm' },
  BJ: { MTN_MOMO_BEN: 'mtn_bj', MOOV_BEN: 'moov_bj', CELTIIS_BEN: 'celtiis_bj' },
  BF: { MOOV_BFA: 'moov_bf', ORANGE_BFA: 'orange_bf' },
  CI: { MTN_MOMO_CIV: 'mtn_ci', ORANGE_CIV: 'orange_ci', MOOV_CIV: 'moov_ci', WAVE_CIV: 'wave_ci' },
  ML: { MOBICASH_MLI: 'mobi_cash_ml', MOOV_MLI: 'moov_ml', ORANGE_MLI: 'orange_ml' },
  NE: { AIRTEL_NER: 'airtel_ne' },
  SN: { FREE_SEN: 'freemoney_sn', ORANGE_SEN: 'orange_sn', WAVE_SEN: 'wave_sn', WIZALL_SEN: 'wizall_sn' },
  TG: { MOOV_TGO: 'moov_tg', TOGOCEL: 'togocel' },
}

export const PAYMENT_OPERATORS = Object.values(PAYMENT_COUNTRIES).flatMap(country => country.operators)

export function sasPayNetwork(country: string, operator: string, _kind: 'deposit' | 'payout') {
  if (!supportsSasPayCountry(country)) return null
  return SASPAY_NETWORKS[country.toUpperCase()][operator.toUpperCase()] ?? null
}
export function supportsSasPayCountry(country: string) {
  const code = country.toUpperCase()
  return Object.prototype.hasOwnProperty.call(SASPAY_NETWORKS, code) &&
    ['XAF', 'XOF'].includes(currencyForCountry(code) ?? '') && Object.keys(SASPAY_NETWORKS[code]).length > 0
}
export function sasPayWithdrawalRoute(row: {
  payment_provider: string; country_code?: string | null; operator_code?: string | null
  provider_reference?: string | null; pawapay_payout_id?: string | null
  net_amount?: number | null; saspay_fee_estimate?: number | null; saspay_recipient_estimate?: number | null
}) {
  if (row.payment_provider !== 'saspay' || row.provider_reference || row.pawapay_payout_id) return null
  const amount = Number(row.net_amount)
  const fee = Number(row.saspay_fee_estimate)
  const recipient = Number(row.saspay_recipient_estimate)
  if (row.saspay_fee_estimate == null || !Number.isSafeInteger(fee) || fee < 0 ||
      !Number.isSafeInteger(recipient) || recipient <= 0 || fee + recipient !== amount) return null
  return sasPayNetwork(row.country_code ?? '', row.operator_code ?? '', 'payout')
}
export function currencyForCountry(country: string) {
  return PAYMENT_COUNTRIES[country.toUpperCase()]?.currency ?? null
}
export function supportsPayment(country: string, operator: string, kind: 'deposit' | 'payout' = 'deposit') {
  return !!PAYMENT_COUNTRIES[country.toUpperCase()]?.operators.includes(operator.toUpperCase()) && !(kind === 'payout' && operator.toUpperCase() === 'ORANGE_BFA')
}
export function supportsPaymentCurrency(country: string, operator: string, currency: string) {
  return supportsPayment(country, operator) && PAYMENT_COUNTRIES[country.toUpperCase()]?.currency === currency.toUpperCase()
}
export function requiresPaymentPreAuthorisation(operator: string) {
  return operator.toUpperCase() === 'ORANGE_BFA'
}
export function hasPaymentPreAuthorisation(operator: string, code?: string) {
  return !requiresPaymentPreAuthorisation(operator) || !!code?.trim()
}
export function terminalPaymentStatus(status: string): 'completed' | 'failed' | null {
  if (status === 'completed') return 'completed'
  if (status === 'failed') return 'failed'
  return null
}
export function validSignatureTimestamp(timestamp: string, now: number) {
  return /^\d+$/.test(timestamp) && Number.isFinite(Number(timestamp)) && Math.abs(now - Number(timestamp)) <= 300
}
export function payoutKey(id: string) { return `withdrawal_${id}` }
