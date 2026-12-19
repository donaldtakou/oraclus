// Public compatibility endpoint. Expose route availability only, never merchant pricing or keys.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { adminClient, json } from '../_shared/payment-service.ts'
import { withdrawalMaintenanceActive } from '../_shared/withdrawal-maintenance.ts'
import { SASPAY_NETWORKS } from '../_shared/payment-rules.ts'
import { availableSasPayDepositOperators, availableSasPayPayoutOperators, getSasPayRates } from '../_shared/saspay-rates.ts'
import { isSasPayProduction } from '../_shared/saspay-env.ts'

async function loadCoverage() {
  const [deposits, withdrawals] = await Promise.all([getSasPayRates('payin'), getSasPayRates('payout')])
  if (!deposits.ok || !withdrawals.ok) throw new Error('Tarifs indisponibles')
  return Object.entries(SASPAY_NETWORKS).flatMap(([country, networks]) => {
    const payin = availableSasPayDepositOperators(deposits.entries, country)
    const payout = availableSasPayPayoutOperators(withdrawals.entries, country)
    return Object.keys(networks).map(operator => ({
      operator, canDeposit: payin.includes(operator), payoutConfigured: payout.includes(operator),
    }))
  })
}

let cached: { expires: number; request: ReturnType<typeof loadCoverage> } | undefined
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    if (!cached || cached.expires <= Date.now()) {
      cached = { expires: Date.now() + 60_000, request: loadCoverage() }
    }
    const [routes, maintenance] = await Promise.all([cached.request, withdrawalMaintenanceActive(adminClient())])
    const operators = Object.fromEntries(routes.map(({ operator, canDeposit, payoutConfigured }) =>
      [operator, { canDeposit, payoutConfigured, canPayout: payoutConfigured && !maintenance }]))
    return json({ provider: 'saspay', connected: true, environment: isSasPayProduction() ? 'production' : 'sandbox', maintenance, operators })
  } catch {
    return json({ provider: 'saspay', connected: false, operators: {}, error: 'Couverture SasPay momentanément indisponible.' }, 503)
  }
})
