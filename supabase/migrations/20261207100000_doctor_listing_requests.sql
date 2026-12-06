-- "My name is not listed": a doctor who cannot find their profile asks to be added.
-- The admin creates the profile with the existing doctor tools, then approves the request
-- with that doctor id, which makes the requester the owner. One pending request per user.
-- Additive: new table, new functions.

CREATE TABLE public.doctor_listing_requests (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name            text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  registration_no      text NOT NULL CHECK (char_length(btrim(registration_no)) BETWEEN 1 AND 60),
  registration_council text CHECK (registration_council IS NULL OR char_length(registration_council) <= 120),
  specialty            text CHECK (specialty IS NULL OR char_length(specialty) <= 120),
  phone                text CHECK (phone IS NULL OR char_length(phone) <= 20),
  place                text CHECK (place IS NULL OR char_length(place) <= 160),
  note                 text CHECK (note IS NULL OR char_length(note) <= 1000),
  consent_version      text NOT NULL,
  status               text NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  doctor_id            uuid REFERENCES public.doctors(id) ON DELETE SET NULL,
  decided_by           uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  decided_at           timestamptz,
  decision_note        text CHECK (decision_note IS NULL OR char_length(decision_note) <= 1000),
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_doctor_listing_one_pending_per_user
  ON public.doctor_listing_requests (user_id) WHERE status = 'pending';
CREATE INDEX idx_doctor_listing_status ON public.doctor_listing_requests (status, created_at DESC);

ALTER TABLE public.doctor_listing_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY doctor_listing_select_own ON public.doctor_listing_requests
  FOR SELECT TO authenticated USING (user_id = auth.uid());

REVOKE ALL ON public.doctor_listing_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.doctor_listing_requests TO authenticated;
GRANT ALL ON public.doctor_listing_requests TO service_role;

CREATE OR REPLACE FUNCTION private.request_doctor_listing_impl(
  p_full_name text,
  p_registration_no text,
  p_registration_council text,
  p_specialty text,
  p_phone text,
  p_place text,
  p_note text,
  p_consent_version text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_consent_version IS NULL OR btrim(p_consent_version) = '' THEN
    RAISE EXCEPTION 'consent_required';
  END IF;
  IF char_length(btrim(COALESCE(p_full_name, ''))) < 2 THEN
    RAISE EXCEPTION 'name_required';
  END IF;
  IF char_length(btrim(COALESCE(p_registration_no, ''))) < 1 THEN
    RAISE EXCEPTION 'registration_required';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.user_id = v_uid) THEN
    RAISE EXCEPTION 'already_has_profile';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_claims c WHERE c.user_id = v_uid AND c.status = 'pending') THEN
    RAISE EXCEPTION 'claim_already_pending';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_listing_requests r WHERE r.user_id = v_uid AND r.status = 'pending') THEN
    RAISE EXCEPTION 'listing_already_pending';
  END IF;
  IF (
    SELECT count(*) FROM public.doctor_listing_requests r
    WHERE r.user_id = v_uid AND r.created_at > now() - interval '1 day'
  ) >= 3 THEN
    RAISE EXCEPTION 'too_many_requests';
  END IF;

  INSERT INTO public.doctor_listing_requests
    (user_id, full_name, registration_no, registration_council, specialty, phone, place, note, consent_version)
  VALUES (
    v_uid,
    btrim(left(p_full_name, 120)),
    btrim(left(p_registration_no, 60)),
    NULLIF(btrim(left(p_registration_council, 120)), ''),
    NULLIF(btrim(left(p_specialty, 120)), ''),
    NULLIF(btrim(left(p_phone, 20)), ''),
    NULLIF(btrim(left(p_place, 160)), ''),
    NULLIF(btrim(left(p_note, 1000)), ''),
    btrim(p_consent_version)
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.withdraw_doctor_listing_impl(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  UPDATE public.doctor_listing_requests
     SET status = 'withdrawn', decided_at = now()
   WHERE id = p_id AND user_id = auth.uid() AND status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'request_not_found';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.request_doctor_listing(
  p_full_name text, p_registration_no text, p_registration_council text, p_specialty text,
  p_phone text, p_place text, p_note text, p_consent_version text
)
RETURNS uuid
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.request_doctor_listing_impl(p_full_name, p_registration_no, p_registration_council,
    p_specialty, p_phone, p_place, p_note, p_consent_version);
$function$;

CREATE OR REPLACE FUNCTION public.withdraw_doctor_listing(p_id uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.withdraw_doctor_listing_impl(p_id);
$function$;

REVOKE ALL ON FUNCTION
  private.request_doctor_listing_impl(text, text, text, text, text, text, text, text),
  private.withdraw_doctor_listing_impl(uuid),
  public.request_doctor_listing(text, text, text, text, text, text, text, text),
  public.withdraw_doctor_listing(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  private.request_doctor_listing_impl(text, text, text, text, text, text, text, text),
  private.withdraw_doctor_listing_impl(uuid),
  public.request_doctor_listing(text, text, text, text, text, text, text, text),
  public.withdraw_doctor_listing(uuid)
  TO authenticated;

-- Admin (service role only): decide a request ------------------------------------
-- Approve needs the id of the profile the admin created (or found) for this doctor; it must
-- have no owner. The requester becomes the owner and their other pending claim is withdrawn.

CREATE OR REPLACE FUNCTION public.admin_decide_doctor_listing(
  p_id uuid,
  p_decision text,
  p_admin_id uuid,
  p_doctor_id uuid DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_req public.doctor_listing_requests%ROWTYPE;
  v_note text := NULLIF(btrim(left(p_note, 1000)), '');
BEGIN
  IF p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'invalid_decision';
  END IF;
  SELECT * INTO v_req FROM public.doctor_listing_requests WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'request_not_found';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'request_not_pending';
  END IF;

  IF p_decision = 'reject' THEN
    UPDATE public.doctor_listing_requests
       SET status = 'rejected', decided_by = p_admin_id, decided_at = now(), decision_note = v_note
     WHERE id = p_id;
    RETURN 'rejected';
  END IF;

  IF p_doctor_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.doctors d WHERE d.id = p_doctor_id AND d.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'doctor_not_found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.doctor_id = p_doctor_id) THEN
    RAISE EXCEPTION 'doctor_already_claimed';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.user_id = v_req.user_id) THEN
    RAISE EXCEPTION 'user_already_has_profile';
  END IF;

  INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
  VALUES (p_doctor_id, v_req.user_id, v_req.consent_version, 'claim');

  UPDATE public.doctor_claims
     SET status = 'withdrawn', decided_at = now()
   WHERE user_id = v_req.user_id AND status = 'pending';

  UPDATE public.doctor_listing_requests
     SET status = 'approved', doctor_id = p_doctor_id, decided_by = p_admin_id,
         decided_at = now(), decision_note = v_note
   WHERE id = p_id;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (p_doctor_id, v_req.user_id, 'listing_approved',
          jsonb_build_object('request_id', v_req.id, 'admin_id', p_admin_id));

  RETURN 'approved';
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_decide_doctor_listing(uuid, text, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_decide_doctor_listing(uuid, text, uuid, uuid, text)
  TO service_role;
