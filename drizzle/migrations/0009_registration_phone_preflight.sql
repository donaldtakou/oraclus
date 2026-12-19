-- Public format check used before Auth signup. Use the same plan as both insert
-- triggers without exposing any account information or granting access to tables.
CREATE OR REPLACE FUNCTION public.registration_phone_is_valid(p_country text, p_national text)
RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY DEFINER
SET search_path = pg_catalog AS $$
  SELECT public.validate_registration_phone(p_national, p_country);
$$;

REVOKE ALL ON FUNCTION public.registration_phone_is_valid(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registration_phone_is_valid(text, text) TO anon, authenticated, service_role;
