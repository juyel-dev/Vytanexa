-- The owner's profile payload now carries the chosen photo frame (decorative ring colour).
CREATE OR REPLACE FUNCTION private.get_my_doctor_profile_impl()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT jsonb_build_object(
    'doctor', jsonb_build_object(
      'id', d.id,
      'slug', d.slug,
      'name_translations', d.name_translations,
      'bio_translations', d.bio_translations,
      'photo_url', d.photo_url,
      'photo_frame', d.photo_frame,
      'category_id', d.category_id,
      'degree', to_jsonb(d.degree),
      'expertise_tags', to_jsonb(d.expertise_tags),
      'treats_conditions', to_jsonb(d.treats_conditions),
      'languages', to_jsonb(d.languages),
      'experience_years', d.experience_years,
      'whatsapp_number', d.whatsapp_number,
      'registration_no', d.registration_no,
      'registration_council', d.registration_council,
      'verification_status', d.verification_status,
      'registration_unverified', d.registration_unverified,
      'hidden_by_doctor', d.hidden_by_doctor
    ),
    'chambers', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) - 'deleted_at' ORDER BY c.display_order, c.created_at)
        FROM public.chambers c
       WHERE c.doctor_id = d.id AND c.deleted_at IS NULL
    ), '[]'::jsonb)
  )
    FROM public.doctor_accounts a
    JOIN public.doctors d ON d.id = a.doctor_id
   WHERE auth.uid() IS NOT NULL AND a.user_id = auth.uid() AND d.deleted_at IS NULL;
$function$;
