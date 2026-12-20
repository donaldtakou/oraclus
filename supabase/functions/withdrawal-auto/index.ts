import { sendWithdrawal } from '../_shared/payment-service.ts'
import { currencyForCountry, sasPayNetwork, supportsSasPayCountry } from '../_shared/payment-rules.ts'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { normalizePaymentPhone } from '../_shared/payment-phone.ts'
import { withdrawalMaintenanceActive, maintenanceQueue, WITHDRAWAL_QUEUED_MESSAGE } from '../_shared/withdrawal-maintenance.ts'
import { getSasPayPayoutRates, quoteSasPayPayout } from '../_shared/saspay-rates.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const MIN_AMOUNT = 2000
const FEE_PERCENT = 15
const RTP_SHARE = 0.3
type BudgetDeposit = { amount: number | null; method: string | null; status: string | null }
type BudgetWithdrawal = { net_amount: number | null; amount: number | null; status: string | null }
type RoleRow = { role: string }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Non authentifié' }, 401)

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: userData, error: userErr } = await userClient.auth.getUser(
      authHeader.replace('Bearer ', ''),
    )
    if (userErr || !userData?.user) return json({ error: 'Non authentifié' }, 401)
    const userId = userData.user.id

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // ---------- 1. Validation de l'entrée ----------
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const parsed = z.object({ amount:z.number().int(),phone:z.string().min(8).max(24),beneficiaryName:z.string().min(2).max(80),operatorCode:z.string(),countryCode:z.string(),expectedSasPayFee:z.number().int().optional(),expectedSasPayRecipient:z.number().int().optional() }).safeParse(body)
    if (!parsed.success) return json({ error:'Vérifiez le pays, l’opérateur, le montant et le bénéficiaire.' },400)
    const amount = parsed.data.amount
    const phoneRaw = String(body.phone ?? '')
    const beneficiaryName = String(body.beneficiaryName ?? '').trim()
    const operatorCode = String(body.operatorCode ?? '').toUpperCase()
    const countryCode = String(body.countryCode ?? '').toUpperCase()

    if (!supportsSasPayCountry(countryCode) || !sasPayNetwork(countryCode,operatorCode,'payout') || !currencyForCountry(countryCode)) return json({ error: 'Retraits SasPay indisponibles pour ce pays ou ce réseau.' }, 400)
    if (!Number.isFinite(amount) || amount < MIN_AMOUNT) {
      return json({ error: `Montant minimum ${MIN_AMOUNT} FCFA` }, 400)
    }
    if (amount > 500000) return json({ error: 'Montant maximum 500 000 FCFA' }, 400)
    if (amount % 100 !== 0) return json({ error: 'Le montant doit être un multiple de 100 FCFA' }, 400)
    if (beneficiaryName.length < 2 || beneficiaryName.length > 80) {
      return json({ error: 'Nom du bénéficiaire invalide' }, 400)
    }

    // Numéro : normalisation + longueur exacte selon le pays
    let msisdn: string
    try {
      msisdn = normalizePaymentPhone(phoneRaw, countryCode).msisdn
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Numéro invalide' }, 400)
    }

    const fee = Math.round((amount * FEE_PERCENT) / 100)
    const netAmount = amount - fee
    if (netAmount <= 0) return json({ error: 'Montant net invalide' }, 400)
    const rates = await getSasPayPayoutRates()
    const payoutQuote = rates.ok ? quoteSasPayPayout(rates.entries,countryCode,operatorCode,netAmount) : null
    if (!payoutQuote) return json({ error: rates.error ?? 'Le tarif SasPay DEDUCTED est indisponible pour ce retrait. Aucun montant n’a été débité.' }, 503)
    if (parsed.data.expectedSasPayFee !== payoutQuote.fee || parsed.data.expectedSasPayRecipient !== payoutQuote.recipientAmount) {
      return json({ error: 'Le tarif SasPay a changé. Vérifiez le nouveau montant reçu avant de confirmer.', quote: payoutQuote }, 409)
    }

    const { data: profile, error: profileError } = await admin.from('profiles').select('country_code').eq('user_id',userId).maybeSingle()
    if (profileError || !profile) return json({ error: 'Profil de paiement introuvable.' }, 403)
    if (String(profile?.country_code ?? '').toUpperCase() !== countryCode) {
      const { data: roleData } = await admin.from('user_roles').select('role').eq('user_id',userId)
      const roles = (roleData ?? []) as RoleRow[]
      if (!roles.some(role => ['promoter','admin'].includes(String(role.role)))) return json({ error: 'Pays de retrait non autorisé pour ce compte.' },403)
    }

    // ---------- 2. Budget RTP 30% (automatique, non modifiable) ----------
    // A missing quote column would strand a debited withdrawal before the provider call.
    const [{ data: deps, error: depositsError }, { data: paid, error: withdrawalsError }, schema] = await Promise.all([
      admin.from('deposits').select('amount, method, status').eq('status', 'completed'),
      admin.from('withdrawals').select('net_amount, amount, status'),
      admin.from('withdrawals').select('saspay_fee_estimate,saspay_recipient_estimate').limit(0),
    ])
    if (schema.error || !Array.isArray(schema.data) || depositsError || withdrawalsError || !Array.isArray(deps) || !Array.isArray(paid)) {
      return json({ error: 'Impossible de vérifier les conditions de retrait. Aucun montant n’a été débité.' }, 503)
    }
    const depositRows = (deps ?? []) as BudgetDeposit[]
    const withdrawalRows = (paid ?? []) as BudgetWithdrawal[]
    const realDeposits = depositRows
      .filter(deposit => deposit.method !== 'manual')
      .reduce((sum, deposit) => sum + Number(deposit.amount || 0), 0)
    const alreadyPaid = withdrawalRows
      .filter(withdrawal => ['completed', 'processing'].includes(String(withdrawal.status)))
      .reduce((sum, withdrawal) => sum + Number(withdrawal.net_amount ?? withdrawal.amount ?? 0), 0)
    const rtpBudget = Math.floor(realDeposits * RTP_SHARE)
    const remainingBudget = Math.max(rtpBudget - alreadyPaid, 0)

    // Exemption : les promoteurs (et admins) ne sont pas limités par le budget RTP
    const { data: roleRows } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
    const isExempt = ((roleRows ?? []) as RoleRow[]).some(role => ['promoter', 'admin'].includes(String(role.role)))


    // ---------- 3. Enregistrement + débit atomique ----------
    const { data: withdrawalId, error: rpcErr } = await userClient.rpc('request_withdrawal', {
      p_amount: amount,
      p_fee: fee,
      p_net_amount: netAmount,
      p_phone_number: msisdn,
      p_beneficiary_name: beneficiaryName,
      p_operator_code: operatorCode,
      p_country_code: countryCode,
    })
    if (rpcErr || !withdrawalId) {
      return json({ error: rpcErr?.message || 'Impossible de créer le retrait' }, 400)
    }

    const { data: saved, error: providerError } = await admin.from('withdrawals').update({
      payment_provider:'saspay', saspay_fee_estimate:payoutQuote.fee, saspay_recipient_estimate:payoutQuote.recipientAmount,
    }).eq('id',withdrawalId).eq('status','pending').eq('payment_provider','saspay').select('id').maybeSingle()
    if (providerError || !saved) return json({ success:true, auto:false, message:'Retrait enregistré. Vérification du tarif en attente. Ne faites pas de deuxième demande.', withdrawalId, status:'pending' })

    if (await withdrawalMaintenanceActive(admin)) return json(maintenanceQueue(withdrawalId))

    const queued = async (reason: string) => {
      await admin.from('withdrawals').update({ failure_reason: reason }).eq('id', withdrawalId)
      return json({
        success: true,
        auto: false,
        withdrawalId,
        status: 'pending',
        message: WITHDRAWAL_QUEUED_MESSAGE,
        reason,
      })
    }

    if (!isExempt && netAmount > remainingBudget) {
      return queued(
        `File d'attente RTP : budget restant ${remainingBudget} FCFA (30% des dépôts réels)`,
      )
    }


    const {data:w}=await admin.from('withdrawals').select('*').eq('id',withdrawalId).single()
    if (!w) return queued('Retrait enregistré, vérification nécessaire')
    const result = await sendWithdrawal(admin, w)
    if (!result.success && result.status !== 'failed') {
      // The request has already debited the wallet. Keep the user out of the submission form.
      return queued(('error' in result && result.error) || 'Vérification SasPay requise')
    }
    return json(result)
  } catch (error) {
    console.error('withdrawal-auto error:', error)
    return json({ error: error instanceof Error ? error.message : 'Erreur inconnue' }, 500)
  }
})
