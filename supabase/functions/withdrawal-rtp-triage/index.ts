import { sasPayWithdrawalRoute } from '../_shared/payment-rules.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

// RTP: 30% des dépôts réels encaissés peuvent sortir, 70% restent à la plateforme
const RTP_PAYOUT_RATE = 0.30

type Candidate = {
  withdrawal_id: string
  beneficiary: string
  phone: string
  amount: number
  net_amount: number
  requested_at: string
  account_age_days: number
  previous_withdrawals: number
  total_paid_before: number
  real_deposits: number
  is_promoter: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401)

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: userData, error: userError } = await userClient.auth.getUser(
      authHeader.replace('Bearer ', ''),
    )
    if (userError || !userData?.user) return json({ error: 'Unauthorized' }, 401)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const { data: roleRow } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .eq('role', 'admin')
      .maybeSingle()
    if (!roleRow) return json({ error: 'Accès refusé: administrateur requis' }, 403)

    // ---------- 1. Budget RTP ----------
    const { data: deposits } = await admin
      .from('deposits')
      .select('user_id, amount, status, method')
      .eq('status', 'completed')

    const realDeposits = (deposits || []).filter((d) => d.method !== 'manual')
    const totalRealDeposits = realDeposits.reduce((s, d) => s + Number(d.amount || 0), 0)
    const depositsByUser = new Map<string, number>()
    for (const d of realDeposits) {
      depositsByUser.set(d.user_id, (depositsByUser.get(d.user_id) || 0) + Number(d.amount || 0))
    }

    const { data: allWithdrawals } = await admin
      .from('withdrawals')
      .select('id, user_id, amount, net_amount, status, created_at, beneficiary_name, phone_number, country_code, operator_code, payment_provider, provider_reference, pawapay_payout_id, saspay_fee_estimate, saspay_recipient_estimate')
      .order('created_at', { ascending: true })

    const withdrawals = allWithdrawals || []
    const paidStatuses = new Set(['completed', 'processing'])
    const alreadyPaid = withdrawals
      .filter((w) => paidStatuses.has(w.status))
      .reduce((s, w) => s + Number(w.net_amount ?? w.amount ?? 0), 0)

    const rtpBudgetTotal = Math.floor(totalRealDeposits * RTP_PAYOUT_RATE)
    const budgetRemaining = Math.max(rtpBudgetTotal - Math.round(alreadyPaid), 0)

    // ---------- 2. File d'attente ----------
    const pending = withdrawals.filter((w) => w.status === 'pending' && sasPayWithdrawalRoute(w))
    if (pending.length === 0) {
      return json({
        rtp: {
          rate: RTP_PAYOUT_RATE,
          totalRealDeposits,
          retainedByPlatform: totalRealDeposits - rtpBudgetTotal,
          rtpBudgetTotal,
          alreadyPaid: Math.round(alreadyPaid),
          budgetRemaining,
          pendingNetTotal: 0,
        },
        recommendations: [],
        source: 'empty',
      })
    }

    const { data: promoterRows } = await admin
      .from('user_roles')
      .select('user_id')
      .eq('role', 'promoter')
    const promoters = new Set((promoterRows || []).map((r) => r.user_id))

    const userIds = [...new Set(pending.map((w) => w.user_id))]
    const { data: profiles } = await admin
      .from('profiles')
      .select('user_id, created_at, full_name')
      .in('user_id', userIds)
    const profileByUser = new Map((profiles || []).map((p) => [p.user_id, p]))

    const now = Date.now()
    const candidates: Candidate[] = pending.map((w) => {
      const prof = profileByUser.get(w.user_id)
      const history = withdrawals.filter(
        (o) => o.user_id === w.user_id && paidStatuses.has(o.status),
      )
      const createdAt = prof?.created_at ? new Date(prof.created_at).getTime() : now
      return {
        withdrawal_id: w.id,
        beneficiary: w.beneficiary_name,
        phone: w.phone_number,
        amount: Math.round(Number(w.amount || 0)),
        net_amount: Math.round(Number(w.net_amount ?? w.amount ?? 0)),
        requested_at: w.created_at,
        account_age_days: Math.max(0, Math.round((now - createdAt) / 86400000)),
        previous_withdrawals: history.length,
        total_paid_before: Math.round(
          history.reduce((s, o) => s + Number(o.net_amount ?? o.amount ?? 0), 0),
        ),
        real_deposits: Math.round(depositsByUser.get(w.user_id) || 0),
        is_promoter: promoters.has(w.user_id),
      }
    })

    const pendingNetTotal = candidates.reduce((s, c) => s + c.net_amount, 0)

    // ---------- 3. Classement IA ----------
    let ranking: { withdrawal_id: string; priority: number; reason: string }[] = []
    let source = 'fallback'

    const apiKey = Deno.env.get('LOVABLE_API_KEY')
    if (apiKey) {
      try {
        const res = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Lovable-API-Key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-3.6-flash',
            messages: [
              {
                role: 'system',
                content:
                  "Tu es l'agent de trésorerie d'une plateforme d'investissement. " +
                  `Règle RTP: seulement ${Math.round(RTP_PAYOUT_RATE * 100)}% des dépôts réels sont payables, le reste reste à la plateforme. ` +
                  "Tu classes la file des retraits en attente par priorité de paiement. " +
                  "Priorité forte: comptes récents, utilisateurs qui n'ont jamais retiré (previous_withdrawals = 0), petits montants (payer plus de monde), utilisateurs avec de vrais dépôts. " +
                  "Priorité faible: promoteurs, gros montants, utilisateurs ayant déjà beaucoup retiré par rapport à leurs dépôts. " +
                  'Réponds UNIQUEMENT en JSON: {"ranking":[{"withdrawal_id":"...","priority":1,"reason":"courte raison en français"}]} ' +
                  'priority = 1 pour le plus prioritaire. Inclus TOUS les retraits fournis, chacun une seule fois.',
              },
              {
                role: 'user',
                content: JSON.stringify({
                  budget_restant: budgetRemaining,
                  total_demande_net: pendingNetTotal,
                  retraits: candidates,
                }),
              },
            ],
          }),
        })

        if (res.status === 429) return json({ error: "Trop de requêtes IA, réessaie dans un instant." }, 429)
        if (res.status === 402) return json({ error: 'Crédits IA épuisés.' }, 402)

        const out = await res.json()
        const raw = out?.choices?.[0]?.message?.content ?? ''
        const match = String(raw).match(/\{[\s\S]*\}/)
        const parsed = match ? JSON.parse(match[0]) : null
        if (Array.isArray(parsed?.ranking) && parsed.ranking.length > 0) {
          ranking = parsed.ranking
          source = 'ai'
        }
      } catch (e) {
        console.error('AI ranking failed, using fallback:', e)
      }
    }

    if (ranking.length === 0) {
      // Classement déterministe: jamais retiré > compte récent > petit montant
      ranking = [...candidates]
        .sort((a, b) => {
          if (a.is_promoter !== b.is_promoter) return a.is_promoter ? 1 : -1
          if ((a.previous_withdrawals === 0) !== (b.previous_withdrawals === 0)) {
            return a.previous_withdrawals === 0 ? -1 : 1
          }
          if (a.account_age_days !== b.account_age_days) return a.account_age_days - b.account_age_days
          return a.net_amount - b.net_amount
        })
        .map((c, i) => ({
          withdrawal_id: c.withdrawal_id,
          priority: i + 1,
          reason:
            (c.previous_withdrawals === 0 ? 'Premier retrait' : `${c.previous_withdrawals} retrait(s) déjà payé(s)`) +
            ` · compte de ${c.account_age_days} j` +
            (c.is_promoter ? ' · promoteur' : ''),
        }))
    }

    // ---------- 4. Application du budget ----------
    const byId = new Map(candidates.map((c) => [c.withdrawal_id, c]))
    const ordered = ranking
      .filter((r) => byId.has(r.withdrawal_id))
      .sort((a, b) => Number(a.priority) - Number(b.priority))

    // sécurise les oubliés de l'IA
    for (const c of candidates) {
      if (!ordered.some((r) => r.withdrawal_id === c.withdrawal_id)) {
        ordered.push({ withdrawal_id: c.withdrawal_id, priority: ordered.length + 1, reason: 'Non classé' })
      }
    }

    let budgetLeft = budgetRemaining
    const recommendations = ordered.map((r, i) => {
      const c = byId.get(r.withdrawal_id)!
      const fits = c.net_amount <= budgetLeft
      if (fits) budgetLeft -= c.net_amount
      return {
        withdrawal_id: c.withdrawal_id,
        beneficiary: c.beneficiary,
        phone: c.phone,
        amount: c.amount,
        net_amount: c.net_amount,
        priority: i + 1,
        decision: fits ? 'pay' : 'wait',
        reason: fits
          ? String(r.reason || '').slice(0, 160)
          : `Hors budget RTP (${budgetLeft.toLocaleString()} F restants) — ${String(r.reason || '').slice(0, 120)}`,
        account_age_days: c.account_age_days,
        previous_withdrawals: c.previous_withdrawals,
        real_deposits: c.real_deposits,
        is_promoter: c.is_promoter,
      }
    })

    return json({
      rtp: {
        rate: RTP_PAYOUT_RATE,
        totalRealDeposits: Math.round(totalRealDeposits),
        retainedByPlatform: Math.round(totalRealDeposits) - rtpBudgetTotal,
        rtpBudgetTotal,
        alreadyPaid: Math.round(alreadyPaid),
        budgetRemaining,
        budgetAfterRecommended: Math.max(budgetLeft, 0),
        pendingNetTotal,
      },
      recommendations,
      source,
    })
  } catch (error) {
    console.error('RTP triage error:', error)
    return json({ error: error instanceof Error ? error.message : 'Unknown error' }, 500)
  }
})
