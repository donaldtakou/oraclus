import { z } from 'npm:zod@3'
import { caller, json } from '../_shared/payment-service.ts'
import { supportsSasPayCountry } from '../_shared/payment-rules.ts'
import { availableSasPayPayoutOperators, getSasPayPayoutRates, quoteSasPayPayout } from '../_shared/saspay-rates.ts'

const bodySchema = z.object({
  countryCode: z.string().length(2),
  operatorCode: z.string().optional(),
  amount: z.number().int().positive().optional(),
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' } })
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405)
  const { user } = await caller(req)
  if (!user) return json({ error: 'Non authentifié' }, 401)
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Demande de tarif invalide.' }, 400)
  const { countryCode, operatorCode, amount } = parsed.data
  const country = countryCode.toUpperCase()
  if (!supportsSasPayCountry(country)) return json({ success: true, operators: [], reason: 'Pays non pris en charge par SasPay.' })
  const rates = await getSasPayPayoutRates()
  if (!rates.ok) return json({ error: 'Tarifs SasPay momentanément indisponibles.' }, 503)
  const operators = availableSasPayPayoutOperators(rates.entries, country)
  if (!operatorCode && amount === undefined) return json({ success: true, operators })
  if (!operatorCode || amount === undefined) return json({ error: 'Opérateur et montant requis pour calculer les frais.' }, 400)
  const quote = quoteSasPayPayout(rates.entries, country, operatorCode.toUpperCase(), amount)
  if (!quote) return json({ error: 'Aucun tarif SasPay disponible en mode frais déduits pour cet opérateur et ce montant.' }, 422)
  return json({ success: true, operators, quote })
})
