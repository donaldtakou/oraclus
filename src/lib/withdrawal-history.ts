import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

const fields = 'id,amount,status,created_at,net_amount';

export async function readWithdrawalHistory(client: SupabaseClient<Database>, userId: string) {
  const result = await client.from('withdrawals')
    .select(`${fields},saspay_recipient_estimate,saspay_fee_estimate`)
    .eq('user_id', userId).order('created_at', { ascending: false });
  if (!result.error) return result.data;

  // Older databases have net_amount but no SasPay quote columns. Never retry a write.
  if (result.error.code !== '42703' || !/\bsaspay_(recipient|fee)_estimate\b/.test(result.error.message)) {
    throw result.error;
  }
  const legacy = await client.from('withdrawals').select(fields)
    .eq('user_id', userId).order('created_at', { ascending: false });
  if (legacy.error) throw legacy.error;
  return legacy.data.map(row => ({ ...row, saspay_recipient_estimate: null, saspay_fee_estimate: null }));
}
