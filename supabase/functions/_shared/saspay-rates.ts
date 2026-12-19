import { sasPayRequest } from './saspay.ts'
import { currencyForCountry, sasPayNetwork, SASPAY_NETWORKS } from './payment-rules.ts'

export type RateEntry = { country: string; network: string; payin: Record<string, unknown>; payout: Record<string, unknown> }
export type SasPayPayoutQuote = { country: string; network: string; amount: number; fee: number; recipientAmount: number; feeChargeMode: 'DEDUCTED' }

function stringField(value: unknown, names: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
  const record = value as Record<string, unknown>
  for (const name of names) if (typeof record[name] === 'string') return String(record[name]).trim()
  return ''
}

function flattenRates(input: unknown, inheritedCountry = ''): RateEntry[] {
  if (Array.isArray(input)) return input.flatMap(item => flattenRates(item, inheritedCountry))
  if (!input || typeof input !== 'object') return []
  const row = input as Record<string, unknown>
  const country = (stringField(row, ['country_code', 'countryCode', 'country', 'iso2']) || inheritedCountry).toUpperCase()
  const network = stringField(row, ['network_code', 'networkCode', 'network', 'method', 'operator_code', 'operatorCode']).toLowerCase()
  const payout = row.payout && typeof row.payout === 'object' && !Array.isArray(row.payout)
    ? row.payout as Record<string, unknown>
    : null
  const payin = row.payin && typeof row.payin === 'object' && !Array.isArray(row.payin)
    ? row.payin as Record<string, unknown> : null
  if (payout || payin) {
    if (!country || !network || row.currency !== currencyForCountry(country)) return []
    return [{ country, network, payin: payin ?? {}, payout: payout ?? {} }]
  }
  return Object.values(row).flatMap(value => flattenRates(value, country))
}

export async function getSasPayRates(purpose: 'payin' | 'payout') {
  const response = await sasPayRequest('/pricing/my-rates/', purpose)
  if (!response.ok || !response.data) return { ok: false as const, error: response.error ?? 'Tarification SasPay indisponible', entries: [] as RateEntry[] }
  return { ok: true as const, entries: flattenRates(response.data), error: null }
}

export const getSasPayPayoutRates = () => getSasPayRates('payout')

function validPayoutTier(tier: Record<string, unknown>, payout: Record<string, unknown>) {
  return (tier.fee_charge_mode ?? payout.fee_charge_mode) === 'DEDUCTED' &&
    [tier.percent, tier.fixed, tier.floor_amount ?? 0, tier.cap_amount ?? 0].every(value =>
      (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
      Number.isFinite(Number(value)) && Number(value) >= 0)
}

function matchingTiers(direction: Record<string, unknown>, country: string, amount?: number) {
  if (direction.available !== true || !Array.isArray(direction.tiers)) return []
  return direction.tiers.filter((tier): tier is Record<string, unknown> => {
    if (!tier || typeof tier !== 'object' || tier.currency !== currencyForCountry(country)) return false
    const min = Number(tier.min_amount)
    const max = tier.max_amount == null ? Infinity : Number(tier.max_amount)
    return Number.isFinite(min) && min >= 0 && max >= min &&
      (amount === undefined || (amount >= min && amount <= max))
  })
}

export function availableSasPayDepositOperators(entries: RateEntry[], country: string, amount?: number) {
  return Object.entries(SASPAY_NETWORKS[country] ?? {}).filter(([, network]) =>
    entries.some(row => row.country === country && row.network === network &&
      matchingTiers(row.payin, country, amount).some(t => Number(t.min_amount) <= 500000 && Number(t.max_amount ?? Infinity) >= 2000))
  ).map(([operator]) => operator)
}

export function availableSasPayPayoutOperators(entries: RateEntry[], country: string) {
  return Object.entries(SASPAY_NETWORKS[country] ?? {}).filter(([, network]) =>
    entries.some(row => row.country === country && row.network === network &&
      matchingTiers(row.payout, country).some(t => validPayoutTier(t, row.payout) &&
        Number(t.min_amount) <= 425000 && Number(t.max_amount ?? Infinity) >= 1700))
  ).map(([operator]) => operator)
}

export function quoteSasPayPayout(entries: RateEntry[], country: string, operator: string, amount: number): SasPayPayoutQuote | null {
  const code = country.toUpperCase()
  const network = sasPayNetwork(code, operator, 'payout')
  if (!network || !Number.isSafeInteger(amount) || amount <= 0) return null
  const row = entries.find(entry => entry.country === code && entry.network === network && entry.payout.available === true)
  if (!row) return null
  const tiers = matchingTiers(row.payout, code, amount)
  if (tiers.length !== 1) return null
  const [tier] = tiers
  if (!validPayoutTier(tier, row.payout)) return null

  const percent = Number(tier.percent ?? 0)
  const fixed = Number(tier.fixed ?? 0)
  const floor = Number(tier.floor_amount ?? 0)
  const cap = tier.cap_amount == null ? Number.POSITIVE_INFINITY : Number(tier.cap_amount)
  if (![percent, fixed, floor].every(Number.isFinite) || Number.isNaN(cap) || percent < 0 || fixed < 0 || floor < 0 || cap < 0) return null
  const fee = Math.ceil(Math.min(cap, Math.max(floor, amount * percent / 100 + fixed)))
  if (!Number.isSafeInteger(fee) || fee < 0 || fee >= amount) return null
  return { country: code, network, amount, fee, recipientAmount: amount - fee, feeChargeMode: 'DEDUCTED' }
}
