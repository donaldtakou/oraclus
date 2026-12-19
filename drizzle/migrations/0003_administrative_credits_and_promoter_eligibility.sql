-- Administrative credits and promoter eligibility: never create referral earnings from administrative funds.
CREATE OR REPLACE FUNCTION public.admin_manual_deposit(p_user_id uuid, p_amount numeric, p_reason text DEFAULT 'Dépôt manuel admin')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_deposit_id uuid; v_phone text; v_country text;
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(), 'admin'), false) THEN RAISE EXCEPTION 'Accès refusé: administrateur requis'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 100000000 OR p_amount::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Montant invalide'; END IF;
  SELECT phone_number, country_code INTO v_phone, v_country FROM public.profiles WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Utilisateur introuvable'; END IF;
  INSERT INTO public.deposits(user_id, amount, phone_number, country_code, status, method, reference, operator_code, pawapay_deposit_id, is_first_deposit)
  VALUES (p_user_id, p_amount, v_phone, v_country, 'completed', 'manual', 'ADMIN-' || gen_random_uuid()::text, 'ADMIN', 'MANUAL-' || gen_random_uuid()::text, false)
  RETURNING id INTO v_deposit_id;
  UPDATE public.profiles SET balance = balance + p_amount, updated_at = now() WHERE user_id = p_user_id;
  INSERT INTO public.user_roles(user_id, role)
  SELECT p_user_id, 'promoter' WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role IN ('admin','promoter'))
  ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'admin.manual_deposit', 'deposit', v_deposit_id::text, jsonb_build_object('user_id', p_user_id, 'amount', p_amount, 'reason', left(coalesce(p_reason,''),500), 'withdrawable', false));
  RETURN v_deposit_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_credit_user(p_user_id uuid, p_amount numeric, p_reason text DEFAULT 'Crédit manuel admin')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(), 'admin'), false) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 100000000 OR p_amount::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Montant invalide'; END IF;
  UPDATE public.profiles SET balance = balance + p_amount, updated_at = now() WHERE user_id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Utilisateur introuvable'; END IF;
  INSERT INTO public.user_roles(user_id, role)
  SELECT p_user_id, 'promoter' WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role IN ('admin','promoter'))
  ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'admin.credit', 'profile', p_user_id::text, jsonb_build_object('amount', p_amount, 'reason', left(coalesce(p_reason,''),500)));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_credit_user_with_options(p_user_id uuid, p_amount numeric, p_reason text DEFAULT 'Crédit administrateur', p_withdrawable boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(), 'admin'), false) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  PERFORM public.admin_credit_user(p_user_id, p_amount, p_reason);
  IF COALESCE(p_withdrawable, false) THEN
    INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, details)
    VALUES (auth.uid(), 'admin.credit.withdrawable', 'profile', p_user_id::text,
      jsonb_build_object('amount', p_amount, 'reason', left(coalesce(p_reason,''),500)));
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_credit_user_with_options(uuid,numeric,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_credit_user_with_options(uuid,numeric,text,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.process_referral_commissions(p_deposit_id uuid, p_user_id uuid, p_amount numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_deposit public.deposits%ROWTYPE;
  v_referrer_id uuid;
  v_referrer_profile_id uuid;
  v_current_user_id uuid;
  v_level integer := 1;
  v_rate numeric;
  v_amount numeric;
BEGIN
  SELECT * INTO v_deposit FROM public.deposits WHERE id = p_deposit_id FOR UPDATE;
  IF NOT FOUND OR v_deposit.status <> 'completed' THEN RETURN; END IF;
  IF v_deposit.method = 'manual' OR v_deposit.operator_code = 'ADMIN'
    OR v_deposit.reference LIKE 'ADMIN-%' OR v_deposit.pawapay_deposit_id LIKE 'MANUAL-%' THEN RETURN; END IF;
  IF v_deposit.user_id IS DISTINCT FROM p_user_id OR v_deposit.amount IS DISTINCT FROM p_amount THEN
    RAISE EXCEPTION 'Le dépôt ne correspond pas aux paramètres';
  END IF;
  IF EXISTS (SELECT 1 FROM public.commissions WHERE deposit_id = p_deposit_id) THEN RETURN; END IF;
  v_current_user_id := v_deposit.user_id;
  WHILE v_level <= 3 LOOP
    SELECT referred_by INTO v_referrer_profile_id FROM public.profiles WHERE user_id = v_current_user_id;
    EXIT WHEN v_referrer_profile_id IS NULL;
    SELECT user_id INTO v_referrer_id FROM public.profiles WHERE id = v_referrer_profile_id;
    EXIT WHEN v_referrer_id IS NULL;
    v_rate := CASE v_level WHEN 1 THEN 0.35 WHEN 2 THEN 0.03 ELSE 0.02 END;
    v_amount := round(v_deposit.amount * v_rate, 2);
    IF EXISTS (SELECT 1 FROM auth.users WHERE id = v_referrer_id) THEN
      INSERT INTO public.commissions(referrer_id, referred_id, deposit_id, amount, level, rate, status)
      VALUES (v_referrer_id, v_deposit.user_id, p_deposit_id, v_amount, v_level, v_rate, 'completed');
      UPDATE public.profiles SET balance = balance + v_amount, total_earned = total_earned + v_amount, updated_at = now() WHERE user_id = v_referrer_id;
    END IF;
    v_current_user_id := v_referrer_id;
    v_level := v_level + 1;
  END LOOP;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.process_referral_commissions(uuid,uuid,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_referral_commissions(uuid,uuid,numeric) TO service_role;

CREATE OR REPLACE FUNCTION public.get_withdrawable_amount_base(p_user_id uuid)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_balance numeric;
  v_manual numeric;
  v_authorised numeric;
  v_commissions numeric;
  v_withdrawn numeric;
  v_has_real_deposit boolean;
  v_is_promoter boolean;
BEGIN
  IF COALESCE(auth.role(),'') IN ('anon','authenticated') AND auth.uid() IS DISTINCT FROM p_user_id
    AND NOT COALESCE(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  SELECT greatest(coalesce(balance,0),0) INTO v_balance FROM public.profiles WHERE user_id = p_user_id;
  IF NOT FOUND THEN RETURN 0; END IF;
  SELECT EXISTS (SELECT 1 FROM public.deposits WHERE user_id = p_user_id AND status = 'completed'
    AND coalesce(method,'') <> 'manual' AND coalesce(operator_code,'') <> 'ADMIN'
    AND coalesce(reference,'') NOT LIKE 'ADMIN-%' AND coalesce(pawapay_deposit_id,'') NOT LIKE 'MANUAL-%') INTO v_has_real_deposit;
  SELECT coalesce((SELECT sum(amount) FROM public.deposits WHERE user_id = p_user_id AND status = 'completed'
    AND (method = 'manual' OR operator_code = 'ADMIN' OR reference LIKE 'ADMIN-%' OR pawapay_deposit_id LIKE 'MANUAL-%')),0)
    + coalesce((SELECT sum((details->>'amount')::numeric) FROM public.audit_logs WHERE action = 'admin.credit' AND entity_id = p_user_id::text),0) INTO v_manual;
  SELECT coalesce(sum((details->>'amount')::numeric),0) INTO v_authorised FROM public.audit_logs
    WHERE action = 'admin.credit.withdrawable' AND entity_id = p_user_id::text;
  v_authorised := least(greatest(v_authorised,0),greatest(v_manual,0));
  SELECT coalesce(sum(c.amount),0) INTO v_commissions FROM public.commissions c JOIN public.deposits d ON d.id = c.deposit_id
    WHERE c.referrer_id = p_user_id AND c.status = 'completed' AND d.status = 'completed'
    AND coalesce(d.method,'') <> 'manual' AND coalesce(d.operator_code,'') <> 'ADMIN'
    AND coalesce(d.reference,'') NOT LIKE 'ADMIN-%' AND coalesce(d.pawapay_deposit_id,'') NOT LIKE 'MANUAL-%';
  SELECT coalesce(sum(amount),0) INTO v_withdrawn FROM public.withdrawals
    WHERE user_id = p_user_id AND status IN ('pending','processing','completed');
  v_is_promoter := public.has_role(p_user_id,'promoter') OR public.has_role(p_user_id,'admin');
  IF NOT v_has_real_deposit AND (v_manual > 0 OR v_is_promoter) THEN
    RETURN greatest(least(v_balance,v_commissions + v_authorised - v_withdrawn),0);
  END IF;
  RETURN greatest(v_balance - greatest(v_manual - v_authorised,0),0);
END;
$$;