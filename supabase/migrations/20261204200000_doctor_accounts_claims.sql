-- Doctor Profile Management, part 1: ownership, claim system, hide-my-profile.
--
-- * doctor_accounts      one signed-in user owns exactly one doctor profile
-- * doctor_claims        a user asks to own a profile; an admin decides (also the dispute path)
-- * doctor_claim_invites admin-issued single-use links (only the SHA-256 hash is stored)
-- * doctor_profile_revisions  audit trail of ownership and self-service changes
-- * doctors.hidden_by_doctor  doctor hides their own profile with one click
--
-- All writes go through SECURITY DEFINER functions scoped by auth.uid(); the tables
-- have no direct write grants for anon/authenticated.

ALTER TABLE public.doctors
  ADD COLUMN IF NOT EXISTS hidden_by_doctor boolean NOT NULL DEFAULT false;

-- A hidden profile disappears from every public read (doctor, chambers, chamber photos).
DROP POLICY IF EXISTS doctors_public_read ON public.doctors;
CREATE POLICY doctors_public_read ON public.doctors
  FOR SELECT USING (
    deleted_at IS NULL
    AND verification_status = 'verified'
    AND NOT hidden_by_doctor
  );

DROP POLICY IF EXISTS chambers_public_read ON public.chambers;
CREATE POLICY chambers_public_read ON public.chambers
  FOR SELECT USING (
    deleted_at IS NULL AND is_active = true
    AND doctor_id IN (
      SELECT d.id FROM public.doctors d
      WHERE d.verification_status = 'verified' AND NOT d.hidden_by_doctor
    )
  );

DROP POLICY IF EXISTS chamber_photos_public_read ON public.chamber_photos;
CREATE POLICY chamber_photos_public_read ON public.chamber_photos
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.chambers c
      JOIN public.doctors d ON d.id = c.doctor_id
      WHERE c.id = chamber_photos.chamber_id
        AND c.deleted_at IS NULL AND c.is_active
        AND d.deleted_at IS NULL
        AND d.verification_status = 'verified'
        AND NOT d.hidden_by_doctor
    )
  );

-- Tables -----------------------------------------------------------------------

CREATE TABLE public.doctor_accounts (
  doctor_id       uuid PRIMARY KEY REFERENCES public.doctors(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_version text NOT NULL,
  consented_at    timestamptz NOT NULL DEFAULT now(),
  source          text NOT NULL CHECK (source IN ('invite', 'claim', 'transfer')),
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.doctor_claims (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id             uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  user_id               uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  registration_no_given text CHECK (registration_no_given IS NULL OR char_length(registration_no_given) <= 60),
  note                  text CHECK (note IS NULL OR char_length(note) <= 1000),
  consent_version       text NOT NULL,
  status                text NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  decided_by            uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  decided_at            timestamptz,
  decision_note         text CHECK (decision_note IS NULL OR char_length(decision_note) <= 1000),
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_doctor_claims_one_pending_per_user
  ON public.doctor_claims (user_id) WHERE status = 'pending';
CREATE INDEX idx_doctor_claims_doctor_status ON public.doctor_claims (doctor_id, status);
CREATE INDEX idx_doctor_claims_user ON public.doctor_claims (user_id, created_at DESC);

CREATE TABLE public.doctor_claim_invites (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id  uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  used_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_doctor_claim_invites_doctor ON public.doctor_claim_invites (doctor_id);

CREATE TABLE public.doctor_profile_revisions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doctor_id     uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  actor_user_id uuid,
  kind          text NOT NULL,
  changes       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_doctor_profile_revisions_doctor
  ON public.doctor_profile_revisions (doctor_id, created_at DESC);

ALTER TABLE public.doctor_accounts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_claims            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_claim_invites     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_profile_revisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctor_accounts_select_own ON public.doctor_accounts
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY doctor_claims_select_own ON public.doctor_claims
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY doctor_profile_revisions_select_own ON public.doctor_profile_revisions
  FOR SELECT TO authenticated USING (
    doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = auth.uid())
  );

REVOKE ALL ON public.doctor_accounts, public.doctor_claims,
              public.doctor_claim_invites, public.doctor_profile_revisions
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.doctor_accounts, public.doctor_claims,
                public.doctor_profile_revisions TO authenticated;
GRANT ALL ON public.doctor_accounts, public.doctor_claims,
             public.doctor_claim_invites, public.doctor_profile_revisions TO service_role;

-- Signed-in user: request a claim ----------------------------------------------

CREATE OR REPLACE FUNCTION private.request_doctor_claim_impl(
  p_doctor_id uuid,
  p_registration_no text,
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
  IF NOT EXISTS (
    SELECT 1 FROM public.doctors d WHERE d.id = p_doctor_id AND d.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'doctor_not_found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.user_id = v_uid) THEN
    RAISE EXCEPTION 'already_has_profile';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.doctor_claims c WHERE c.user_id = v_uid AND c.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'claim_already_pending';
  END IF;
  IF (
    SELECT count(*) FROM public.doctor_claims c
    WHERE c.user_id = v_uid AND c.created_at > now() - interval '1 day'
  ) >= 5 THEN
    RAISE EXCEPTION 'too_many_claims';
  END IF;

  INSERT INTO public.doctor_claims (doctor_id, user_id, registration_no_given, note, consent_version)
  VALUES (
    p_doctor_id, v_uid,
    NULLIF(btrim(left(p_registration_no, 60)), ''),
    NULLIF(btrim(left(p_note, 1000)), ''),
    btrim(p_consent_version)
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.withdraw_doctor_claim_impl(p_claim_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  UPDATE public.doctor_claims
     SET status = 'withdrawn', decided_at = now()
   WHERE id = p_claim_id AND user_id = auth.uid() AND status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claim_not_found';
  END IF;
END;
$function$;

-- Signed-in user: redeem an admin-issued invite ---------------------------------

CREATE OR REPLACE FUNCTION private.redeem_doctor_invite_impl(
  p_token text,
  p_consent_version text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_inv public.doctor_claim_invites%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_consent_version IS NULL OR btrim(p_consent_version) = '' THEN
    RAISE EXCEPTION 'consent_required';
  END IF;
  IF p_token IS NULL OR char_length(p_token) < 20 OR char_length(p_token) > 200 THEN
    RAISE EXCEPTION 'invite_invalid';
  END IF;

  SELECT * INTO v_inv
    FROM public.doctor_claim_invites i
   WHERE i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
   FOR UPDATE;

  IF NOT FOUND OR v_inv.used_at IS NOT NULL OR v_inv.expires_at <= now()
     OR NOT EXISTS (
       SELECT 1 FROM public.doctors d WHERE d.id = v_inv.doctor_id AND d.deleted_at IS NULL
     ) THEN
    RAISE EXCEPTION 'invite_invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.user_id = v_uid) THEN
    RAISE EXCEPTION 'already_has_profile';
  END IF;
  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.doctor_id = v_inv.doctor_id) THEN
    RAISE EXCEPTION 'doctor_already_claimed';
  END IF;

  INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
  VALUES (v_inv.doctor_id, v_uid, btrim(p_consent_version), 'invite');

  UPDATE public.doctor_claim_invites
     SET used_at = now(), used_by = v_uid
   WHERE id = v_inv.id;

  -- The user's own open claims are now moot.
  UPDATE public.doctor_claims
     SET status = 'withdrawn', decided_at = now()
   WHERE user_id = v_uid AND status = 'pending';

  INSERT INTO public.doctor_claims
    (doctor_id, user_id, consent_version, status, decided_at, decision_note)
  VALUES
    (v_inv.doctor_id, v_uid, btrim(p_consent_version), 'approved', now(), 'invite');

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_inv.doctor_id, v_uid, 'claimed_via_invite',
          jsonb_build_object('invite_id', v_inv.id));

  RETURN v_inv.doctor_id;
END;
$function$;

-- Owner: hide / show my profile, read my account --------------------------------

CREATE OR REPLACE FUNCTION private.doctor_set_hidden_impl(p_hidden boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_doctor uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_hidden IS NULL THEN
    RAISE EXCEPTION 'invalid_input';
  END IF;
  SELECT a.doctor_id INTO v_doctor
    FROM public.doctor_accounts a WHERE a.user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;

  UPDATE public.doctors SET hidden_by_doctor = p_hidden WHERE id = v_doctor;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doctor, auth.uid(),
          CASE WHEN p_hidden THEN 'hidden' ELSE 'unhidden' END, '{}'::jsonb);
  RETURN p_hidden;
END;
$function$;

CREATE OR REPLACE FUNCTION private.get_my_doctor_account_impl()
RETURNS TABLE (
  doctor_id uuid,
  slug text,
  hidden_by_doctor boolean,
  verification_status public.verification_status,
  consented_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT d.id, d.slug, d.hidden_by_doctor, d.verification_status, a.consented_at
    FROM public.doctor_accounts a
    JOIN public.doctors d ON d.id = a.doctor_id
   WHERE auth.uid() IS NOT NULL AND a.user_id = auth.uid() AND d.deleted_at IS NULL;
$function$;

-- Public wrappers (SECURITY INVOKER, same pattern as get_my_answers) -------------

CREATE OR REPLACE FUNCTION public.request_doctor_claim(
  p_doctor_id uuid, p_registration_no text, p_note text, p_consent_version text
) RETURNS uuid
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.request_doctor_claim_impl(p_doctor_id, p_registration_no, p_note, p_consent_version);
$function$;

CREATE OR REPLACE FUNCTION public.withdraw_doctor_claim(p_claim_id uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.withdraw_doctor_claim_impl(p_claim_id);
$function$;

CREATE OR REPLACE FUNCTION public.redeem_doctor_invite(p_token text, p_consent_version text)
RETURNS uuid
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.redeem_doctor_invite_impl(p_token, p_consent_version);
$function$;

CREATE OR REPLACE FUNCTION public.doctor_set_hidden(p_hidden boolean)
RETURNS boolean
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_set_hidden_impl(p_hidden);
$function$;

CREATE OR REPLACE FUNCTION public.get_my_doctor_account()
RETURNS TABLE (
  doctor_id uuid,
  slug text,
  hidden_by_doctor boolean,
  verification_status public.verification_status,
  consented_at timestamptz
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT * FROM private.get_my_doctor_account_impl();
$function$;

REVOKE ALL ON FUNCTION
  private.request_doctor_claim_impl(uuid, text, text, text),
  private.withdraw_doctor_claim_impl(uuid),
  private.redeem_doctor_invite_impl(text, text),
  private.doctor_set_hidden_impl(boolean),
  private.get_my_doctor_account_impl(),
  public.request_doctor_claim(uuid, text, text, text),
  public.withdraw_doctor_claim(uuid),
  public.redeem_doctor_invite(text, text),
  public.doctor_set_hidden(boolean),
  public.get_my_doctor_account()
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  private.request_doctor_claim_impl(uuid, text, text, text),
  private.withdraw_doctor_claim_impl(uuid),
  private.redeem_doctor_invite_impl(text, text),
  private.doctor_set_hidden_impl(boolean),
  private.get_my_doctor_account_impl(),
  public.request_doctor_claim(uuid, text, text, text),
  public.withdraw_doctor_claim(uuid),
  public.redeem_doctor_invite(text, text),
  public.doctor_set_hidden(boolean),
  public.get_my_doctor_account()
  TO authenticated;

-- Admin (service role only): decide a claim -------------------------------------
-- Approve links the user to the doctor atomically. If the doctor already has an
-- owner, approval needs p_replace = true (ownership transfer) so a dispute is never
-- resolved by accident.

CREATE OR REPLACE FUNCTION public.admin_decide_doctor_claim(
  p_claim_id uuid,
  p_decision text,
  p_admin_id uuid,
  p_note text DEFAULT NULL,
  p_replace boolean DEFAULT false
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_claim public.doctor_claims%ROWTYPE;
  v_old_owner uuid;
  v_source text := 'claim';
  v_note text := NULLIF(btrim(left(p_note, 1000)), '');
BEGIN
  IF p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'invalid_decision';
  END IF;

  SELECT * INTO v_claim FROM public.doctor_claims WHERE id = p_claim_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claim_not_found';
  END IF;
  IF v_claim.status <> 'pending' THEN
    RAISE EXCEPTION 'claim_not_pending';
  END IF;

  IF p_decision = 'reject' THEN
    UPDATE public.doctor_claims
       SET status = 'rejected', decided_by = p_admin_id, decided_at = now(), decision_note = v_note
     WHERE id = p_claim_id;
    RETURN 'rejected';
  END IF;

  IF EXISTS (SELECT 1 FROM public.doctor_accounts a WHERE a.user_id = v_claim.user_id) THEN
    RAISE EXCEPTION 'user_already_has_profile';
  END IF;

  SELECT a.user_id INTO v_old_owner
    FROM public.doctor_accounts a WHERE a.doctor_id = v_claim.doctor_id FOR UPDATE;
  IF FOUND THEN
    IF NOT COALESCE(p_replace, false) THEN
      RAISE EXCEPTION 'doctor_already_claimed';
    END IF;
    DELETE FROM public.doctor_accounts WHERE doctor_id = v_claim.doctor_id;
    v_source := 'transfer';
    INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
    VALUES (v_claim.doctor_id, NULL, 'ownership_transferred',
            jsonb_build_object('from_user', v_old_owner, 'to_user', v_claim.user_id,
                               'claim_id', v_claim.id, 'admin_id', p_admin_id));
  END IF;

  INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
  VALUES (v_claim.doctor_id, v_claim.user_id, v_claim.consent_version, v_source);

  UPDATE public.doctor_claims
     SET status = 'approved', decided_by = p_admin_id, decided_at = now(), decision_note = v_note
   WHERE id = p_claim_id;

  UPDATE public.doctor_claims
     SET status = 'rejected', decided_by = p_admin_id, decided_at = now(),
         decision_note = 'Another claim for this profile was approved'
   WHERE doctor_id = v_claim.doctor_id AND status = 'pending' AND id <> p_claim_id;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_claim.doctor_id, v_claim.user_id, 'claim_approved',
          jsonb_build_object('claim_id', v_claim.id, 'admin_id', p_admin_id, 'source', v_source));

  RETURN 'approved';
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_decide_doctor_claim(uuid, text, uuid, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_decide_doctor_claim(uuid, text, uuid, text, boolean)
  TO service_role;
