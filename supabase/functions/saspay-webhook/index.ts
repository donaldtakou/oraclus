import { normalizePaymentPhone } from '../_shared/payment-phone.ts'
import { adminClient, checkPayment, json } from '../_shared/payment-service.ts'
import { validSignatureTimestamp } from '../_shared/payment-rules.ts'

function hexBytes(hex: string) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null
  return new Uint8Array(hex.match(/.{2}/g)!.map(byte => Number.parseInt(byte, 16)))
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i]
  return mismatch === 0
}

async function verifySignature(secret: string, timestamp: string, body: string, signature: string) {
  const normalized = signature.replace(/^sha256=/i, '').trim()
  const received = hexBytes(normalized)
  if (!received) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`)))
  return constantTimeEqual(digest, received)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-webhook-signature, x-webhook-timestamp, x-webhook-event' } })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const secret = Deno.env.get('SASPAY_WEBHOOK_SIGNING_SECRET')?.trim()
  if (!secret) return json({ error: 'Webhook signing secret unavailable' }, 503)
  const timestamp = req.headers.get('X-Webhook-Timestamp') ?? ''
  const signature = req.headers.get('X-Webhook-Signature') ?? ''
  if (!validSignatureTimestamp(timestamp, Math.floor(Date.now() / 1000))) return json({ error: 'Invalid webhook timestamp' }, 401)
  const raw = await req.text()
  if (!await verifySignature(secret, timestamp, raw, signature)) return json({ error: 'Invalid webhook signature' }, 401)
  let event: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json({ received: true })
    event = parsed as Record<string, unknown>
  } catch { return json({ error: 'Invalid JSON' }, 400) }

  const data = event.data && typeof event.data === 'object' && !Array.isArray(event.data) ? event.data as Record<string, unknown> : event
  const metadata = data.metadata && typeof data.metadata === 'object' ? data.metadata as Record<string, unknown> : event.metadata && typeof event.metadata === 'object' ? event.metadata as Record<string, unknown> : {}
  const depositId = typeof metadata.depositId === 'string' ? metadata.depositId : ''
  const withdrawalId = typeof metadata.withdrawalId === 'string' ? metadata.withdrawalId : ''
  const admin = adminClient()
  const id = withdrawalId || depositId
  const isPayout = withdrawalId || (!depositId && data.type === 'RETRAIT')
  const kind = isPayout ? 'withdrawal' : 'deposit'
  const table = isPayout ? 'withdrawals' : 'deposits'
  const pending = admin.from(table).select('*').eq('payment_provider', 'saspay').in('status', ['pending','processing'])
  // Standard events contain the transaction ID, not necessarily our metadata.
  // A pay-in transaction ID must never replace the hosted checkout ID.
  if (id) {
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) return json({ received: true })
    pending.eq('id', id)
  } else if (isPayout && typeof data.id === 'string') {
    pending.eq('provider_reference', data.id)
  } else if (data.type === 'PAIEMENT' && typeof data.country === 'string' && Number(data.amount) > 0) {
    let msisdn: string
    try { msisdn = normalizePaymentPhone(String(data.msisdn ?? ''), data.country).msisdn }
    catch { return json({ received: true }) }
    pending.eq('country_code', data.country).eq('phone_number', msisdn).eq('amount', Number(data.amount))
  } else {
    return json({ received: true })
  }

  const { data: rows, error } = await pending.limit(2)
  if (error) return json({ error: 'Vérification temporairement indisponible' }, 503)
  // Ambiguous matches stay with scheduled reconciliation. Only checkPayment can settle.
  if (rows?.length !== 1) return json({ received: true })
  const row = rows[0]
  const reference = isPayout ? data.payout_id ?? data.id : data.checkout_session_id
  if (id && typeof reference === 'string' && reference && !row.provider_reference) {
    const { error: saveError, data: saved } = await admin.from(table).update({ provider_reference: reference })
      .eq('id', id).eq('payment_provider', 'saspay').is('provider_reference', null).select('id').maybeSingle()
    if (saveError) return json({ error: 'Payment reference could not be recorded' }, 503)
    if (!saved) return json({ received: true })
    row.provider_reference = reference
  }
  await checkPayment(admin, kind, row)
  return json({ received: true })
})
