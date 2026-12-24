-- Run after 0011_registration_cd_ga.sql. Read-only assertions: creates no accounts.
DO $$
BEGIN
  IF NOT public.registration_phone_is_valid('CD', '991234567') THEN RAISE EXCEPTION 'RDC mobile rejected'; END IF;
  IF NOT public.registration_phone_is_valid('GA', '06031234') THEN RAISE EXCEPTION 'Gabon mobile rejected'; END IF;
  IF NOT public.validate_registration_phone('+243991234567', 'CD') THEN RAISE EXCEPTION 'RDC international rejected'; END IF;
  IF NOT public.validate_registration_phone('0024106031234', 'GA') THEN RAISE EXCEPTION 'Gabon international rejected'; END IF;
  IF public.registration_phone_is_valid('CD', '121234567') THEN RAISE EXCEPTION 'RDC fixed-line accepted'; END IF;
  IF public.registration_phone_is_valid('GA', '01144681') THEN RAISE EXCEPTION 'Gabon fixed-line accepted'; END IF;
  IF public.validate_registration_phone('+241991234567', 'CD') THEN RAISE EXCEPTION 'Mismatched dial accepted'; END IF;
  IF public.registration_phone_is_valid('CD', '99123456') THEN RAISE EXCEPTION 'Short RDC number accepted'; END IF;
  IF public.registration_phone_is_valid('GA', '060312345') THEN RAISE EXCEPTION 'Long Gabon number accepted'; END IF;
  IF NOT public.registration_phone_is_valid('CM', '690123456') THEN RAISE EXCEPTION 'Existing Cameroon rule changed'; END IF;
  IF public.registration_phone_is_valid('CG', '061234567') THEN RAISE EXCEPTION 'Unrequested country enabled'; END IF;
END;
$$;
