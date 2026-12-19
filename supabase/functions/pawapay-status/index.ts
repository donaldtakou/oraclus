import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { caller,adminClient,isAdmin,json,checkPayment } from '../_shared/payment-service.ts'
import { sasPayRequest } from '../_shared/saspay.ts'
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
  try{
    const {user}=await caller(req);if(!user)return json({error:'Non authentifié'},401)
    const b=z.object({depositId:z.string().uuid()}).safeParse(await req.json().catch(()=>null));if(!b.success)return json({error:'Référence invalide'},400)
    const admin=adminClient();const {data:d}=await admin.from('deposits').select('*').eq('id',b.data.depositId).maybeSingle()
    if(!d || (d.user_id !== user.id && !await isAdmin(admin,user.id)))return json({error:'Dépôt introuvable'},404)
    if (d.method === 'manual') return json({status:d.status,source:'manual'})
    const status=await checkPayment(admin,'deposit',d)
    let checkoutUrl: string | undefined
    if (d.user_id === user.id && d.payment_provider==='saspay' && status==='pending' && d.provider_reference) {
      const session=await sasPayRequest(`/checkout-sessions/${encodeURIComponent(d.provider_reference)}/`,'payin')
      const data=session.data && !Array.isArray(session.data) ? session.data : null
      if (session.ok && typeof data?.checkout_url==='string') {
        try { const url=new URL(data.checkout_url); if (url.protocol==='https:' && (url.hostname==='saspay.me'||url.hostname.endsWith('.saspay.me'))) checkoutUrl=url.toString() } catch { /* ignore invalid provider URL */ }
      }
    }
    return json({status,source:d.payment_provider,checkoutUrl})
  }catch{return json({error:'Vérification momentanément indisponible'},503)}
})
