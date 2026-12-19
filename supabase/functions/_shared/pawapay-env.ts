// Single source of truth for the PawaPay environment.
// Accepts "prod", "production" or "live" (any case) for live; anything else = sandbox.
export const isPawaPayProd = (): boolean =>
  ['prod', 'production', 'live'].includes((Deno.env.get('PAWAPAY_ENV') || 'sandbox').trim().toLowerCase())
export const pawaPayEnvName = (): 'prod' | 'sandbox' => (isPawaPayProd() ? 'prod' : 'sandbox')
export const pawaPayBaseUrl = (): string =>
  isPawaPayProd() ? 'https://api.pawapay.io' : 'https://api.sandbox.pawapay.io'
