-- A doctor confirms with one tap that the published schedule is still right. Patients see the date,
-- and admins can find doctors who have not confirmed for a long time.

CREATE TABLE public.doctor_schedule_confirmations (
  doctor_id    uuid PRIMARY KEY REFERENCES public.doctors(id) ON DELETE CASCADE,
  confirmed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.doctor_schedule_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctor_schedule_confirmations_public_read ON public.doctor_schedule_confirmations
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.doctors d
             WHERE d.id = doctor_schedule_confirmations.doctor_id
               AND d.deleted_at IS NULL AND d.verification_status = 'verified' AND NOT d.hidden_by_doctor)
  );

-- Separate from the public policy: anon has no access to doctor_accounts.
CREATE POLICY doctor_schedule_confirmations_owner_read ON public.doctor_schedule_confirmations
  FOR SELECT TO authenticated
  USING (doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = auth.uid()));

REVOKE ALL ON public.doctor_schedule_confirmations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.doctor_schedule_confirmations TO anon, authenticated;
GRANT ALL ON public.doctor_schedule_confirmations TO service_role;

CREATE OR REPLACE FUNCTION private.doctor_confirm_schedule_impl()
RETURNS timestamptz
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  INSERT INTO public.doctor_schedule_confirmations (doctor_id, confirmed_at)
  VALUES (v_doc, pg_catalog.now())
  ON CONFLICT (doctor_id) DO UPDATE SET confirmed_at = EXCLUDED.confirmed_at;
  RETURN pg_catalog.now();
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_confirm_schedule()
RETURNS timestamptz
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_confirm_schedule_impl();
$function$;

REVOKE ALL ON FUNCTION private.doctor_confirm_schedule_impl(), public.doctor_confirm_schedule()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.doctor_confirm_schedule_impl(), public.doctor_confirm_schedule() TO authenticated;
