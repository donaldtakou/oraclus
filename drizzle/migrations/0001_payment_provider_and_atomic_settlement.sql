ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT 'pawapay', ADD COLUMN IF NOT EXISTS provider_reference text, ADD COLUMN IF NOT EXISTS last_checked_at timestamptz;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT 'pawapay', ADD COLUMN IF NOT EXISTS provider_reference text, ADD COLUMN IF NOT EXISTS last_checked_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS deposits_provider_reference_idx ON public.deposits(payment_provider, provider_reference) WHERE provider_reference IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS withdrawals_provider_reference_idx ON public.withdrawals(payment_provider, provider_reference) WHERE provider_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS deposits_pending_check_idx ON public.deposits(last_checked_at NULLS FIRST) WHERE status IN ('pending','processing');
CREATE INDEX IF NOT EXISTS withdrawals_pending_check_idx ON public.withdrawals(last_checked_at NULLS FIRST) WHERE status IN ('pending','processing');
CREATE OR REPLACE FUNCTION public.settle_provider_payment(p_kind text, p_id uuid, p_provider text, p_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.deposits%ROWTYPE; w public.withdrawals%ROWTYPE;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF p_status NOT IN ('completed','failed') OR p_provider NOT IN ('iberionpay','pawapay') THEN RAISE EXCEPTION 'Statut invalide'; END IF;
 IF p_kind = 'deposit' THEN
  SELECT * INTO d FROM public.deposits WHERE id=p_id AND payment_provider=p_provider FOR UPDATE;
  IF d.id IS NULL OR d.status NOT IN ('pending','processing') THEN RETURN false; END IF;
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