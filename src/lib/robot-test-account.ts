import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';

const purchaseSchema = z.object({
  id: z.string().uuid(),
  robot_id: z.number().int().min(1).max(8),
  price: z.number(),
  sessions_completed: z.number().int().min(0).max(29),
  status: z.enum(['active', 'completed']),
  started_at: z.string(),
  completed_at: z.string().nullable(),
});

const accountSchema = z.object({
  balance: z.number().finite().nonnegative(),
  purchases: z.array(purchaseSchema),
});

export type RobotTestAccount = z.infer<typeof accountSchema>;

export async function getRobotTestAccount(): Promise<RobotTestAccount> {
  const { data, error } = await supabase.rpc('get_robot_test_account' as never);
  if (error) throw new Error(error.message);
  return accountSchema.parse(data);
}

export async function creditRobotTestBalance(args: { userId: string; amount: number; reason: string }) {
  const { error } = await supabase.rpc('admin_credit_robot_test_balance' as never, {
    p_user_id: args.userId,
    p_amount: args.amount,
    p_reason: args.reason,
  } as never);
  if (error) throw new Error(error.message);
}

export async function purchaseRobotForTest(robotId: number): Promise<string> {
  const { data, error } = await supabase.rpc('purchase_robot_for_test' as never, { p_robot_id: robotId } as never);
  if (error) throw new Error(error.message);
  return z.string().uuid().parse(data);
}

export async function recordRobotTestSession(purchaseId: string, sessionDay: number) {
  const sessionDate = new Date(sessionDay * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await supabase.rpc('record_robot_test_session' as never, {
    p_purchase_id: purchaseId,
    p_session_day: sessionDate,
  } as never);
  if (error) throw new Error(error.message);
  if (typeof data !== 'number' || !Number.isFinite(data) || data < 0) throw new Error('Réponse de récompense invalide');
  return data;
}
