import { terminalPaymentStatus } from './payment-rules.ts'

// Read-only reconciliation for historical payments.
const BASE = 'https://iberionpay.com/api/public/v1'
export async function iberionRequest(path: string) {
  const secret = Deno.env.get('IBERIONPAY_SECRET_KEY')
  if (!secret) throw new Error('Service de paiement indisponible')
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(15000),
  })
  const json = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data: json?.data ?? null, error: typeof json?.error === 'string' ? json.error : null }
}
export { terminalPaymentStatus }
