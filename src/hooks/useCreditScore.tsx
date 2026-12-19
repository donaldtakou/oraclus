import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export const useCreditScore = () => {
  const { user } = useAuth();
  const [score, setScore] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.rpc('get_credit_score', { p_user_id: user.id });
    if (typeof data === 'number') setScore(data);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const status =
    score === null
      ? 'loading'
      : score < 20
        ? 'suspended'
        : score < 40
          ? 'limited'
          : 'normal';

  return { score, status, refresh: load };
};
