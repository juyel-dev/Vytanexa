-- Doctor portal home: the owner reads their own profile summary even while it is hidden or
-- not yet verified (the public read policies would return nothing in those states).
-- Additive: a new function pair, same private-impl + invoker-wrapper pattern as get_my_answers.

CREATE OR REPLACE FUNCTION private.get_my_doctor_home_impl()
RETURNS TABLE (
  doctor_id uuid,
  slug text,
  hidden_by_doctor boolean,
  verification_status public.verification_status,
  name_translations jsonb,
  photo_url text,
  bio_translations jsonb,
  degree text[],
  expertise_tags text[],
  languages text[],
  experience_years integer,
  view_count integer,
  chamber_count integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT d.id, d.slug, d.hidden_by_doctor, d.verification_status, d.name_translations,
         d.photo_url, d.bio_translations, d.degree, d.expertise_tags, d.languages,
         d.experience_years, d.view_count,
         (SELECT count(*)::integer FROM public.chambers c
           WHERE c.doctor_id = d.id AND c.deleted_at IS NULL AND c.is_active)
    FROM public.doctor_accounts a
    JOIN public.doctors d ON d.id = a.doctor_id
   WHERE auth.uid() IS NOT NULL AND a.user_id = auth.uid() AND d.deleted_at IS NULL;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_doctor_home()
RETURNS TABLE (
  doctor_id uuid,
  slug text,
  hidden_by_doctor boolean,
  verification_status public.verification_status,
  name_translations jsonb,
  photo_url text,
  bio_translations jsonb,
  degree text[],
  expertise_tags text[],
  languages text[],
  experience_years integer,
  view_count integer,
  chamber_count integer
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT * FROM private.get_my_doctor_home_impl();
$function$;

REVOKE ALL ON FUNCTION private.get_my_doctor_home_impl(), public.get_my_doctor_home()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.get_my_doctor_home_impl(), public.get_my_doctor_home()
  TO authenticated;
