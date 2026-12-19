-- Privileged integration regression. All fixture changes are rolled back inside
-- a subtransaction, including purchases, profile updates, roles and deposits.
-- This is also executable through the database migration tool in read-only sandboxes.
DO $regression$
DECLARE
  u uuid; other_user uuid; plan uuid; actual numeric;
BEGIN
  BEGIN
    SELECT p.user_id INTO u FROM public.profiles p
    WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.user_id AND r.role IN ('admin','promoter'))
      AND EXISTS (SELECT 1 FROM auth.users a WHERE a.id=p.user_id)
      AND NOT EXISTS (SELECT 1 FROM public.deposits d WHERE d.user_id=p.user_id AND d.status='completed' AND d.method='manual')
      AND NOT EXISTS (SELECT 1 FROM public.audit_logs a WHERE a.action='admin.credit' AND a.entity_id=p.user_id::text)
      AND NOT EXISTS (SELECT 1 FROM public.commissions c WHERE c.referrer_id=p.user_id)
      AND NOT EXISTS (SELECT 1 FROM public.withdrawals w WHERE w.user_id=p.user_id)
      AND p.phone_number NOT LIKE '%687873155%'
    LIMIT 1 FOR UPDATE;
    IF u IS NULL THEN RAISE EXCEPTION 'No safe regression fixture'; END IF;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claim.role','authenticated',true);
    INSERT INTO public.investment_plans(name,element,symbol,atomic_number,min_amount,daily_return_rate,duration_days,is_active,is_one_time)
    VALUES ('Gift regression fixture','Test','T',0,500,0,1,true,false) RETURNING id INTO plan;

    -- 500 gifted, fully spent, then 10,000 earned: all earnings withdrawable.
    UPDATE public.profiles SET balance=500,gift_balance=500 WHERE user_id=u;
    PERFORM public.purchase_investment(plan);
    UPDATE public.profiles SET balance=balance+10000 WHERE user_id=u;
    actual := public.get_withdrawable_amount(u);
    IF actual <> 10000 THEN RAISE EXCEPTION 'Spent gift: expected 10000, got %',actual; END IF;

    -- Intact gift on top of earnings remains locked.
    UPDATE public.profiles SET balance=10500,gift_balance=500 WHERE user_id=u;
    actual := public.get_withdrawable_amount(u);
    IF actual <> 10000 THEN RAISE EXCEPTION 'Intact gift: expected 10000, got %',actual; END IF;

    -- Partial consumption uses only the 200 remaining, not the original 700.
    UPDATE public.profiles SET balance=10700,gift_balance=700 WHERE user_id=u;
    PERFORM public.purchase_investment(plan);
    SELECT gift_balance INTO actual FROM public.profiles WHERE user_id=u;
    IF actual <> 200 OR public.get_withdrawable_amount(u) <> 10000 THEN RAISE EXCEPTION 'Partial gift regression'; END IF;

    -- Two further gifts/purchases leave only the original 200 remainder.
    UPDATE public.profiles SET balance=balance+500,gift_balance=public.gift_remaining_after_event(gift_balance,500,true) WHERE user_id=u;
    PERFORM public.purchase_investment(plan);
    UPDATE public.profiles SET balance=balance+500,gift_balance=public.gift_remaining_after_event(gift_balance,500,true) WHERE user_id=u;
    PERFORM public.purchase_investment(plan);
    SELECT gift_balance INTO actual FROM public.profiles WHERE user_id=u;
    IF actual <> 200 OR public.get_withdrawable_amount(u) <> 10000 THEN RAISE EXCEPTION 'Repeated gifts regression'; END IF;

    -- The new field cannot be edited directly by an authenticated user.
    BEGIN
      EXECUTE 'SET LOCAL ROLE authenticated';
      UPDATE public.profiles SET gift_balance=100 WHERE user_id=auth.uid();
      RAISE EXCEPTION 'Direct gift modification was accepted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Le montant cadeau%' THEN RAISE; END IF;
    END;

    -- Any other balance debit must leave reserved gifts intact.
    BEGIN
      UPDATE public.profiles SET balance=100 WHERE user_id=u;
      RAISE EXCEPTION 'Reserved gifts consumed by non-equipment debit';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Les cadeaux non dépensés%' THEN RAISE; END IF;
    END;

    SELECT user_id INTO other_user FROM public.profiles WHERE user_id<>u LIMIT 1;
    BEGIN
      PERFORM public.get_withdrawable_amount(other_user);
      RAISE EXCEPTION 'Cross-account read was accepted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Accès refusé' THEN RAISE; END IF;
    END;
    PERFORM set_config('request.jwt.claim.role','service_role',true);
    PERFORM public.get_withdrawable_amount(other_user);
    PERFORM set_config('request.jwt.claim.role','authenticated',true);

    -- Manual-credit and promoter caps remain independent of gift spending.
    UPDATE public.profiles SET gift_balance=0,balance=10000 WHERE user_id=u;
    BEGIN
      INSERT INTO public.audit_logs(action,entity_type,entity_id,details)
      VALUES ('admin.credit','profile',u::text,'{"amount":2000}'::jsonb);
      INSERT INTO public.deposits(user_id,amount,phone_number,status,method)
      VALUES (u,100,'regression','completed','regression');
      actual := public.get_withdrawable_amount(u);
      IF actual <> 8000 THEN RAISE EXCEPTION 'Manual credit: expected 8000, got %',actual; END IF;
      RAISE EXCEPTION USING ERRCODE='ZX002';
    EXCEPTION WHEN SQLSTATE 'ZX002' THEN NULL;
    END;
    UPDATE public.deposits SET status='failed' WHERE user_id=u;
    INSERT INTO public.user_roles(user_id,role) VALUES (u,'promoter');
    actual := public.get_withdrawable_amount(u);
    IF actual <> 1500 THEN RAISE EXCEPTION 'Promoter restriction regression: expected 1500, got %',actual; END IF;

    -- Deliberately roll back all fixture changes after successful assertions.
    RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='gift regression passed';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'Gift balance regressions passed; all fixture changes rolled back';
  END;
END;
$regression$;