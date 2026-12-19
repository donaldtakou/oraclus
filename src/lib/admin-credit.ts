import { supabase } from '@/integrations/supabase/client';

interface AdminCreditArgs {
  p_user_id: string;
  p_amount: number;
  p_reason: string;
  p_withdrawable: boolean;
}

export async function grantAdminCredit(args: AdminCreditArgs) {
  const { error } = await supabase.rpc('admin_credit_user_with_options', args);
  if (error) throw new Error(error.message);
}