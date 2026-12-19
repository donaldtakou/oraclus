import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { caller,adminClient,isAdmin,json,checkPayment } from '../_shared/payment-service.ts'
import { supportsSasPayCountry, currencyForCountry } from '../_shared/payment-rules.ts'
import { sasPayRequest } from '../_shared/saspay.ts'
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
  try{
    const {user}=await caller(req);if(!user)return json({error:'Non authentifié'},401)
    const admin=adminClient();if(!await isAdmin(admin,user.id))return json({error:'Administrateur requis'},403)
    const b=z.union([z.object({mode:z.literal('balances')}),z.object({withdrawalId:z.string().uuid()})]).safeParse(await req.json().catch(()=>null))
    if(!b.success)return json({error:'Référence invalide'},400)
    if('mode' in b.data){
      const r = await sasPayRequest('/merchant-balances/?page_size=100', 'payout')
      const rows = Array.isArray(r.data) ? r.data : r.data?.results
      if (!r.ok || !Array.isArray(rows)) return json({error:'Soldes SasPay indisponibles'},502)
      const balances = rows.flatMap(row => {
        const country = String(row?.country ?? '').toUpperCase()
        if (!supportsSasPayCountry(country) || currencyForCountry(country) !== row.currency ||
            row.available_amount == null || !Number.isFinite(Number(row.available_amount))) return []
        return [{ country, currency: row.currency, balance: Number(row.available_amount), frozen: row.is_frozen === true }]
      })
      return json({success:true,balances})
    }
    const {data:w}=await admin.from('withdrawals').select('*').eq('id',b.data.withdrawalId).maybeSingle();if(!w)return json({error:'Retrait introuvable'},404)
    const status=await checkPayment(admin,'withdrawal',w)
    return json({success:true,status,pawapayStatus:status.toUpperCase(),provider:w.payment_provider})
  }catch{return json({error:'Vérification momentanément indisponible'},503)}
})
