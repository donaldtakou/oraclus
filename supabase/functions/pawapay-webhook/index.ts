// Legacy callbacks remain bound to the original PawaPay provider. Only status rechecks, never new payments.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { adminClient,json,checkPayment } from '../_shared/payment-service.ts'
const Event=z.object({depositId:z.string().uuid().optional(),payoutId:z.string().uuid().optional()}).refine(e=>!!e.depositId||!!e.payoutId)
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
  try{
    const raw=await req.json();const b=z.array(Event).max(100).safeParse(Array.isArray(raw)?raw:[raw]);if(!b.success)return json({error:'Confirmation invalide'},400)
    const admin=adminClient()
    for(const e of b.data){
      const payout=!!e.payoutId
      const {data:row}=await admin.from(payout?'withdrawals':'deposits').select('*').eq('payment_provider','pawapay').eq(payout?'pawapay_payout_id':'pawapay_deposit_id',e.payoutId??e.depositId).maybeSingle()
      if(row)await checkPayment(admin,payout?'withdrawal':'deposit',row)
    }
    return json({success:true})
  }catch{return json({error:'Confirmation indisponible'},503)}
})
