-- No existing account, payment, maintenance value or provider binding is rewritten.
-- The existing auth.users and profiles insert triggers both call this validator.
CREATE OR REPLACE FUNCTION public.validate_registration_phone(p_phone text, p_country text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_plan jsonb;
  v_country text := upper(btrim(coalesce(p_country, '')));
  v_number text := btrim(coalesce(p_phone, ''));
  v_dial text;
  v_length integer;
  v_pattern text;
  v_international boolean;
BEGIN
  SELECT plan INTO v_plan
  FROM jsonb_each('{"CM":{"dial":"237","length":9,"pattern":"6(?:[25-9][0-9]|4[0-2])[0-9]{6}","example":"690123456"},"BF":{"dial":"226","length":8,"pattern":"(?:0[1-7]|4[4-6]|5[0-8]|[67][0-9])[0-9]{6}","example":"70123456"},"CI":{"dial":"225","length":10,"pattern":"0[157][0-9]{8}","example":"0123456789"},"BJ":{"dial":"229","length":10,"pattern":"01(?:2[5-9]|[4-69][0-9])[0-9]{6}","example":"0197123456"},"SN":{"dial":"221","length":9,"pattern":"7(?:[015-9][0-9]|21)[0-9]{6}","example":"771234567"},"ML":{"dial":"223","length":8,"pattern":"(?:5[0-3]|[679][0-9]|8[2-59])[0-9]{6}","example":"70123456"},"NE":{"dial":"227","length":8,"pattern":"(?:23|7[0467]|[89][0-9])[0-9]{6}","example":"96123456"},"TG":{"dial":"228","length":8,"pattern":"(?:7[0-389]|9[0-36-9])[0-9]{6}","example":"90123456"}}'::jsonb) AS plans(country, plan)
  WHERE plans.country = v_country;

  IF v_plan IS NULL OR v_number = '' THEN
    RETURN false;
  END IF;

  v_dial := v_plan->>'dial';
  v_length := (v_plan->>'length')::integer;
  -- PostgreSQL uses capturing parentheses for the JavaScript non-capturing groups.
  v_pattern := replace(v_plan->>'pattern', '(?:', '(');
  v_number := regexp_replace(v_number, '[[:space:]().-]', '', 'g');
  v_international := left(v_number, 1) = '+' OR left(v_number, 2) = '00';

  IF left(v_number, 1) = '+' THEN
    v_number := substr(v_number, 2);
    IF v_number !~ '^[0-9]+$' THEN RETURN false; END IF;
  ELSIF left(v_number, 2) = '00' THEN
    v_number := substr(v_number, 3);
    IF v_number !~ '^[0-9]+$' THEN RETURN false; END IF;
  ELSIF v_number !~ '^[0-9]+$' THEN
    RETURN false;
  END IF;

  IF v_international THEN
    IF left(v_number, length(v_dial)) <> v_dial THEN RETURN false; END IF;
    v_number := substr(v_number, length(v_dial) + 1);
  ELSIF left(v_number, length(v_dial)) = v_dial AND length(v_number) > v_length THEN
    v_number := substr(v_number, length(v_dial) + 1);
  END IF;

  RETURN length(v_number) = v_length AND v_number ~ ('^(' || v_pattern || ')$');
END;
$$;

REVOKE ALL ON FUNCTION public.validate_registration_phone(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_registration_phone(text, text) TO authenticated, service_role;

-- The synthetic sign-in address must represent the same number as the signup metadata.
CREATE OR REPLACE FUNCTION public.enforce_phone_registration_on_auth_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  country text := upper(btrim(NEW.raw_user_meta_data->>'country_code'));
  phone text := NEW.raw_user_meta_data->>'phone_number';
  address text := lower(coalesce(NEW.email, ''));
  digits text := regexp_replace(coalesce(phone, ''), '[[:space:]().-]', '', 'g');
  identity_number text := split_part(address, '@', 1);
BEGIN
  IF address LIKE '%@puzzle.io' THEN
    IF NOT public.validate_registration_phone(phone, country)
       OR identity_number !~ '^[0-9]+$'
       OR NOT public.validate_registration_phone('+' || identity_number, country)
       OR regexp_replace(digits, '^(\+|00)', '') NOT IN (identity_number, substr(identity_number, 4)) THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Numéro de téléphone invalide pour le pays sélectionné';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.saspay_route_enabled(p_country text, p_operator text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(('{"CM":["MTN_MOMO_CMR","ORANGE_CMR"],"BJ":["MTN_MOMO_BEN","MOOV_BEN","CELTIIS_BEN"],"BF":["MOOV_BFA","ORANGE_BFA"],"CI":["MTN_MOMO_CIV","ORANGE_CIV","MOOV_CIV","WAVE_CIV"],"ML":["MOBICASH_MLI","MOOV_MLI","ORANGE_MLI"],"NE":["AIRTEL_NER"],"SN":["FREE_SEN","ORANGE_SEN","WAVE_SEN","WIZALL_SEN"],"TG":["MOOV_TGO","TOGOCEL"]}'::jsonb -> upper(p_country)) ? upper(p_operator), false);
$$;

-- A missing or malformed maintenance setting cannot authorise a dispatch.
CREATE OR REPLACE FUNCTION public.withdrawal_maintenance_active()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT coalesce((SELECT value IS DISTINCT FROM 'false'::jsonb
                   FROM public.platform_settings WHERE key = 'withdrawal_maintenance'), true);
$$;
UPDATE public.platform_settings SET label = 'Maintenance des retraits SasPay'
WHERE key = 'withdrawal_maintenance';

-- request_withdrawal inserts the pending row before the server records the accepted quote.
ALTER TABLE public.withdrawals ALTER COLUMN payment_provider SET DEFAULT 'saspay';

CREATE OR REPLACE FUNCTION public.enforce_saspay_withdrawal_cutover()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pending' OR NEW.payment_provider IS DISTINCT FROM 'saspay'
       OR NOT public.saspay_route_enabled(NEW.country_code, NEW.operator_code)
       OR NEW.provider_reference IS NOT NULL OR NEW.pawapay_payout_id IS NOT NULL THEN
      RAISE EXCEPTION 'Demande de retrait SasPay invalide';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.payment_provider IS DISTINCT FROM OLD.payment_provider THEN
    RAISE EXCEPTION 'Le prestataire du retrait est définitif';
  END IF;
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM NEW.status
     AND OLD.provider_reference IS NULL AND OLD.pawapay_payout_id IS NULL THEN
    RAISE EXCEPTION 'Confirmation du prestataire requise';
  END IF;
  -- Reconciliation updates last_checked_at or the reference without dispatching.
  -- This trigger is fired for UPDATE OF status, including a retry of an uncertain payout.
  IF NEW.status = 'processing' THEN
    IF public.withdrawal_maintenance_active() THEN RAISE EXCEPTION 'Envoi des retraits suspendu'; END IF;
    IF OLD.status NOT IN ('pending','processing') OR NEW.payment_provider IS DISTINCT FROM 'saspay'
       OR NOT public.saspay_route_enabled(NEW.country_code, NEW.operator_code)
       OR OLD.provider_reference IS NOT NULL OR OLD.pawapay_payout_id IS NOT NULL
       OR NEW.saspay_fee_estimate IS NULL OR NEW.saspay_fee_estimate < 0
       OR NEW.saspay_recipient_estimate IS NULL OR NEW.saspay_recipient_estimate <= 0
       OR NEW.net_amount IS DISTINCT FROM NEW.saspay_recipient_estimate + NEW.saspay_fee_estimate THEN
      RAISE EXCEPTION 'Réseau ou tarif SasPay invalide';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS enforce_saspay_withdrawal_cutover ON public.withdrawals;
CREATE TRIGGER enforce_saspay_withdrawal_cutover BEFORE INSERT OR UPDATE OF status, payment_provider ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.enforce_saspay_withdrawal_cutover();

CREATE OR REPLACE FUNCTION public.enforce_saspay_deposit_cutover()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.method IS DISTINCT FROM 'manual' AND
     (NEW.payment_provider IS DISTINCT FROM 'saspay' OR NEW.status IS DISTINCT FROM 'pending'
      OR upper(coalesce(NEW.country_code, '')) NOT IN ('CM','BJ','BF','CI','ML','NE','SN','TG')) THEN
    RAISE EXCEPTION 'Dépôt SasPay indisponible pour ce pays ou cette devise';
  END IF;
  RETURN NEW;
END; $$;

-- Only audited RPCs and server functions can write provider transactions.
CREATE OR REPLACE FUNCTION public.protect_payment_provider_metadata()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF current_user IN ('anon','authenticated') THEN
    RAISE EXCEPTION 'Utilisez les fonctions de paiement sécurisées';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.payment_provider IS DISTINCT FROM OLD.payment_provider OR
      (OLD.provider_reference IS NOT NULL AND NEW.provider_reference IS DISTINCT FROM OLD.provider_reference)) THEN
    RAISE EXCEPTION 'Référence de paiement protégée';
  END IF;
  RETURN NEW;
END; $$;

-- Keep the row lock and the original atomic credit, referral and refund behaviour.
CREATE OR REPLACE FUNCTION public.settle_provider_payment(p_kind text, p_id uuid, p_provider text, p_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.deposits%ROWTYPE; w public.withdrawals%ROWTYPE;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF p_status IS NULL OR p_provider IS NULL OR p_status NOT IN ('completed','failed') OR p_provider NOT IN ('iberionpay','pawapay','saspay') THEN RAISE EXCEPTION 'Statut invalide'; END IF;
 IF p_kind = 'deposit' THEN
  SELECT * INTO d FROM public.deposits WHERE id=p_id AND payment_provider=p_provider FOR UPDATE;
  IF d.id IS NULL OR d.status NOT IN ('pending','processing') THEN RETURN false; END IF;
  IF d.method = 'manual' THEN RAISE EXCEPTION 'Crédit administratif'; END IF;
  IF p_status = 'completed' AND d.provider_reference IS NULL AND d.pawapay_deposit_id IS NULL THEN
    RAISE EXCEPTION 'Référence du dépôt manquante';
  END IF;
  PERFORM 1 FROM public.profiles WHERE user_id=d.user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  UPDATE public.deposits SET status=p_status, failure_reason=CASE WHEN p_status='failed' THEN 'Paiement refusé ou annulé par le fournisseur' ELSE NULL END WHERE id=d.id;
  IF p_status='completed' THEN
   UPDATE public.profiles SET balance=balance+d.amount, updated_at=now() WHERE user_id=d.user_id;
   PERFORM public.process_referral_commissions(d.id,d.user_id,d.amount);
  END IF;
 ELSIF p_kind = 'withdrawal' THEN
  SELECT * INTO w FROM public.withdrawals WHERE id=p_id AND payment_provider=p_provider FOR UPDATE;
  IF w.id IS NULL OR w.status NOT IN ('pending','processing') THEN RETURN false; END IF;
  IF p_status='failed' THEN
   UPDATE public.profiles SET balance=balance+w.amount, updated_at=now() WHERE user_id=w.user_id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  END IF;
  UPDATE public.withdrawals SET status=p_status, failure_reason=CASE WHEN p_status='failed' THEN 'Paiement refusé ou annulé par le fournisseur' ELSE NULL END WHERE id=w.id;
 ELSE RAISE EXCEPTION 'Type invalide'; END IF;
 INSERT INTO public.audit_logs(action,entity_type,entity_id,details) VALUES ('payment.settled',p_kind,p_id::text,jsonb_build_object('provider',p_provider,'status',p_status));
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.settle_provider_payment(text,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_provider_payment(text,uuid,text,text) TO service_role;
