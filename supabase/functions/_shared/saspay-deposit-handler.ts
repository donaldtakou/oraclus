import { z } from 'npm:zod@3'
import { adminClient, caller, checkPayment, json, settle } from './payment-service.ts'
import { normalizePaymentPhone } from './payment-phone.ts'
import { currencyForCountry, supportsSasPayCountry } from './payment-rules.ts'
import { availableSasPayDepositOperators, getSasPayRates } from './saspay-rates.ts'
import { sasPayRequest } from './saspay.ts'
import type { PaymentRow } from './payment-service.ts'

const inputSchema = z.object({
  requestId: z.string().uuid().optional(),
  amount: z.number().int().min(2000).max(500000),
  phoneNumber: z.string().min(8).max(24),
  countryCode: z.string().length(2),
})

function checkoutUrl(value: unknown) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && (url.hostname === 'saspay.me' || url.hostname.endsWith('.saspay.me')) ? url.toString() : null
  } catch { return null }
}

function publicReturnUrl(depositId: string, amount: number) {
  const base = Deno.env.get('ORACLYS_PUBLIC_URL')?.trim()
  if (!base) return null
  try {
    const url = new URL(base)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    url.pathname = '/deposit/status'
    url.search = new URLSearchParams({ id: depositId, amount: String(amount), provider: 'saspay' }).toString()
    url.hash = ''
    return url.toString()
  } catch { return null }
}

export async function handleSasPayDeposit(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' } })
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405)
  const { user } = await caller(req)
  if (!user) return json({ error: 'Non authentifié' }, 401)
  const parsed = inputSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Vérifiez le pays, le numéro et le montant (2 000 à 500 000 FCFA).' }, 400)
  const body = parsed.data
  const country = body.countryCode.toUpperCase()
  if (!supportsSasPayCountry(country)) return json({ error: 'Dépôts SasPay indisponibles pour ce pays.' }, 400)
  const currency = currencyForCountry(country)
  if (!currency) return json({ error: 'Devise non prise en charge.' }, 400)
  let phone: string
  try { phone = normalizePaymentPhone(body.phoneNumber, country).msisdn }
  catch (error) { return json({ error: error instanceof Error ? error.message : 'Numéro Mobile Money invalide' }, 400) }

  const admin = adminClient()
  const { data: profile, error: profileError } = await admin.from('profiles').select('full_name,country_code').eq('user_id', user.id).maybeSingle()
  if (profileError || !profile) return json({ error: 'Profil de paiement introuvable.' }, 400)
  if (String(profile.country_code).toUpperCase() !== country) return json({ error: 'Le pays du dépôt doit correspondre au pays du compte.' }, 400)
  const id = body.requestId ?? crypto.randomUUID()
  const returnUrl = publicReturnUrl(id, body.amount)
  if (!returnUrl) return json({ error: 'Adresse de retour SasPay non configurée. Définissez ORACLYS_PUBLIC_URL côté serveur.' }, 503)

  const { data: previous, error: lookupError } = await admin.from('deposits').select('*').eq('id', id).maybeSingle()
  if (lookupError) return json({ error: 'Vérification du dépôt indisponible. Réessayez avec la même demande.' }, 503)
  let deposit: PaymentRow | null = previous as PaymentRow | null
  if (previous) {
    if (previous.user_id !== user.id || previous.payment_provider !== 'saspay' || Number(previous.amount) !== body.amount || String(previous.country_code).toUpperCase() !== country) return json({ error: 'Référence déjà utilisée.' }, 409)
    if (previous.provider_reference) {
      const existing = await sasPayRequest(`/checkout-sessions/${encodeURIComponent(previous.provider_reference)}/`, 'payin')
      const row = existing.data && !Array.isArray(existing.data) ? existing.data : null
      const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata as Record<string, unknown> : {}
      if (existing.ok && row && (!metadata.depositId || metadata.depositId === id)) {
        const url = checkoutUrl(row.checkout_url)
        if (url && previous.status === 'pending') return json({ success: true, depositId: id, status: 'pending', checkoutUrl: url, reused: true })
        if (['completed', 'failed'].includes(previous.status)) return json({ success: true, depositId: id, status: previous.status })
      }
      return json({ success: true, depositId: id, status: previous.status, message: 'Dépôt déjà enregistré. Vérification en cours.' })
    }
    // Hosted checkout does not guarantee idempotency. An ambiguous first response must never create a second session.
    return json({ success: true, depositId: id, status: previous.status })
  }

  const rates = await getSasPayRates('payin')
  if (!rates.ok) return json({ error: 'Tarifs de dépôt SasPay indisponibles.' }, 503)
  if (!availableSasPayDepositOperators(rates.entries, country, body.amount).length) {
    return json({ error: 'Aucun réseau SasPay disponible pour ce montant et ce pays.' }, 422)
  }

  if (!deposit) {
    const { data: inserted, error: insertError } = await admin.from('deposits').insert({
      id, user_id: user.id, amount: body.amount, phone_number: phone, country_code: country,
      operator_code: null, payment_provider: 'saspay', reference: `SP-${id}`,
      status: 'pending', method: 'mobile_money',
    }).select('*').single()
    if (insertError || !inserted) return json({ error: 'Impossible d’enregistrer ce dépôt.' }, 500)
    deposit = inserted as PaymentRow
  }

  const email = user.email?.trim()
  const name = String(profile.full_name ?? user.user_metadata?.full_name ?? '').trim()
  if (!email || !name) {
    await settle(admin, 'deposit', deposit, 'failed')
    return json({ error: 'Le nom et l’adresse e-mail du compte sont nécessaires pour ouvrir le paiement SasPay.' }, 400)
  }

  const result = await sasPayRequest('/checkout-sessions/', 'payin', { method: 'POST', body: {
    amount: body.amount.toFixed(2), currency, country, customer_email: email,
    customer_name: name, customer_phone: `+${phone}`,
    description: `Dépôt ORACLYS ${id}`, return_url: returnUrl,
    metadata: { depositId: id },
  } })
  const session = result.data && !Array.isArray(result.data) ? result.data : null
  const url = checkoutUrl(session?.checkout_url)
  const sessionMetadata = session?.metadata && typeof session.metadata === 'object' ? session.metadata as Record<string, unknown> : {}
  const sameCountry = !session?.country || String(session.country).toUpperCase() === country
  const sameIntent = !sessionMetadata.depositId || sessionMetadata.depositId === id
  if (result.ok && session?.id && url && sameCountry && sameIntent && String(session.currency ?? currency).toUpperCase() === currency && Number(session.amount) === body.amount) {
    const { error: saveError } = await admin.from('deposits').update({ provider_reference: String(session.id) }).eq('id', id).eq('payment_provider', 'saspay')
    if (saveError) return json({ success: true, depositId: id, status: 'pending', message: 'Paiement créé, référence en cours de synchronisation. Ne relancez pas le dépôt.' })
    const status = await checkPayment(admin, 'deposit', { ...deposit, provider_reference: String(session.id) })
    return json({ success: true, depositId: id, status, checkoutUrl: status === 'pending' ? url : undefined })
  }
  if (result.status >= 400 && result.status < 500 && result.status !== 409) {
    await settle(admin, 'deposit', deposit, 'failed')
    return json({ error: result.error ?? 'SasPay a refusé la demande de paiement.', depositId: id, status: 'failed' }, 400)
  }
  return json({ success: true, depositId: id, status: 'pending', message: 'Réponse SasPay en attente de vérification. Ne relancez pas le dépôt.' })
}
