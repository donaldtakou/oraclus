import { createHmac,timingSafeEqual } from 'node:crypto'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { adminClient,json,checkPayment } from '../_shared/payment-service.ts'
import { validSignatureTimestamp } from '../_shared/payment-rules.ts'
const Body=z.object({event:z.string().regex(/^(charge|payout)\.(pending|completed|failed|refund_required)$/),data:z.object({id:z.string().uuid(),metadata:z.object({depositId:z.string().uuid().optional(),withdrawalId:z.string().uuid().optional()}).optional()})})
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
  if(req.method!=='POST')return json({error:'Méthode invalide'},405)
  const secret=Deno.env.get('IBERIONPAY_WEBHOOK_SECRET');if(!secret)return json({error:'Service indisponible'},503)
  const raw=await req.text();if(raw.length>65536)return json({error:'Confirmation trop volumineuse'},413)
  const ts=req.headers.get('x-iberionpay-timestamp')??''
  if(!validSignatureTimestamp(ts,Date.now()/1000))return json({error:'Confirmation expirée'},401)
  const received=(req.headers.get('x-iberionpay-signature')??'').replace(/^sha256=/,'')
  const expected=createHmac('sha256',secret).update(`${ts}.${raw}`).digest('hex')
  const a=new TextEncoder().encode(received),b=new TextEncoder().encode(expected)
  if(a.length!==b.length||!timingSafeEqual(a,b))return json({error:'Signature invalide'},401)
  try{
    const parsed=Body.safeParse(JSON.parse(raw));if(!parsed.success)return json({error:'Confirmation invalide'},400)
    const e=parsed.data;const payout=e.event.startsWith('payout.');const table=payout?'withdrawals':'deposits';const admin=adminClient()
    let {data:row}=await admin.from(table).select('*').eq('payment_provider','iberionpay').eq('provider_reference',e.data.id).maybeSingle()
    const localId=payout?e.data.metadata?.withdrawalId:e.data.metadata?.depositId
    if(!row&&localId){
      const {data:pending}=await admin.from(table).select('*').eq('id',localId).eq('payment_provider','iberionpay').is('provider_reference',null).in('status',['pending','processing']).maybeSingle()
      if(pending){const {error}=await admin.from(table).update({provider_reference:e.data.id}).eq('id',localId).is('provider_reference',null);if(error)throw error;row={...pending,provider_reference:e.data.id}}
    }
    if(row)await checkPayment(admin,payout?'withdrawal':'deposit',row)
    return json({success:true})
  }catch{return json({error:'Confirmation momentanément indisponible'},503)}
})
