-- SasPay is the provider for new Mobile Money operations. Legacy rows keep their provider binding.
-- The wallet and equipment catalogue remain denominated in FCFA, so CDF/GNF routes are not dispatchable.
INSERT INTO public.platform_settings(key, value, label)
VALUES ('saspay_payment_cutover', to_jsonb(clock_timestamp()), 'SasPay payment cutover')
ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, label = EXCLUDED.label, updated_at = now();

ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS saspay_fee_estimate numeric,
  ADD COLUMN IF NOT EXISTS saspay_recipient_estimate numeric;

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
  v_lengths integer[];
  v_pattern text;
  v_international boolean;
BEGIN
  SELECT plan INTO v_plan
  FROM jsonb_each('{"CM":{"dial":"237","length":9,"pattern":"6(?:[25-9][0-9]|4[0-2])[0-9]{6}","example":"690123456"},"BF":{"dial":"226","length":8,"pattern":"(?:0[1-7]|4[4-6]|5[0-8]|[67][0-9])[0-9]{6}","example":"70123456"},"CI":{"dial":"225","length":10,"pattern":"0[157][0-9]{8}","example":"0123456789"},"BJ":{"dial":"229","length":10,"pattern":"01(?:2[5-9]|[4-69][0-9])[0-9]{6}","example":"0197123456"},"CG":{"dial":"242","length":9,"pattern":"(?:026(?:1[0-5]|6[6-9])[0-9]{4}|0(?:[14-6][0-9][0-9]|2(?:40|5[5-8]|6[07-9]))[0-9]{5})","example":"061234567"},"GA":{"dial":"241","length":8,"pattern":"(?:6(?:0[0-4]|10|[256][0-9])|7[467][0-9])[0-9]{5}","example":"77123456"},"SN":{"dial":"221","length":9,"pattern":"7(?:[015-9][0-9]|21)[0-9]{6}","example":"771234567"},"CD":{"dial":"243","lengths":[7,9],"pattern":"(?:88[0-9]{5}|(?:8[0-79]|9[016-9])[0-9]{7})","example":"991234567"},"TD":{"dial":"235","length":8,"pattern":"(?:3[01]|[69][0-9]|77|8[5-7])[0-9]{6}","example":"66123456"},"GN":{"dial":"224","length":9,"pattern":"6[0-35][0-9]{7}","example":"622123456"},"ML":{"dial":"223","length":8,"pattern":"(?:5[0-3]|[679][0-9]|8[2-59])[0-9]{6}","example":"70123456"},"NE":{"dial":"227","length":8,"pattern":"(?:23|7[0467]|[89][0-9])[0-9]{6}","example":"96123456"},"TG":{"dial":"228","length":8,"pattern":"(?:7[0-389]|9[0-36-9])[0-9]{6}","example":"90123456"}}'::jsonb) AS plans(country, plan)
  WHERE plans.country = v_country;

  IF v_plan IS NULL OR v_number = '' THEN RETURN false; END IF;
  v_dial := v_plan->>'dial';
  v_lengths := CASE WHEN v_plan ? 'lengths'
    THEN ARRAY(SELECT jsonb_array_elements_text(v_plan->'lengths')::integer)
    ELSE ARRAY[(v_plan->>'length')::integer]
  END;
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
  ELSIF left(v_number, length(v_dial)) = v_dial AND length(v_number) > ALL(v_lengths) THEN
    v_number := substr(v_number, length(v_dial) + 1);
  END IF;

  -- Gabon has an optional domestic trunk zero; other national zeros remain significant.
  IF v_country = 'GA' AND length(v_number) = 9 AND left(v_number, 1) = '0' THEN
    v_number := substr(v_number, 2);
  END IF;
  IF v_country = 'CD' AND NOT v_international AND left(v_number, 1) = '0' AND length(v_number) = ANY(ARRAY[8,10]) THEN
    v_number := substr(v_number, 2);
  END IF;
  RETURN length(v_number) = ANY(v_lengths) AND v_number ~ ('^(' || v_pattern || ')$');
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_withdrawal_maintenance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF public.withdrawal_maintenance_active() AND NEW.status IS DISTINCT FROM OLD.status
     AND (NEW.status = 'processing' OR (NEW.status = 'completed' AND OLD.provider_reference IS NULL AND OLD.pawapay_payout_id IS NULL)) THEN
    RAISE EXCEPTION 'Withdrawal maintenance: dispatch paused; already-issued payments remain reconcilable';
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.enforce_saspay_deposit_cutover()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_cutover timestamptz;
BEGIN
  IF coalesce(NEW.method, '') = 'manual' THEN RETURN NEW; END IF;
  SELECT nullif(value #>> '{}', '')::timestamptz INTO v_cutover
  FROM public.platform_settings WHERE key = 'saspay_payment_cutover';
  IF v_cutover IS NULL THEN RAISE EXCEPTION 'SasPay cutover setting unavailable'; END IF;
  IF NEW.created_at >= v_cutover THEN
    IF NEW.payment_provider <> 'saspay' THEN RAISE EXCEPTION 'New deposits must use SasPay'; END IF;
    IF upper(coalesce(NEW.country_code, '')) NOT IN ('CM','BJ','BF','CI','ML','NE','SN','TG') THEN
      RAISE EXCEPTION 'SasPay deposits are unavailable for this country or currency';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.enforce_saspay_deposit_cutover() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_saspay_deposit_cutover ON public.deposits;
CREATE TRIGGER enforce_saspay_deposit_cutover BEFORE INSERT ON public.deposits
FOR EACH ROW EXECUTE FUNCTION public.enforce_saspay_deposit_cutover();

CREATE OR REPLACE FUNCTION public.enforce_saspay_withdrawal_cutover()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_cutover timestamptz;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'processing' THEN
    SELECT nullif(value #>> '{}', '')::timestamptz INTO v_cutover
    FROM public.platform_settings WHERE key = 'saspay_payment_cutover';
    IF v_cutover IS NULL THEN RAISE EXCEPTION 'SasPay cutover setting unavailable'; END IF;
    IF OLD.created_at >= v_cutover AND (NEW.payment_provider <> 'saspay' OR upper(coalesce(NEW.country_code, '')) NOT IN ('CM','BJ','BF','CI','ML','NE','SN','TG')) THEN
      RAISE EXCEPTION 'New withdrawals must use an enabled SasPay route';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.enforce_saspay_withdrawal_cutover() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_saspay_withdrawal_cutover ON public.withdrawals;
CREATE TRIGGER enforce_saspay_withdrawal_cutover BEFORE UPDATE ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.enforce_saspay_withdrawal_cutover();
