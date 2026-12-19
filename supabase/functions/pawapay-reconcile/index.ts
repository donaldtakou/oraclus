// Compatibility schedule name: checks SasPay and already-issued transactions from previous providers.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { authenticateCronRequest } from '../_shared/cron-auth.ts'
import { adminClient,json,checkPayment } from '../_shared/payment-service.ts'
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
  const denied=authenticateCronRequest(req);if(denied)return new Response(await denied.text(),{status:denied.status,headers:corsHeaders})
  const admin=adminClient();let checked=0,errors=0
  for(const kind of ['deposit','withdrawal'] as const){
    const {data:rows,error}=await admin.from(kind==='deposit'?'deposits':'withdrawals').select('*').in('status',['pending','processing']).order('last_checked_at',{ascending:true,nullsFirst:true}).limit(10)
    if(error){errors++;continue}
    for(const row of rows??[]){try{await checkPayment(admin,kind,row);checked++}catch{errors++}}
  }
  return json({checked,errors},errors?503:200)
})
