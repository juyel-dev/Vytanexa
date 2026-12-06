-- Admin review of doctor self-edits that were flagged (name, qualifications, specialty,
-- registration). The admin can approve (optionally restoring the Verified badge that a
-- registration change removed) or revert the flagged fields to their previous values.
-- Service role only; the admin API route enforces the admin role and writes the audit log.

CREATE OR REPLACE FUNCTION public.admin_review_doctor_revision(
  p_revision_id bigint,
  p_decision text,
  p_admin_id uuid,
  p_restore_badge boolean DEFAULT false
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  r public.doctor_profile_revisions%ROWTYPE;
  v_key text;
  v_val jsonb;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approve', 'revert') THEN
    RAISE EXCEPTION 'invalid_decision';
  END IF;

  SELECT * INTO r FROM public.doctor_profile_revisions WHERE id = p_revision_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'revision_not_found';
  END IF;
  IF r.kind <> 'profile' OR NOT r.needs_review OR r.reviewed_at IS NOT NULL THEN
    RAISE EXCEPTION 'revision_not_pending';
  END IF;

  IF p_decision = 'revert' THEN
    FOR v_key, v_val IN SELECT key, value FROM jsonb_each(COALESCE(r.changes -> 'before', '{}'::jsonb)) LOOP
      CASE v_key
        WHEN 'name_translations' THEN
          UPDATE public.doctors SET name_translations = v_val WHERE id = r.doctor_id;
        WHEN 'degree' THEN
          UPDATE public.doctors SET degree = ARRAY(SELECT jsonb_array_elements_text(v_val)) WHERE id = r.doctor_id;
        WHEN 'category_id' THEN
          UPDATE public.doctors SET category_id = (v_val #>> '{}')::uuid WHERE id = r.doctor_id;
        WHEN 'registration_no' THEN
          UPDATE public.doctors SET registration_no = v_val #>> '{}' WHERE id = r.doctor_id;
        WHEN 'registration_council' THEN
          UPDATE public.doctors SET registration_council = v_val #>> '{}' WHERE id = r.doctor_id;
        ELSE
          NULL;
      END CASE;
    END LOOP;
  END IF;

  IF p_restore_badge THEN
    UPDATE public.doctors SET registration_unverified = false WHERE id = r.doctor_id;
  END IF;

  UPDATE public.doctor_profile_revisions
     SET reviewed_by = p_admin_id, reviewed_at = now()
   WHERE id = r.id;

  RETURN p_decision;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_review_doctor_revision(bigint, text, uuid, boolean)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_doctor_revision(bigint, text, uuid, boolean) TO service_role;
