import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { authenticateCronRequest } from '../_shared/cron-auth.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const denied = authenticateCronRequest(req)
  if (denied) return denied

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const now = new Date()
    console.log(`[${now.toISOString()}] Starting optimized daily returns processing...`)

    // Use 23.5 hours threshold for tolerance margin (catches edge cases from CRON timing)
    const thresholdHours = 23.5
    const thresholdMs = thresholdHours * 60 * 60 * 1000
    const cutoffTime = new Date(now.getTime() - thresholdMs).toISOString()

    console.log(`Cutoff time (${thresholdHours}h ago): ${cutoffTime}`)

    // STEP 1: Get all eligible investments in a single query
    // Eligible = active AND (last_credit_at is NULL and created_at <= cutoff OR last_credit_at <= cutoff)
    const { data: eligibleInvestments, error: fetchError } = await supabase
      .from('investments')
      .select('id, user_id, daily_return, days_completed, duration_days, total_return, last_credit_at, created_at')
      .eq('status', 'active')
      .or(`last_credit_at.is.null,last_credit_at.lte.${cutoffTime}`)

    if (fetchError) {
      console.error('Error fetching investments:', fetchError)
      throw fetchError
    }

    // Filter in-memory for those truly eligible (need to check created_at for null last_credit_at)
    const investmentsToProcess = (eligibleInvestments || []).filter(inv => {
      const referenceTime = inv.last_credit_at ? new Date(inv.last_credit_at) : new Date(inv.created_at)
      return referenceTime <= new Date(cutoffTime)
    })

    console.log(`Found ${investmentsToProcess.length} eligible investments to credit`)

    if (investmentsToProcess.length === 0) {
      return new Response(JSON.stringify({
        success: true,
        message: 'No investments eligible for credit at this time',
        details: {
          processed: 0,
          completed: 0,
          totalCredited: 0,
          timestamp: now.toISOString()
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      })
    }

    // STEP 2: Process all investments in batch using parallel updates
    let processedCount = 0
    let completedCount = 0
    let totalCredited = 0
    const errors: string[] = []

    // Group operations to run in parallel (batches of 5 to stay within limits)
    const batchSize = 5
    for (let i = 0; i < investmentsToProcess.length; i += batchSize) {
      const batch = investmentsToProcess.slice(i, i + batchSize)
      
      const batchPromises = batch.map(async (investment) => {
        const dailyReturn = Number(investment.daily_return)
        const daysCompleted = (investment.days_completed || 0) + 1
        const durationDays = investment.duration_days
        const isCompleted = daysCompleted >= durationDays

        try {
          const { data: credited, error } = await supabase.rpc(
            'process_investment_daily_return_once' as never,
            { p_investment_id: investment.id, p_now: now.toISOString() } as never,
          )
          if (error) throw error
          if (!credited) return { success: true, skipped: true }

          console.log(`✓ Investment ${investment.id}: Day ${daysCompleted}/${durationDays}, credited ${dailyReturn} FCFA${isCompleted ? ' [COMPLETED]' : ''}`)
          
          return { success: true, dailyReturn, isCompleted }
        } catch (err) {
          const errorMsg = `Investment ${investment.id}: ${err instanceof Error ? err.message : 'Unknown error'}`
          console.error(`✗ ${errorMsg}`)
          return { success: false, error: errorMsg }
        }
      })

      const results = await Promise.all(batchPromises)
      
      for (const result of results) {
        if (result.success && !result.skipped) {
          processedCount++
          totalCredited += result.dailyReturn || 0
          if (result.isCompleted) completedCount++
        } else if (result.error) {
          errors.push(result.error)
        }
      }
    }

    const result = {
      success: true,
      message: `Processed ${processedCount}/${investmentsToProcess.length} investments`,
      details: {
        eligible: investmentsToProcess.length,
        processed: processedCount,
        completed: completedCount,
        totalCredited: totalCredited,
        errors: errors.length > 0 ? errors : undefined,
        timestamp: now.toISOString(),
        thresholdHours: thresholdHours
      }
    }

    console.log('Daily returns processing completed:', JSON.stringify(result, null, 2))

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200
    })

  } catch (error) {
    console.error('Error in process-daily-returns:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    })
  }
})
