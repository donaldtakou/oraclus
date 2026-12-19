import { authenticateCronRequest } from '../_shared/cron-auth.ts'
import { sendWithdrawal } from '../_shared/payment-service.ts'
import { sasPayWithdrawalRoute } from '../_shared/payment-rules.ts'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { withdrawalMaintenanceActive, WITHDRAWAL_MAINTENANCE_MESSAGE } from '../_shared/withdrawal-maintenance.ts'
import type { PaymentRow } from '../_shared/payment-service.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const RTP_SHARE = 0.3
type DepositBudgetRow = { amount: number | null; method: string | null }
type RetryWithdrawalRow = PaymentRow & { created_at: string }
type RoleRow = { user_id: string; role: string }

// Relance automatique des retraits restés en attente (budget RTP épuisé, refus temporaire...)
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )
    // Only the scheduler (cron secret) or an admin may trigger payouts.
    if (authenticateCronRequest(req.clone())) {
      const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
      const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } }
      if (!u?.user) return json({ error: 'Unauthorized' }, 401)
      const { data: isAdmin } = await admin.rpc('has_role', { _user_id: u.user.id, _role: 'admin' })
      if (!isAdmin) return json({ error: 'Forbidden' }, 403)
    }
    if (await withdrawalMaintenanceActive(admin)) return json({ success: true, maintenance: true, paid: 0, paidIds: [], skipped: [], message: WITHDRAWAL_MAINTENANCE_MESSAGE })

    const [{ data: deps }, { data: all }] = await Promise.all([
      admin.from('deposits').select('amount, method').eq('status', 'completed'),
      admin.from('withdrawals').select('*'),
    ])

    const depositRows = (deps ?? []) as DepositBudgetRow[]
    const withdrawalRows = (all ?? []) as RetryWithdrawalRow[]
    const realDeposits = depositRows
      .filter(deposit => deposit.method !== 'manual')
      .reduce((sum, deposit) => sum + Number(deposit.amount || 0), 0)
    const alreadyPaid = withdrawalRows
      .filter(withdrawal => ['completed', 'processing'].includes(String(withdrawal.status)))
      .reduce((sum, withdrawal) => sum + Number(withdrawal.net_amount ?? withdrawal.amount ?? 0), 0)

    let remaining = Math.max(Math.floor(realDeposits * RTP_SHARE) - alreadyPaid, 0)

    // Promoteurs (et admins) : exemptés du budget RTP
    const { data: exemptRows } = await admin
      .from('user_roles')
      .select('user_id, role')
      .in('role', ['promoter', 'admin'])
    const exemptIds = new Set(((exemptRows ?? []) as RoleRow[]).map(row => String(row.user_id)))

    // Priorité : les plus anciennes demandes, puis les petits montants (payer plus de monde)
    const pending = withdrawalRows
      .filter(withdrawal => String(withdrawal.status) === 'pending' || (withdrawal.payment_provider === 'saspay' && String(withdrawal.status) === 'processing' && !withdrawal.provider_reference && !withdrawal.pawapay_payout_id))
      .sort((a, b) => {
        const t = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        return t !== 0 ? t : Number(a.net_amount ?? a.amount) - Number(b.net_amount ?? b.amount)
      })

    const paidNow: string[] = []
    const skipped: { id: string; reason: string }[] = []

    for (const w of pending) {
      const net = Math.round(Number(w.net_amount ?? w.amount ?? 0))
      const isRetrying = w.status === 'processing'
      if (!sasPayWithdrawalRoute(w) || net <= 0) {
        skipped.push({ id: w.id, reason: 'Données de paiement incomplètes' })
        continue
      }
      const isExempt = exemptIds.has(String(w.user_id))
      if (!isRetrying && !isExempt && net > remaining) {
        skipped.push({ id: w.id, reason: `Budget RTP restant ${remaining} FCFA` })
        continue
      }

      const result=await sendWithdrawal(admin,w)
      if (result.auto) { if (!isExempt) remaining-=net; paidNow.push(w.id) }
      else skipped.push({id:w.id,reason:('error' in result ? result.error : result.message) ?? 'Paiement en attente'})
    }

    return json({
      success: true,
      realDeposits,
      rtpBudget: Math.floor(realDeposits * RTP_SHARE),
      alreadyPaid,
      remainingBudget: remaining,
      paid: paidNow.length,
      paidIds: paidNow,
      skipped,
    })
  } catch (error) {
    console.error('withdrawal-auto-retry error:', error)
    return json({ error: error instanceof Error ? error.message : 'Erreur inconnue' }, 500)
  }
})
