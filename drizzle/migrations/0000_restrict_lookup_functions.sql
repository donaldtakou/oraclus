CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN _user_id IS NOT DISTINCT FROM auth.uid()
      OR COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated')
      OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
    THEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    ELSE false END
$$;

CREATE OR REPLACE FUNCTION public.get_credit_score(p_user_id uuid)
 RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_profile_id uuid; v_refs int := 0;
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated')
     AND auth.uid() IS DISTINCT FROM p_user_id AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  SELECT id INTO v_profile_id FROM profiles WHERE user_id = p_user_id;
  IF v_profile_id IS NULL THEN RETURN 100; END IF;
  SELECT COUNT(*) INTO v_refs FROM profiles WHERE referred_by = v_profile_id;
  RETURN GREATEST(LEAST(100 + v_refs, 200), 0);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_balance_without_commissions(p_user_id uuid)
 RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_balance NUMERIC; v_total_commissions NUMERIC; v_total_withdrawn NUMERIC; v_locked NUMERIC;
BEGIN
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated')
     AND auth.uid() IS DISTINCT FROM p_user_id AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  SELECT balance INTO v_balance FROM profiles WHERE user_id = p_user_id;
  SELECT COALESCE(SUM(amount), 0) INTO v_total_commissions FROM commissions WHERE referrer_id = p_user_id AND status = 'completed';
  SELECT COALESCE(SUM(amount), 0) INTO v_total_withdrawn FROM withdrawals WHERE user_id = p_user_id AND status IN ('completed', 'pending', 'processing');
  v_locked := GREATEST(COALESCE(v_total_commissions,0) - COALESCE(v_total_withdrawn,0), 0);
  RETURN GREATEST(COALESCE(v_balance,0) - v_locked, 0);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_credit_score(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.get_balance_without_commissions(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.get_active_referrals_count(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.crash_round_activity(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_referrals_count(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.crash_round_activity(uuid) TO service_role;