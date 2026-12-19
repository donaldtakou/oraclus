-- Versioned seven-country plan snapshot shared with src/lib/registration-phone-plans.json.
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
  FROM jsonb_each('{"CM":{"dial":"237","length":9,"pattern":"6(?:[25-9][0-9]|4[0-2])[0-9]{6}","example":"690123456"},"BF":{"dial":"226","length":8,"pattern":"(?:0[1-7]|4[4-6]|5[0-8]|[67][0-9])[0-9]{6}","example":"70123456"},"CI":{"dial":"225","length":10,"pattern":"0[157][0-9]{8}","example":"0123456789"},"BJ":{"dial":"229","length":10,"pattern":"01(?:2[5-9]|[4-69][0-9])[0-9]{6}","example":"0197123456"},"CG":{"dial":"242","length":9,"pattern":"(?:026(?:1[0-5]|6[6-9])[0-9]{4}|0(?:[14-6][0-9][0-9]|2(?:40|5[5-8]|6[07-9]))[0-9]{5})","example":"061234567"},"GA":{"dial":"241","length":8,"pattern":"(?:6(?:0[0-4]|10|[256][0-9])|7[467][0-9])[0-9]{5}","example":"77123456"},"SN":{"dial":"221","length":9,"pattern":"7(?:[015-9][0-9]|21)[0-9]{6}","example":"771234567"}}'::jsonb) AS plans(country, plan)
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

  -- Gabon uses the E.164 number without its domestic trunk zero.
  IF v_country = 'GA' AND length(v_number) = 9 AND left(v_number, 1) = '0' THEN
    v_number := substr(v_number, 2);
  END IF;

  RETURN length(v_number) = v_length AND v_number ~ ('^(' || v_pattern || ')$');
END;
$$;

REVOKE ALL ON FUNCTION public.validate_registration_phone(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_registration_phone(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_phone_registration_on_auth_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF lower(coalesce(NEW.email, '')) LIKE '%@puzzle.io'
     AND NOT public.validate_registration_phone(
       NEW.raw_user_meta_data->>'phone_number',
       NEW.raw_user_meta_data->>'country_code'
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Numéro de téléphone invalide pour le pays sélectionné';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_phone_registration_on_auth_insert ON auth.users;
CREATE TRIGGER enforce_phone_registration_on_auth_insert
BEFORE INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.enforce_phone_registration_on_auth_insert();

CREATE OR REPLACE FUNCTION public.enforce_phone_registration_on_profile_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_auth_created_at timestamptz;
BEGIN
  SELECT created_at INTO v_auth_created_at FROM auth.users WHERE id = NEW.user_id;
  -- Validate newly created sign-ups while allowing legacy accounts with a missing profile to recover.
  IF v_auth_created_at >= now() - interval '1 hour'
     AND NOT public.validate_registration_phone(NEW.phone_number, NEW.country_code) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Numéro de téléphone invalide pour le pays sélectionné';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_phone_registration_on_profile_insert ON public.profiles;
CREATE TRIGGER enforce_phone_registration_on_profile_insert
BEFORE INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_phone_registration_on_profile_insert();
