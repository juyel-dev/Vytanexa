-- Doctor profile photos with admin approval.
--
-- A doctor uploads a WebP to the private bucket doctor-photo-submissions (storage policy: only
-- into their own <doctor_id>/ folder) and registers it with doctor_submit_photo(). An admin
-- approves (the admin API copies the object to the public bucket doctor-photos and the DB
-- function sets doctors.photo_url) or rejects it. Doctors cannot write doctors.photo_url.

CREATE TABLE public.doctor_photo_submissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id     uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- <doctor_id>/<photo_id>.webp inside doctor-photo-submissions
  storage_path  text NOT NULL UNIQUE
                CHECK (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected', 'replaced')),
  decided_by    uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  decided_at    timestamptz,
  decision_note text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_doctor_photo_one_pending
  ON public.doctor_photo_submissions (doctor_id) WHERE status = 'pending';
CREATE INDEX idx_doctor_photo_submissions_status
  ON public.doctor_photo_submissions (status, created_at);

ALTER TABLE public.doctor_photo_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctor_photo_submissions_owner_read ON public.doctor_photo_submissions
  FOR SELECT TO authenticated
  USING (doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = auth.uid()));

REVOKE ALL ON public.doctor_photo_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.doctor_photo_submissions TO authenticated;
GRANT ALL ON public.doctor_photo_submissions TO service_role;

-- Owner: register an uploaded photo -------------------------------------------------------

CREATE OR REPLACE FUNCTION private.doctor_submit_photo_impl(p_path text)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_path IS NULL
     OR p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
     OR pg_catalog.split_part(p_path, '/', 1) <> v_doc::text THEN
    RAISE EXCEPTION 'invalid_path';
  END IF;
  IF (SELECT count(*) FROM public.doctor_photo_submissions s
       WHERE s.doctor_id = v_doc AND s.created_at > now() - interval '1 day') >= 10 THEN
    RAISE EXCEPTION 'too_many_photos';
  END IF;

  UPDATE public.doctor_photo_submissions
     SET status = 'replaced', decided_at = now()
   WHERE doctor_id = v_doc AND status = 'pending';

  INSERT INTO public.doctor_photo_submissions (doctor_id, user_id, storage_path)
  VALUES (v_doc, v_uid, p_path)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_submit_photo(p_path text)
RETURNS uuid
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_submit_photo_impl(p_path);
$function$;

REVOKE ALL ON FUNCTION private.doctor_submit_photo_impl(text), public.doctor_submit_photo(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.doctor_submit_photo_impl(text), public.doctor_submit_photo(text) TO authenticated;

-- Admin: decide (service role only) -------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_decide_doctor_photo(
  p_id uuid,
  p_decision text,
  p_admin_id uuid,
  p_photo_url text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  s public.doctor_photo_submissions%ROWTYPE;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'invalid_decision';
  END IF;
  SELECT * INTO s FROM public.doctor_photo_submissions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'photo_not_found';
  END IF;
  IF s.status <> 'pending' THEN
    RAISE EXCEPTION 'photo_not_pending';
  END IF;

  IF p_decision = 'approve' THEN
    IF p_photo_url IS NULL
       OR p_photo_url !~ ('^https://[^[:space:]]+/storage/v1/object/public/doctor-photos/' || s.doctor_id::text || '/' || s.id::text || '\.webp$') THEN
      RAISE EXCEPTION 'invalid_photo_url';
    END IF;
    UPDATE public.doctors SET photo_url = p_photo_url WHERE id = s.doctor_id;
    INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
    VALUES (s.doctor_id, p_admin_id, 'photo', jsonb_build_object('op', 'approved', 'submission_id', s.id));
  END IF;

  UPDATE public.doctor_photo_submissions
     SET status = CASE p_decision WHEN 'approve' THEN 'approved' ELSE 'rejected' END,
         decided_by = p_admin_id,
         decided_at = now(),
         decision_note = NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '')
   WHERE id = s.id;

  RETURN CASE p_decision WHEN 'approve' THEN 'approved' ELSE 'rejected' END;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_decide_doctor_photo(uuid, text, uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_decide_doctor_photo(uuid, text, uuid, text, text) TO service_role;

-- Storage ---------------------------------------------------------------------------------
-- Private submissions bucket (owner can upload into <own doctor id>/ and read it back; no
-- update/delete) and a public bucket for approved photos (written by the service role only).
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('doctor-photo-submissions', 'doctor-photo-submissions', false, 307200, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE
      SET public = false, file_size_limit = 307200, allowed_mime_types = ARRAY['image/webp'];
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('doctor-photos', 'doctor-photos', true, 307200, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE
      SET public = true, file_size_limit = 307200, allowed_mime_types = ARRAY['image/webp'];

    EXECUTE 'DROP POLICY IF EXISTS doctor_photo_submissions_upload ON storage.objects';
    EXECUTE $p$
      CREATE POLICY doctor_photo_submissions_upload ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'doctor-photo-submissions'
          AND name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
          AND split_part(name, '/', 1) IN (
            SELECT a.doctor_id::text FROM public.doctor_accounts a WHERE a.user_id = auth.uid()
          )
        )
    $p$;
    EXECUTE 'DROP POLICY IF EXISTS doctor_photo_submissions_read ON storage.objects';
    EXECUTE $p$
      CREATE POLICY doctor_photo_submissions_read ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'doctor-photo-submissions'
          AND split_part(name, '/', 1) IN (
            SELECT a.doctor_id::text FROM public.doctor_accounts a WHERE a.user_id = auth.uid()
          )
        )
    $p$;
  END IF;
END $$;
