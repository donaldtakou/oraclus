// Compatibility endpoint; provider-aware dispatch keeps older issued rows attached to their original provider.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { caller,adminClient,isAdmin,json,sendWithdrawal } from '../_shared/payment-service.ts'
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders})
  try{
    const {user}=await caller(req);if(!user)return json({error:'Non authentifié'},401)
    const admin=adminClient();if(!await isAdmin(admin,user.id))return json({error:'Administrateur requis'},403)
    const b=z.object({withdrawalId:z.string().uuid()}).safeParse(await req.json().catch(()=>null))
    if(!b.success)return json({error:'Référence de retrait invalide'},400)
    const {data:w}=await admin.from('withdrawals').select('*').eq('id',b.data.withdrawalId).maybeSingle()
    if(!w)return json({error:'Retrait introuvable'},404)
    const result=await sendWithdrawal(admin,w);return json(result,result.success?200:400)
  }catch{return json({error:'Service de paiement indisponible'},503)}
})
