CREATE OR REPLACE FUNCTION public.protect_payment_provider_metadata() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('anon','authenticated') THEN
  IF TG_OP='INSERT' THEN
   IF NEW.payment_provider <> 'pawapay' OR NEW.provider_reference IS NOT NULL OR NEW.last_checked_at IS NOT NULL THEN RAISE EXCEPTION 'Référence de paiement protégée'; END IF;
  ELSIF NEW.payment_provider IS DISTINCT FROM OLD.payment_provider OR NEW.provider_reference IS DISTINCT FROM OLD.provider_reference OR NEW.last_checked_at IS DISTINCT FROM OLD.last_checked_at THEN
   RAISE EXCEPTION 'Référence de paiement protégée';
  END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER deposits_protect_provider BEFORE INSERT OR UPDATE ON public.deposits FOR EACH ROW EXECUTE FUNCTION public.protect_payment_provider_metadata();
CREATE TRIGGER withdrawals_protect_provider BEFORE INSERT OR UPDATE ON public.withdrawals FOR EACH ROW EXECUTE FUNCTION public.protect_payment_provider_metadata();