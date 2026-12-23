-- Doctors add chamber photos, an admin approves them.
--
-- A doctor uploads a WebP to the private bucket chamber-photo-submissions (only into their own
-- <doctor_id>/ folder) and registers it with doctor_submit_chamber_photo(). The admin API copies an
-- approved file to the public chamber-photos bucket; admin_decide_chamber_photo() then points
-- chamber_photos at it. Doctors still cannot write chamber_photos.

CREATE TABLE public.chamber_photo_submissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id     uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  chamber_id    uuid NOT NULL REFERENCES public.chambers(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('signboard', 'entrance', 'inside')),
  storage_path  text NOT NULL UNIQUE
                CHECK (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected', 'replaced')),
  decided_by    uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  decided_at    timestamptz,
  decision_note text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_chamber_photo_one_pending
  ON public.chamber_photo_submissions (chamber_id, kind) WHERE status = 'pending';
CREATE INDEX idx_chamber_photo_submissions_status
  ON public.chamber_photo_submissions (status, created_at);
CREATE INDEX idx_chamber_photo_submissions_doctor
  ON public.chamber_photo_submissions (doctor_id, created_at);

ALTER TABLE public.chamber_photo_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY chamber_photo_submissions_owner_read ON public.chamber_photo_submissions
  FOR SELECT TO authenticated
  USING (doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = auth.uid()));

REVOKE ALL ON public.chamber_photo_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.chamber_photo_submissions TO authenticated;
GRANT ALL ON public.chamber_photo_submissions TO service_role;

CREATE OR REPLACE FUNCTION private.doctor_submit_chamber_photo_impl(p_chamber_id uuid, p_kind text, p_path text)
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
  IF p_kind IS NULL OR p_kind NOT IN ('signboard', 'entrance', 'inside') THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.chambers c
                  WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'chamber_not_found';
  END IF;
  IF p_path IS NULL
     OR p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
     OR pg_catalog.split_part(p_path, '/', 1) <> v_doc::text THEN
    RAISE EXCEPTION 'invalid_path';
  END IF;
  IF (SELECT count(*) FROM public.chamber_photo_submissions s
       WHERE s.doctor_id = v_doc AND s.created_at > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'too_many_photos';
  END IF;

  UPDATE public.chamber_photo_submissions
     SET status = 'replaced', decided_at = now()
   WHERE chamber_id = p_chamber_id AND kind = p_kind AND status = 'pending';

  INSERT INTO public.chamber_photo_submissions (doctor_id, chamber_id, user_id, kind, storage_path)
  VALUES (v_doc, p_chamber_id, v_uid, p_kind, p_path)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_submit_chamber_photo(p_chamber_id uuid, p_kind text, p_path text)
RETURNS uuid
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_submit_chamber_photo_impl(p_chamber_id, p_kind, p_path);
$function$;

REVOKE ALL ON FUNCTION private.doctor_submit_chamber_photo_impl(uuid, text, text), public.doctor_submit_chamber_photo(uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.doctor_submit_chamber_photo_impl(uuid, text, text), public.doctor_submit_chamber_photo(uuid, text, text)
  TO authenticated;

-- Returns the storage path of the public photo that was replaced (or NULL), so the file can be removed.
CREATE OR REPLACE FUNCTION public.admin_decide_chamber_photo(
  p_id uuid,
  p_decision text,
  p_admin_id uuid,
  p_note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  s public.chamber_photo_submissions%ROWTYPE;
  v_old text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'invalid_decision';
  END IF;
  SELECT * INTO s FROM public.chamber_photo_submissions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'photo_not_found';
  END IF;
  IF s.status <> 'pending' THEN
    RAISE EXCEPTION 'photo_not_pending';
  END IF;

  IF p_decision = 'approve' THEN
    SELECT p.storage_path INTO v_old FROM public.chamber_photos p
     WHERE p.chamber_id = s.chamber_id AND p.kind = s.kind FOR UPDATE;
    INSERT INTO public.chamber_photos (chamber_id, kind, storage_path)
    VALUES (s.chamber_id, s.kind, s.doctor_id::text || '/' || s.chamber_id::text || '/' || s.id::text || '.webp')
    ON CONFLICT (chamber_id, kind) DO UPDATE SET storage_path = EXCLUDED.storage_path;
  END IF;

  UPDATE public.chamber_photo_submissions
     SET status = CASE p_decision WHEN 'approve' THEN 'approved' ELSE 'rejected' END,
         decided_by = p_admin_id,
         decided_at = now(),
         decision_note = NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '')
   WHERE id = s.id;
  RETURN v_old;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_decide_chamber_photo(uuid, text, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_decide_chamber_photo(uuid, text, uuid, text) TO service_role;

DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('chamber-photo-submissions', 'chamber-photo-submissions', false, 307200, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE
      SET public = false, file_size_limit = 307200, allowed_mime_types = ARRAY['image/webp'];

    EXECUTE 'DROP POLICY IF EXISTS chamber_photo_submissions_upload ON storage.objects';
    EXECUTE $p$
      CREATE POLICY chamber_photo_submissions_upload ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'chamber-photo-submissions'
          AND name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
          AND split_part(name, '/', 1) IN (
            SELECT a.doctor_id::text FROM public.doctor_accounts a WHERE a.user_id = auth.uid())
        )
    $p$;
    EXECUTE 'DROP POLICY IF EXISTS chamber_photo_submissions_read ON storage.objects';
    EXECUTE $p$
      CREATE POLICY chamber_photo_submissions_read ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'chamber-photo-submissions'
          AND split_part(name, '/', 1) IN (
            SELECT a.doctor_id::text FROM public.doctor_accounts a WHERE a.user_id = auth.uid())
        )
    $p$;
  END IF;
END $$;
