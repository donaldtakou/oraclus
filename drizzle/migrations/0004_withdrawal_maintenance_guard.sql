CREATE OR REPLACE FUNCTION public.withdrawal_maintenance_active()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT COALESCE((SELECT value = 'true'::jsonb FROM public.platform_settings WHERE key = 'withdrawal_maintenance'), false); $$;
REVOKE ALL ON FUNCTION public.withdrawal_maintenance_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdrawal_maintenance_active() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_withdrawal_maintenance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF public.withdrawal_maintenance_active() AND NEW.status IS DISTINCT FROM OLD.status
     AND (NEW.status = 'processing' OR (NEW.status = 'completed' AND OLD.provider_reference IS NULL AND OLD.pawapay_payout_id IS NULL)) THEN
    RAISE EXCEPTION 'Maintenance IberionPay : retrait conservé en attente, envoi et validation suspendus';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.guard_withdrawal_maintenance() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER withdrawal_maintenance_guard BEFORE UPDATE ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.guard_withdrawal_maintenance();
INSERT INTO public.platform_settings(key, value, label)
VALUES ('withdrawal_maintenance', 'true'::jsonb, 'Maintenance IberionPay : retraits en attente')
ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, label = EXCLUDED.label, updated_at = now();