-- Update the investment and its wallet credit in the same transaction.
CREATE OR REPLACE FUNCTION public.process_investment_daily_return_once(
  p_investment_id uuid,
  p_now timestamptz DEFAULT now()
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_investment public.investments%ROWTYPE;
  v_days_completed integer;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;

  SELECT * INTO v_investment
  FROM public.investments
  WHERE id = p_investment_id
  FOR UPDATE;

  IF NOT FOUND OR v_investment.status <> 'active' THEN
    RETURN false;
  END IF;
  IF v_investment.daily_return IS NULL OR v_investment.daily_return < 0
     OR v_investment.duration_days IS NULL OR v_investment.duration_days < 1 THEN
    RAISE EXCEPTION 'Paramètres de rendement invalides';
  END IF;
  IF coalesce(v_investment.last_credit_at, v_investment.created_at) > p_now - interval '23 hours 30 minutes' THEN
    RETURN false;
  END IF;

  v_days_completed := coalesce(v_investment.days_completed, 0) + 1;

  UPDATE public.investments
  SET days_completed = v_days_completed,
      last_credit_at = p_now,
      status = CASE WHEN v_days_completed >= v_investment.duration_days THEN 'completed' ELSE 'active' END,
      total_return = coalesce(v_investment.total_return, 0) + v_investment.daily_return
  WHERE id = v_investment.id;

  -- This call participates in the same PostgreSQL transaction; a failure rolls back the investment update too.
  PERFORM public.credit_daily_return(v_investment.user_id, v_investment.daily_return);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.process_investment_daily_return_once(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_investment_daily_return_once(uuid, timestamptz) TO service_role;
