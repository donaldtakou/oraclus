CREATE TABLE public.robot_test_wallets (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  balance numeric NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.robot_test_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  robot_id smallint NOT NULL CHECK (robot_id BETWEEN 1 AND 8),
  price numeric NOT NULL CHECK (price > 0),
  sessions_completed smallint NOT NULL DEFAULT 0 CHECK (sessions_completed BETWEEN 0 AND 29),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE UNIQUE INDEX robot_test_one_active_purchase
  ON public.robot_test_purchases(user_id, robot_id) WHERE status = 'active';

CREATE TABLE public.robot_test_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES public.robot_test_purchases(id) ON DELETE CASCADE,
  session_day date NOT NULL,
  reward numeric NOT NULL CHECK (reward >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (purchase_id, session_day)
);

CREATE TABLE public.robot_test_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount <> 0),
  event text NOT NULL CHECK (event IN ('admin_credit', 'robot_purchase', 'robot_reward')),
  purchase_id uuid REFERENCES public.robot_test_purchases(id) ON DELETE SET NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.robot_test_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.robot_test_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.robot_test_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.robot_test_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY robot_test_wallet_read_own ON public.robot_test_wallets
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY robot_test_purchase_read_own ON public.robot_test_purchases
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY robot_test_session_read_own ON public.robot_test_sessions
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.robot_test_purchases p
    WHERE p.id = purchase_id AND (p.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  ));
CREATE POLICY robot_test_ledger_read_own ON public.robot_test_ledger
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON public.robot_test_wallets, public.robot_test_purchases,
  public.robot_test_sessions, public.robot_test_ledger FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.robot_test_wallets, public.robot_test_purchases,
  public.robot_test_sessions, public.robot_test_ledger TO authenticated;

CREATE OR REPLACE FUNCTION public.get_robot_test_account()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_balance numeric := 0;
  v_purchases jsonb;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT balance INTO v_balance FROM public.robot_test_wallets WHERE user_id = v_user_id;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'robot_id', robot_id, 'price', price,
    'sessions_completed', sessions_completed, 'status', status,
    'started_at', started_at, 'completed_at', completed_at
  ) ORDER BY started_at), '[]'::jsonb)
  INTO v_purchases
  FROM public.robot_test_purchases WHERE user_id = v_user_id;
  RETURN jsonb_build_object('balance', coalesce(v_balance, 0), 'purchases', v_purchases);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_credit_robot_test_balance(
  p_user_id uuid, p_amount numeric, p_reason text DEFAULT 'Crédit de test administrateur'
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance numeric;
BEGIN
  IF NOT coalesce(public.has_role(auth.uid(), 'admin'), false) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 100000000 OR p_amount <> trunc(p_amount)
    OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') THEN RAISE EXCEPTION 'Montant invalide'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = p_user_id) THEN RAISE EXCEPTION 'Utilisateur introuvable'; END IF;
  INSERT INTO public.robot_test_wallets(user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  SELECT balance INTO v_balance FROM public.robot_test_wallets WHERE user_id = p_user_id FOR UPDATE;
  v_balance := v_balance + p_amount;
  UPDATE public.robot_test_wallets SET balance = v_balance, updated_at = now() WHERE user_id = p_user_id;
  INSERT INTO public.robot_test_ledger(user_id, amount, event, reason)
    VALUES (p_user_id, p_amount, 'admin_credit', left(coalesce(p_reason, ''), 500));
  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, details)
    VALUES (auth.uid(), 'admin.robot_test_credit', 'robot_test_wallet', p_user_id::text,
      jsonb_build_object('amount', p_amount, 'reason', left(coalesce(p_reason, ''), 500), 'test_only', true));
  RETURN v_balance;
END;
$$;

CREATE OR REPLACE FUNCTION public.purchase_robot_for_test(p_robot_id smallint)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_price numeric;
  v_balance numeric;
  v_purchase_id uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  v_price := CASE p_robot_id
    WHEN 1 THEN 3000 WHEN 2 THEN 7000 WHEN 3 THEN 18000 WHEN 4 THEN 45000
    WHEN 5 THEN 90000 WHEN 6 THEN 250000 WHEN 7 THEN 500000 WHEN 8 THEN 2000000
    ELSE NULL END;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Robot invalide'; END IF;
  INSERT INTO public.robot_test_wallets(user_id) VALUES (v_user_id) ON CONFLICT (user_id) DO NOTHING;
  SELECT balance INTO v_balance FROM public.robot_test_wallets WHERE user_id = v_user_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.robot_test_purchases WHERE user_id = v_user_id AND robot_id = p_robot_id AND status = 'active') THEN
    RAISE EXCEPTION 'Ce robot est déjà actif';
  END IF;
  IF v_balance < v_price THEN RAISE EXCEPTION 'Solde de test insuffisant'; END IF;
  INSERT INTO public.robot_test_purchases(user_id, robot_id, price)
    VALUES (v_user_id, p_robot_id, v_price) RETURNING id INTO v_purchase_id;
  UPDATE public.robot_test_wallets SET balance = balance - v_price, updated_at = now() WHERE user_id = v_user_id;
  INSERT INTO public.robot_test_ledger(user_id, amount, event, purchase_id, reason)
    VALUES (v_user_id, -v_price, 'robot_purchase', v_purchase_id, 'Achat robot de test');
  RETURN v_purchase_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_robot_test_session(p_purchase_id uuid, p_session_day date)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_purchase public.robot_test_purchases%ROWTYPE;
  v_reward numeric;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  IF p_session_day IS DISTINCT FROM ((now() AT TIME ZONE 'UTC')::date - 1) THEN
    RAISE EXCEPTION 'La séance doit correspondre au dernier jour clôturé';
  END IF;
  SELECT * INTO v_purchase FROM public.robot_test_purchases
    WHERE id = p_purchase_id AND user_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Achat de robot introuvable'; END IF;
  IF EXISTS (SELECT 1 FROM public.robot_test_sessions WHERE purchase_id = p_purchase_id AND session_day = p_session_day) THEN
    RETURN 0;
  END IF;
  IF v_purchase.status <> 'active' THEN RAISE EXCEPTION 'Achat de robot actif introuvable'; END IF;
  IF v_purchase.sessions_completed >= 29 THEN RAISE EXCEPTION 'Cycle de test terminé'; END IF;
  v_reward := floor(v_purchase.price * (v_purchase.sessions_completed + 1) / 29)
    - floor(v_purchase.price * v_purchase.sessions_completed / 29);
  INSERT INTO public.robot_test_sessions(purchase_id, session_day, reward)
    VALUES (p_purchase_id, p_session_day, v_reward);
  UPDATE public.robot_test_purchases
    SET sessions_completed = sessions_completed + 1,
        status = CASE WHEN sessions_completed + 1 >= 29 THEN 'completed' ELSE 'active' END,
        completed_at = CASE WHEN sessions_completed + 1 >= 29 THEN now() ELSE NULL END
    WHERE id = p_purchase_id;
  UPDATE public.robot_test_wallets SET balance = balance + v_reward, updated_at = now() WHERE user_id = v_user_id;
  INSERT INTO public.robot_test_ledger(user_id, amount, event, purchase_id, reason)
    VALUES (v_user_id, v_reward, 'robot_reward', p_purchase_id, 'Récompense fictive de séance');
  RETURN v_reward;
END;
$$;

REVOKE ALL ON FUNCTION public.get_robot_test_account() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_credit_robot_test_balance(uuid, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.purchase_robot_for_test(smallint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_robot_test_session(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_robot_test_account() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_credit_robot_test_balance(uuid, numeric, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.purchase_robot_for_test(smallint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_robot_test_session(uuid, date) TO authenticated, service_role;
