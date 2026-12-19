import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { iberionRequest, terminalPaymentStatus } from './iberion.ts'
import { currencyForCountry, sasPayWithdrawalRoute, payoutKey } from './payment-rules.ts'
import { sasPayRequest } from './saspay.ts'
import { getSasPayPayoutRates, quoteSasPayPayout } from './saspay-rates.ts'
import { normalizePaymentPhone } from './payment-phone.ts'
import { pawaPayBaseUrl } from './pawapay-env.ts'
import { withdrawalMaintenanceActive, maintenanceQueue } from './withdrawal-maintenance.ts'
export const json = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type':'application/json' } })
export const adminClient = () => createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')
export async function caller(req: Request) {
  const header = req.headers.get('authorization') ?? ''
  const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: header } } })
  const { data, error } = await client.auth.getUser(header.replace(/^Bearer\s+/i,''))
  return { user: error ? null : data.user, client }
}
export async function isAdmin(admin: ReturnType<typeof adminClient>, id: string) {
  const { data, error } = await admin.from('user_roles').select('role').eq('user_id',id).eq('role','admin').maybeSingle()
  return !error && !!data
}
export type PaymentRow = { id: string; user_id: string; status: string; amount: number; net_amount?: number; payment_provider: string; provider_reference: string | null; pawapay_deposit_id?: string; pawapay_payout_id?: string; country_code?: string; operator_code?: string; phone_number?: string; beneficiary_name?: string; saspay_fee_estimate?: number | null; saspay_recipient_estimate?: number | null }
export async function settle(admin: ReturnType<typeof adminClient>, kind: 'deposit'|'withdrawal', row: PaymentRow, status: 'completed'|'failed') {
  const { error } = await admin.rpc('settle_provider_payment', { p_kind: kind, p_id: row.id, p_provider: row.payment_provider, p_status: status })
  if (error) throw new Error('Confirmation temporairement indisponible')
}
// Only existing local rows can trigger an external status query; no client amount/status is trusted.
export async function checkPayment(admin: ReturnType<typeof adminClient>, kind: 'deposit'|'withdrawal', row: PaymentRow) {
  if (!['pending','processing'].includes(row.status)) return row.status
  const table = kind==='deposit' ? 'deposits' : 'withdrawals'
  await admin.from(table).update({ last_checked_at:new Date().toISOString() }).eq('id',row.id)
  let state: 'completed'|'failed'|null = null
  if (row.payment_provider === 'iberionpay') {
    let reference = row.provider_reference
    if (!reference) {
      // Recover accepted requests whose HTTP response was lost. Never create a second charge.
      const r = await iberionRequest(kind==='deposit' ? '/charges' : '/payouts?limit=100')
      if (!r.ok) return row.status
      const root = r.data && typeof r.data === 'object' ? r.data as Record<string, unknown> : {}
      const listed = Array.isArray(r.data) ? r.data : root.items ?? root.payouts
      const items: unknown[] = Array.isArray(listed) ? listed : []
      const match = items.find((entry): entry is Record<string, unknown> => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false
        const metadata = (entry as Record<string, unknown>).metadata
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return false
        return (metadata as Record<string, unknown>)[kind==='deposit' ? 'depositId' : 'withdrawalId'] === row.id
      })
      if (!match?.id) return row.status
      reference=String(match.id)
      const { error } = await admin.from(table).update({ provider_reference:reference }).eq('id',row.id).is('provider_reference',null)
      if (error) throw new Error('Référence de paiement non enregistrée')
    }
    const r=await iberionRequest(`/${kind==='deposit'?'charges':'payouts'}/${encodeURIComponent(reference)}`)
    if (!r.ok || !r.data) { console.warn('iberion status unavailable', kind, row.id, r.status, r.error); return row.status }
    console.log('iberion status', kind, row.id, JSON.stringify({ status: r.data.status, amount: r.data.amount, net: r.data.net, gross: r.data.gross, fee: r.data.fee }))
    const value = Number(kind==='deposit' ? r.data.amount : r.data.net)
    if (!Number.isFinite(value) || value !== Number(kind==='deposit' ? row.amount : row.net_amount)) return row.status
    state=terminalPaymentStatus(String(r.data.status))
  } else if (row.payment_provider==='saspay') {
    let reference = row.provider_reference
    if (!reference && kind === 'deposit') {
      // Recover a lost hosted checkout response by our unique metadata. Never create another session.
      const sessions = await sasPayRequest('/checkout-sessions/?page_size=100', 'payin')
      const items = Array.isArray(sessions.data) ? sessions.data : sessions.data?.results
      if (!sessions.ok || !Array.isArray(items)) return row.status
      const match = items.find(item => item?.metadata?.depositId === row.id &&
        Number(item.amount) === Number(row.amount) && item.country === row.country_code &&
        item.currency === currencyForCountry(row.country_code ?? ''))
      if (!match?.id) return row.status
      reference = String(match.id)
      const { data: saved, error } = await admin.from('deposits').update({ provider_reference:reference })
        .eq('id',row.id).eq('payment_provider','saspay').is('provider_reference',null).select('id').maybeSingle()
      if (error || !saved) return row.status
    }
    if (!reference) return row.status
    if (kind === 'deposit') {
      const detail = await sasPayRequest(`/checkout-sessions/${encodeURIComponent(reference)}/`, 'payin')
      if (!detail.ok || !detail.data || Array.isArray(detail.data)) return row.status
      const checkout = detail.data
      const sameAmount = Number(checkout.amount) === Number(row.amount)
      const sameCountry = String(checkout.country ?? '').toUpperCase() === String(row.country_code ?? '').toUpperCase()
      const sameCurrency = String(checkout.currency ?? '').toUpperCase() === String(currencyForCountry(row.country_code ?? '') ?? '')
      const metadata = checkout.metadata && typeof checkout.metadata === 'object' ? checkout.metadata as Record<string, unknown> : {}
      if (String(checkout.id ?? '') !== reference || !sameAmount || !sameCountry || !sameCurrency || (metadata.depositId && metadata.depositId !== row.id)) return row.status
      const status = await sasPayRequest(`/checkout-sessions/${encodeURIComponent(reference)}/status/`, 'payin')
      if (!status.ok || !status.data || Array.isArray(status.data) || status.data.id !== reference) return row.status
      const checkoutStatus = String(status.data.status ?? '').toUpperCase()
      const transactionStatus = String(status.data.transaction_status ?? '').toUpperCase()
      if (checkoutStatus === 'PAID' && transactionStatus === 'SUCCESS') state = 'completed'
      if (['FAILED', 'CANCELLED', 'EXPIRED'].includes(checkoutStatus) || ['FAILED', 'CANCELLED'].includes(transactionStatus)) state = 'failed'
    } else {
      const result = await sasPayRequest(`/payouts/${encodeURIComponent(reference)}/verify/`, 'payout')
      if (!result.ok || !result.data || Array.isArray(result.data)) return row.status
      const payout = result.data
      if (String(payout.id ?? '') !== reference || Number(payout.requested_amount) !== Number(row.net_amount) || String(payout.currency ?? '').toUpperCase() !== String(currencyForCountry(row.country_code ?? '') ?? '')) return row.status
      if (payout.fee_charge_mode && String(payout.fee_charge_mode).toUpperCase() !== 'DEDUCTED') return row.status
      const payoutStatus = String(payout.status ?? '').toUpperCase()
      if (['SUCCESS', 'COMPLETED', 'PAID'].includes(payoutStatus)) state = 'completed'
      if (['FAILED', 'CANCELLED', 'REJECTED'].includes(payoutStatus)) state = 'failed'
    }
  } else if (row.payment_provider==='pawapay') {
    const ref=kind==='deposit' ? row.pawapay_deposit_id : row.pawapay_payout_id
    if (!ref) return row.status
    const r=await fetch(`${pawaPayBaseUrl()}/${kind==='deposit'?'deposits':'payouts'}/${encodeURIComponent(ref)}`, { headers:{ Authorization:`Bearer ${Deno.env.get('PAWAPAY_API_TOKEN') ?? ''}` }, signal:AbortSignal.timeout(15000) })
    if (!r.ok) return row.status
    const data=await r.json(); const item=Array.isArray(data)?data[0]:data?.data??data
    if (item?.status==='COMPLETED') state='completed'
    if (['FAILED','REJECTED'].includes(item?.status)) state='failed'
  }
  if (state) { await settle(admin,kind,row,state); return state }
  return row.status
}
// All payout entrypoints share this lock and a stable lifetime idempotency key.
export async function sendWithdrawal(admin: ReturnType<typeof adminClient>, row: PaymentRow) {
  const retryingSasPay = row.payment_provider === 'saspay' && row.status === 'processing' && !row.provider_reference
  if (row.status!=='pending' && !retryingSasPay) return { success:true, status:row.status, auto:false, withdrawalId:row.id }
  if (row.pawapay_payout_id || row.provider_reference) return { success:true, status:row.status, auto:false, withdrawalId:row.id, message:'Paiement déjà envoyé, vérification en cours.' }
  if (await withdrawalMaintenanceActive(admin)) return maintenanceQueue(row.id)
  const network = sasPayWithdrawalRoute(row)
  if (!network) return { success:false, error:'Ce retrait ne dispose pas d’un réseau et d’un tarif SasPay valides. Aucun envoi effectué.' }
  let phone: ReturnType<typeof normalizePaymentPhone>
  try { phone = normalizePaymentPhone(row.phone_number ?? '', row.country_code ?? '') }
  catch { return { success:false, error:'Numéro de retrait incompatible avec le pays.' } }
  const rates = await getSasPayPayoutRates()
  const amount = Number(row.net_amount)
  const quote = rates.ok ? quoteSasPayPayout(rates.entries, row.country_code ?? '', row.operator_code ?? '', amount) : null
  if (!quote || quote.feeChargeMode !== 'DEDUCTED') {
    return { success:true, auto:false, status:row.status, withdrawalId:row.id, message:'Retrait conservé en attente de vérification du tarif SasPay.' }
  }
  if (Number(row.saspay_fee_estimate) !== quote.fee || Number(row.saspay_recipient_estimate) !== quote.recipientAmount) {
    // A previous attempt may have succeeded despite a lost response. Never refund it on a pricing change.
    if (retryingSasPay) return { success:true, auto:false, status:'processing', withdrawalId:row.id, message:'Tarif modifié. Vérification du paiement en cours.' }
    return { success:false, status:'pending', withdrawalId:row.id, error:'Tarif SasPay modifié. Aucun envoi effectué. Le retrait reste en attente de remboursement.' }
  }
  const { data:locked,error }=await admin.from('withdrawals').update({ status:'processing',failure_reason:null }).eq('id',row.id).eq('payment_provider','saspay').eq('status',row.status)
    .eq('country_code',row.country_code!).eq('operator_code',row.operator_code!).eq('phone_number',row.phone_number!)
    .eq('net_amount',amount).eq('saspay_fee_estimate',quote.fee).eq('saspay_recipient_estimate',quote.recipientAmount).is('provider_reference',null).is('pawapay_payout_id',null).select('id')
  if (error || !locked?.length) return { success:false,error:'Retrait déjà en traitement' }
  const current={...row,status:'processing'}
  try {
    const payout = await sasPayRequest('/payouts/initialize/','payout',{
      method:'POST',
      idempotencyKey:payoutKey(row.id),
      body:{
        amount:amount.toFixed(2),
        currency:currencyForCountry(row.country_code ?? ''),
        country:row.country_code,
        customer:{phone:`+${phone.msisdn}`},
        method:network,
        recipient:{msisdn:phone.national},
        description:`Retrait ORACLYS ${row.id}`,
        fee_charge_mode:'DEDUCTED',
        metadata:{withdrawalId:row.id},
      },
    })
    const data = payout.data && !Array.isArray(payout.data) ? payout.data : null
    if (payout.ok && data?.id) {
      const reference=String(data.id)
      const { error:saveError }=await admin.from('withdrawals').update({ provider_reference:reference }).eq('id',row.id).eq('status','processing')
      if (saveError) throw new Error('Référence SasPay à vérifier')
      const status=await checkPayment(admin,'withdrawal',{ ...current,provider_reference:reference })
      return { success:true,auto:true,status,withdrawalId:row.id,payoutId:reference,providerFee:quote.fee,recipientAmount:quote.recipientAmount,message:status==='completed'?'Retrait payé.':status==='failed'?'Retrait refusé, montant remboursé.':'Retrait envoyé, confirmation en cours.' }
    }
    if (!retryingSasPay && payout.status>=400 && payout.status<500 && payout.status!==409) {
      await admin.from('withdrawals').update({ status:'pending',failure_reason:payout.error ?? 'SasPay a refusé le retrait' }).eq('id',row.id).eq('status','processing').is('provider_reference',null)
      return { success:false,auto:false,status:'pending',withdrawalId:row.id,error:payout.error ?? 'SasPay a refusé le retrait.' }
    }
    return { success:true,auto:false,status:'processing',withdrawalId:row.id,message:'Retrait transmis. Confirmation en cours ; ne faites pas une deuxième demande.' }
  } catch {
    return { success:true,auto:false,status:'processing',withdrawalId:row.id,message:'Retrait enregistré. Vérification en cours ; ne faites pas une deuxième demande.' }
  }
}
