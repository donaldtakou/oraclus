import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'

// Sends tonight's gift code to the fixed admin address. Safe to call repeatedly:
// the code is created once per day and the send is deduped per date.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data, error } = await supabase.rpc('ensure_today_gift_code')
    if (error) return json({ error: error.message }, 500)
    if (!data?.code) return json({ sent: false, reason: 'before_21h' })
    const [y, m, d] = String(data.code_date).split('-')
    const result = await sendTemplateEmail('daily-gift-code', 'jobelkom22@gmail.com', {
      templateData: { code: data.code, date: `${d}/${m}` },
      idempotencyKey: `daily-gift-code-${data.code_date}`,
    })
    return json(result)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
