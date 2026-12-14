-- Public, read-only effective schedule for verified doctors.
-- Weekly sessions and date-specific cancel/add/change overrides are resolved in IST.
-- This deliberately runs as the caller so existing RLS policies remain the visibility boundary.

CREATE OR REPLACE FUNCTION public.get_public_doctor_effective_schedule(
  p_doctor_ids uuid[],
  p_from date,
  p_to date
)
RETURNS TABLE (
  doctor_id uuid,
  on_date date,
  chamber_id uuid,
  chamber_name text,
  start_min int,
  end_min int,
  source text,
  is_available boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  WITH bounds AS (
    SELECT p_doctor_ids AS doctor_ids, p_from AS from_date, p_to AS to_date
     WHERE p_doctor_ids IS NOT NULL
       AND pg_catalog.cardinality(p_doctor_ids) BETWEEN 1 AND 50
       AND p_from IS NOT NULL
       AND p_to IS NOT NULL
       AND p_from >= (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date
       AND p_to >= p_from
       AND p_to <= p_from + 30
  ),
  visible_doctors AS (
    SELECT d.id
      FROM public.doctors d
      JOIN bounds b ON d.id = ANY (b.doctor_ids)
     WHERE d.deleted_at IS NULL
       AND d.verification_status = 'verified'
       AND NOT d.hidden_by_doctor
  ),
  days AS (
    SELECT gs::date AS on_date
      FROM bounds b
      CROSS JOIN LATERAL pg_catalog.generate_series(
        b.from_date::timestamp,
        b.to_date::timestamp,
        interval '1 day'
      ) AS gs
  ),
  weekly AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           s.chamber_id,
           c.chamber_name,
           s.start_min::int AS start_min,
           s.end_min::int AS end_min,
           'weekly'::text AS source,
           true AS is_available
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_sessions s
        ON s.doctor_id = vd.id
       AND s.is_active
       AND s.weekday = pg_catalog.extract(isodow FROM day.on_date)::int
      JOIN public.chambers c
        ON c.id = s.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
     WHERE NOT EXISTS (
       SELECT 1
         FROM public.chamber_session_exceptions x
        WHERE x.doctor_id = vd.id
          AND x.session_id = s.id
          AND x.on_date = day.on_date
          AND x.kind IN ('cancel', 'change')
     )
  ),
  cancelled AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           s.chamber_id,
           c.chamber_name,
           s.start_min::int AS start_min,
           s.end_min::int AS end_min,
           'cancelled'::text AS source,
           false AS is_available
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_sessions s
        ON s.doctor_id = vd.id
       AND s.is_active
       AND s.weekday = pg_catalog.extract(isodow FROM day.on_date)::int
      JOIN public.chambers c
        ON c.id = s.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.session_id = s.id
       AND x.on_date = day.on_date
       AND x.kind = 'cancel'
  ),
  added AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           x.chamber_id,
           c.chamber_name,
           x.start_min::int AS start_min,
           x.end_min::int AS end_min,
           'added'::text AS source,
           true AS is_available
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.on_date = day.on_date
       AND x.kind = 'add'
      JOIN public.chambers c
        ON c.id = x.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
  ),
  changed AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           x.chamber_id,
           c.chamber_name,
           x.start_min::int AS start_min,
           x.end_min::int AS end_min,
           'changed'::text AS source,
           true AS is_available
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.on_date = day.on_date
       AND x.kind = 'change'
      JOIN public.chamber_sessions original
        ON original.id = x.session_id
       AND original.doctor_id = vd.id
       AND original.is_active
       AND original.weekday = pg_catalog.extract(isodow FROM day.on_date)::int
      JOIN public.chambers c
        ON c.id = x.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
  )
  SELECT * FROM weekly
  UNION ALL
  SELECT * FROM cancelled
  UNION ALL
  SELECT * FROM added
  UNION ALL
  SELECT * FROM changed
  ORDER BY on_date, start_min, end_min, chamber_id;
$function$;

REVOKE ALL ON FUNCTION public.get_public_doctor_effective_schedule(uuid[], date, date)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_doctor_effective_schedule(uuid[], date, date)
  TO anon, authenticated;
