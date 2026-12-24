-- Registration only: extend the existing validator to CD (+243) and GA (+241).
-- No payment function, route, table, existing account or trigger is changed.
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
  FROM jsonb_each('{"CM":{"dial":"237","length":9,"pattern":"6(?:[25-9][0-9]|4[0-2])[0-9]{6}","example":"690123456"},"BF":{"dial":"226","length":8,"pattern":"(?:0[1-7]|4[4-6]|5[0-8]|[67][0-9])[0-9]{6}","example":"70123456"},"CI":{"dial":"225","length":10,"pattern":"0[157][0-9]{8}","example":"0123456789"},"BJ":{"dial":"229","length":10,"pattern":"01(?:2[5-9]|[4-69][0-9])[0-9]{6}","example":"0197123456"},"SN":{"dial":"221","length":9,"pattern":"7(?:[015-9][0-9]|21)[0-9]{6}","example":"771234567"},"ML":{"dial":"223","length":8,"pattern":"(?:5[0-3]|[679][0-9]|8[2-59])[0-9]{6}","example":"70123456"},"NE":{"dial":"227","length":8,"pattern":"(?:23|7[0467]|[89][0-9])[0-9]{6}","example":"96123456"},"TG":{"dial":"228","length":8,"pattern":"(?:7[0-389]|9[0-36-9])[0-9]{6}","example":"90123456"},"CD":{"dial":"243","length":9,"pattern":"(?:8[0-79]|9[016-9])[0-9]{7}","example":"991234567"},"GA":{"dial":"241","length":8,"pattern":"(?:(?:0[2-7]|7[467])[0-9]|6(?:0[0-4]|10|[256][0-9]))[0-9]{5}","example":"06031234"}}'::jsonb) AS plans(country, plan)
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

