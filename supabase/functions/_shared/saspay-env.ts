export type SasPayKeyPurpose = 'payin' | 'payout'

export function isSasPayProduction() {
  return ['prod', 'production', 'live'].includes((Deno.env.get('SASPAY_ENV') || '').trim().toLowerCase())
}

export function sasPayBaseUrl() {
  return isSasPayProduction() ? 'https://api.saspay.me' : 'https://sandbox-api.saspay.me'
}

export function sasPayApiKey(purpose: SasPayKeyPurpose) {
  const key = Deno.env.get(purpose === 'payin' ? 'SASPAY_PAYIN_API_KEY' : 'SASPAY_PAYOUT_API_KEY')?.trim() || ''
  const expectedPrefix = isSasPayProduction() ? 'sk_live_' : 'sk_test_'
  return key.startsWith(expectedPrefix) ? key : ''
}

export function sasPayKeyConfigured(purpose: SasPayKeyPurpose) {
  return !!sasPayApiKey(purpose)
}
