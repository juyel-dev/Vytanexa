-- Doctor photo tools: delete the live photo, pick a decorative frame.
--
-- * doctor_delete_photo(): the owner clears doctors.photo_url, any pending submission is withdrawn,
--   and the old public URL is returned so the browser can remove the stored file.
-- * Owners may delete only the objects inside their own <doctor_id>/ folder (public photo bucket and
--   private submissions bucket). They still cannot write to the public bucket.
-- * doctors.photo_frame: purely decorative ring colour (no text, no badge), set by the owner without review.

ALTER TABLE public.doctors
  ADD COLUMN IF NOT EXISTS photo_frame text NOT NULL DEFAULT 'none'
  CHECK (photo_frame IN ('none', 'sky', 'mint', 'sunrise', 'aurora'));

-- Delete -------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.doctor_delete_photo_impl()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_old text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;

  SELECT d.photo_url INTO v_old FROM public.doctors d WHERE d.id = v_doc FOR UPDATE;

  UPDATE public.doctors SET photo_url = NULL WHERE id = v_doc;
  UPDATE public.doctor_photo_submissions
     SET status = 'replaced', decided_at = now()
   WHERE doctor_id = v_doc AND status = 'pending';

  IF v_old IS NOT NULL THEN
    INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
    VALUES (v_doc, v_uid, 'photo', jsonb_build_object('op', 'deleted'));
  END IF;
  RETURN v_old;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_delete_photo()
RETURNS text
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_delete_photo_impl();
$function$;

REVOKE ALL ON FUNCTION private.doctor_delete_photo_impl(), public.doctor_delete_photo()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.doctor_delete_photo_impl(), public.doctor_delete_photo() TO authenticated;

-- Frame --------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.doctor_set_photo_frame_impl(p_frame text)
RETURNS text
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
  IF p_frame IS NULL OR p_frame NOT IN ('none', 'sky', 'mint', 'sunrise', 'aurora') THEN
    RAISE EXCEPTION 'invalid_frame';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  UPDATE public.doctors SET photo_frame = p_frame WHERE id = v_doc;
  RETURN p_frame;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_set_photo_frame(p_frame text)
RETURNS text
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_set_photo_frame_impl(p_frame);
$function$;

REVOKE ALL ON FUNCTION private.doctor_set_photo_frame_impl(text), public.doctor_set_photo_frame(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.doctor_set_photo_frame_impl(text), public.doctor_set_photo_frame(text) TO authenticated;

-- Storage: owners may remove their own files --------------------------------------------------

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS doctor_photos_owner_delete ON storage.objects';
    EXECUTE $p$
      CREATE POLICY doctor_photos_owner_delete ON storage.objects
        FOR DELETE TO authenticated
        USING (
          bucket_id = 'doctor-photos'
          AND split_part(name, '/', 1) IN (
            SELECT a.doctor_id::text FROM public.doctor_accounts a WHERE a.user_id = auth.uid()
          )
        )
    $p$;
    EXECUTE 'DROP POLICY IF EXISTS doctor_photo_submissions_owner_delete ON storage.objects';
    EXECUTE $p$
      CREATE POLICY doctor_photo_submissions_owner_delete ON storage.objects
        FOR DELETE TO authenticated
        USING (
          bucket_id = 'doctor-photo-submissions'
          AND split_part(name, '/', 1) IN (
            SELECT a.doctor_id::text FROM public.doctor_accounts a WHERE a.user_id = auth.uid()
          )
        )
    $p$;
  END IF;
END $$;
