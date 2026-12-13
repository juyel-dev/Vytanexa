-- Scheduling foundation: one doctor-wide source of truth for chamber sessions.
--
-- * chamber_sessions: one row per recurring weekly session (chamber, ISO weekday 1=Mon..7=Sun, start/end in minutes
--   after midnight, IST). A chamber can have many sessions a day, a day can hold many chambers, and one doctor
--   can never sit in two places at once: an exclusion constraint rejects overlaps doctor-wide.
-- * chamber_session_exceptions: date-specific cancel / add / change, which override the weekly pattern for that date.
-- * chambers.schedule stays as a derived cache (rebuilt from the sessions) so the public profile, search and the
--   admin panel keep working. A legacy write to chambers.schedule is converted into sessions, never ignored.
-- * Archiving a chamber keeps its sessions (inactive), it never discards them.
-- All writes go through the RPCs below; the tables are read-only to clients (owner and public policies).

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- Tables -------------------------------------------------------------------------------------

CREATE TABLE public.chamber_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id   uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  chamber_id  uuid NOT NULL REFERENCES public.chambers(id) ON DELETE CASCADE,
  weekday     smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_min   smallint NOT NULL CHECK (start_min BETWEEN 0 AND 1438),
  end_min     smallint NOT NULL CHECK (end_min BETWEEN 1 AND 1439),
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chamber_sessions_order CHECK (end_min > start_min),
  CONSTRAINT chamber_sessions_no_overlap EXCLUDE USING gist (
    doctor_id extensions.gist_uuid_ops WITH =,
    weekday   extensions.gist_int2_ops WITH =,
    (int4range(start_min::int, end_min::int)) WITH &&
  ) WHERE (is_active)
);
CREATE INDEX chamber_sessions_chamber_idx ON public.chamber_sessions (chamber_id);

CREATE TABLE public.chamber_session_exceptions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id   uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  on_date     date NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('cancel', 'add', 'change')),
  session_id  uuid REFERENCES public.chamber_sessions(id) ON DELETE CASCADE,
  chamber_id  uuid REFERENCES public.chambers(id) ON DELETE CASCADE,
  start_min   smallint,
  end_min     smallint,
  note        text CHECK (note IS NULL OR char_length(note) <= 200),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chamber_session_exceptions_shape CHECK (
    (kind = 'cancel' AND session_id IS NOT NULL AND chamber_id IS NULL AND start_min IS NULL AND end_min IS NULL)
    OR (kind = 'add' AND session_id IS NULL AND chamber_id IS NOT NULL
        AND start_min BETWEEN 0 AND 1438 AND end_min BETWEEN 1 AND 1439 AND end_min > start_min)
    OR (kind = 'change' AND session_id IS NOT NULL AND chamber_id IS NOT NULL
        AND start_min BETWEEN 0 AND 1438 AND end_min BETWEEN 1 AND 1439 AND end_min > start_min)
  )
);
CREATE UNIQUE INDEX chamber_session_exceptions_one_per_session_date
  ON public.chamber_session_exceptions (session_id, on_date) WHERE session_id IS NOT NULL;
CREATE INDEX chamber_session_exceptions_doctor_date_idx ON public.chamber_session_exceptions (doctor_id, on_date);

CREATE TRIGGER trg_chamber_sessions_updated_at
  BEFORE UPDATE ON public.chamber_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.chamber_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamber_session_exceptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.chamber_sessions, public.chamber_session_exceptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.chamber_sessions, public.chamber_session_exceptions TO anon, authenticated;

CREATE POLICY chamber_sessions_owner_read ON public.chamber_sessions FOR SELECT TO authenticated
  USING (doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = (SELECT auth.uid())));
-- Public: sessions of chambers a visitor may already see (the chambers policy carries the verified/visible rules).
CREATE POLICY chamber_sessions_public_read ON public.chamber_sessions FOR SELECT TO anon, authenticated
  USING (is_active AND EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = chamber_id));

CREATE POLICY chamber_session_exceptions_owner_read ON public.chamber_session_exceptions FOR SELECT TO authenticated
  USING (doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = (SELECT auth.uid())));
CREATE POLICY chamber_session_exceptions_public_read ON public.chamber_session_exceptions FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.doctors d WHERE d.id = doctor_id));

-- Helpers ------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.weekday_key(p int) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
AS $$ SELECT (ARRAY['mon','tue','wed','thu','fri','sat','sun'])[p] $$;

CREATE OR REPLACE FUNCTION private.minutes_to_hhmm(p int) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
AS $$ SELECT pg_catalog.lpad((p / 60)::text, 2, '0') || ':' || pg_catalog.lpad((p % 60)::text, 2, '0') $$;

-- NULL for anything that is not a valid HH:MM.
CREATE OR REPLACE FUNCTION private.hhmm_to_minutes(p text) RETURNS int
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
AS $$ SELECT CASE WHEN p ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                  THEN (substr(p, 1, 2)::int * 60 + substr(p, 4, 2)::int) END $$;

-- Rebuilds the legacy chambers.schedule cache from the active sessions.
CREATE OR REPLACE FUNCTION private.sync_chamber_schedule(p_chamber uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_new jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'day', private.weekday_key(s.weekday::int),
           'open', private.minutes_to_hhmm(s.start_min::int),
           'close', private.minutes_to_hhmm(s.end_min::int)) ORDER BY s.weekday, s.start_min), '[]'::jsonb)
    INTO v_new
    FROM public.chamber_sessions s
   WHERE s.chamber_id = p_chamber AND s.is_active;
  UPDATE public.chambers SET schedule = v_new WHERE id = p_chamber AND schedule IS DISTINCT FROM v_new;
END;
$function$;

CREATE OR REPLACE FUNCTION private.chamber_sessions_sync_trg() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $function$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM private.sync_chamber_schedule(OLD.chamber_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF TG_OP = 'INSERT' OR NEW.chamber_id IS DISTINCT FROM OLD.chamber_id THEN
      PERFORM private.sync_chamber_schedule(NEW.chamber_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$function$;

CREATE TRIGGER chamber_sessions_sync
  AFTER INSERT OR UPDATE OR DELETE ON public.chamber_sessions
  FOR EACH ROW EXECUTE FUNCTION private.chamber_sessions_sync_trg();

-- Parses a legacy schedule array into rows; anything malformed is an error, never silently dropped.
CREATE OR REPLACE FUNCTION private.parse_schedule_slots(p_schedule jsonb)
RETURNS TABLE (weekday int, start_min int, end_min int)
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog
AS $function$
DECLARE
  v_slot jsonb;
BEGIN
  IF jsonb_typeof(p_schedule) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'invalid_schedule';
  END IF;
  FOR v_slot IN SELECT value FROM jsonb_array_elements(p_schedule) LOOP
    IF jsonb_typeof(v_slot) <> 'object' THEN
      RAISE EXCEPTION 'invalid_schedule';
    END IF;
    weekday := array_position(ARRAY['mon','tue','wed','thu','fri','sat','sun'], v_slot ->> 'day');
    start_min := private.hhmm_to_minutes(v_slot ->> 'open');
    end_min := private.hhmm_to_minutes(v_slot ->> 'close');
    IF weekday IS NULL OR start_min IS NULL OR end_min IS NULL OR start_min >= end_min THEN
      RAISE EXCEPTION 'invalid_schedule';
    END IF;
    RETURN NEXT;
  END LOOP;
END;
$function$;

-- A legacy write to chambers.schedule (old editor, admin panel) becomes sessions. Sessions that already
-- match are kept as they are, so their date-specific exceptions survive an unrelated edit.
CREATE OR REPLACE FUNCTION private.chambers_schedule_to_sessions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $function$
BEGIN
  PERFORM 1 FROM private.parse_schedule_slots(NEW.schedule);

  DELETE FROM public.chamber_sessions s
   WHERE s.chamber_id = NEW.id AND s.is_active
     AND NOT EXISTS (SELECT 1 FROM private.parse_schedule_slots(NEW.schedule) w
                      WHERE w.weekday = s.weekday AND w.start_min = s.start_min AND w.end_min = s.end_min);

  BEGIN
    INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min)
    SELECT DISTINCT NEW.doctor_id, NEW.id, w.weekday, w.start_min, w.end_min
      FROM private.parse_schedule_slots(NEW.schedule) w
     WHERE NOT EXISTS (SELECT 1 FROM public.chamber_sessions s
                        WHERE s.chamber_id = NEW.id AND s.is_active
                          AND s.weekday = w.weekday AND s.start_min = w.start_min AND s.end_min = w.end_min);
  EXCEPTION WHEN exclusion_violation THEN
    RAISE EXCEPTION 'schedule_conflict';
  END;
  RETURN NULL;
END;
$function$;

CREATE TRIGGER chambers_schedule_to_sessions
  AFTER INSERT OR UPDATE OF schedule ON public.chambers
  FOR EACH ROW WHEN (pg_trigger_depth() = 0)
  EXECUTE FUNCTION private.chambers_schedule_to_sessions();

-- Archiving a chamber keeps its sessions (inactive); restoring it brings them back.
CREATE OR REPLACE FUNCTION private.chambers_archive_sessions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $function$
BEGIN
  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    UPDATE public.chamber_sessions SET is_active = false WHERE chamber_id = NEW.id AND is_active;
  ELSIF NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL THEN
    BEGIN
      UPDATE public.chamber_sessions SET is_active = true WHERE chamber_id = NEW.id AND NOT is_active;
    EXCEPTION WHEN exclusion_violation THEN
      RAISE EXCEPTION 'schedule_conflict';
    END;
  END IF;
  RETURN NULL;
END;
$function$;

CREATE TRIGGER chambers_archive_sessions
  AFTER UPDATE OF deleted_at ON public.chambers
  FOR EACH ROW EXECUTE FUNCTION private.chambers_archive_sessions();

-- Backfill from the existing JSON (fails loudly on bad data instead of dropping sessions) ------

INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, is_active)
SELECT DISTINCT c.doctor_id, c.id,
       array_position(ARRAY['mon','tue','wed','thu','fri','sat','sun'], e ->> 'day'),
       private.hhmm_to_minutes(e ->> 'open'),
       private.hhmm_to_minutes(e ->> 'close'),
       c.deleted_at IS NULL
  FROM public.chambers c
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c.schedule) = 'array' THEN c.schedule ELSE '[]'::jsonb END) e
 WHERE array_position(ARRAY['mon','tue','wed','thu','fri','sat','sun'], e ->> 'day') IS NOT NULL
   AND private.hhmm_to_minutes(e ->> 'open') IS NOT NULL
   AND private.hhmm_to_minutes(e ->> 'close') IS NOT NULL
   AND private.hhmm_to_minutes(e ->> 'open') < private.hhmm_to_minutes(e ->> 'close');

-- RPCs ---------------------------------------------------------------------------------------

-- The doctor's intervals on a date after weekly sessions and exceptions are applied.
CREATE OR REPLACE FUNCTION private.effective_intervals(p_doc uuid, p_date date, p_ignore_session uuid, p_ignore_exception uuid)
RETURNS TABLE (chamber_id uuid, chamber_name text, start_min int, end_min int)
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $function$
  SELECT s.chamber_id, c.chamber_name, s.start_min::int, s.end_min::int
    FROM public.chamber_sessions s
    JOIN public.chambers c ON c.id = s.chamber_id AND c.deleted_at IS NULL
   WHERE s.doctor_id = p_doc AND s.is_active
     AND s.weekday = extract(isodow FROM p_date)::int
     AND s.id IS DISTINCT FROM p_ignore_session
     AND NOT EXISTS (SELECT 1 FROM public.chamber_session_exceptions x
                      WHERE x.session_id = s.id AND x.on_date = p_date AND x.kind IN ('cancel', 'change'))
  UNION ALL
  SELECT x.chamber_id, c.chamber_name, x.start_min::int, x.end_min::int
    FROM public.chamber_session_exceptions x
    JOIN public.chambers c ON c.id = x.chamber_id AND c.deleted_at IS NULL
   WHERE x.doctor_id = p_doc AND x.on_date = p_date AND x.kind IN ('add', 'change')
     AND x.id IS DISTINCT FROM p_ignore_exception
     AND (x.session_id IS NULL OR x.session_id IS DISTINCT FROM p_ignore_session);
$function$;

CREATE OR REPLACE FUNCTION private.doctor_save_session_impl(p_session_id uuid, p_chamber_id uuid, p_weekday int, p_start text, p_end text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_start int := private.hhmm_to_minutes(p_start);
  v_end int := private.hhmm_to_minutes(p_end);
  v_clash record;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_weekday IS NULL OR p_weekday NOT BETWEEN 1 AND 7 THEN
    RAISE EXCEPTION 'invalid_weekday';
  END IF;
  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    RAISE EXCEPTION 'invalid_time_range';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF NOT EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'chamber_not_found';
  END IF;
  IF p_session_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.chamber_sessions s WHERE s.id = p_session_id AND s.doctor_id = v_doc AND s.is_active) THEN
    RAISE EXCEPTION 'session_not_found';
  END IF;

  SELECT s.id, c.chamber_name, s.start_min, s.end_min INTO v_clash
    FROM public.chamber_sessions s JOIN public.chambers c ON c.id = s.chamber_id
   WHERE s.doctor_id = v_doc AND s.is_active AND s.weekday = p_weekday
     AND s.id IS DISTINCT FROM p_session_id
     AND int4range(s.start_min::int, s.end_min::int) && int4range(v_start, v_end)
   ORDER BY s.start_min LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'session_overlap' USING DETAIL = jsonb_build_object(
      'chamber_name', v_clash.chamber_name,
      'start', private.minutes_to_hhmm(v_clash.start_min::int),
      'end', private.minutes_to_hhmm(v_clash.end_min::int))::text;
  END IF;

  BEGIN
    IF p_session_id IS NULL THEN
      IF (SELECT count(*) FROM public.chamber_sessions s WHERE s.doctor_id = v_doc AND s.is_active) >= 300 THEN
        RAISE EXCEPTION 'too_many_sessions';
      END IF;
      INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min)
      VALUES (v_doc, p_chamber_id, p_weekday, v_start, v_end) RETURNING id INTO v_id;
    ELSE
      UPDATE public.chamber_sessions
         SET chamber_id = p_chamber_id, weekday = p_weekday, start_min = v_start, end_min = v_end
       WHERE id = p_session_id RETURNING id INTO v_id;
    END IF;
  EXCEPTION WHEN exclusion_violation THEN
    RAISE EXCEPTION 'session_overlap';
  END;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object(
    'op', CASE WHEN p_session_id IS NULL THEN 'session_create' ELSE 'session_update' END,
    'session_id', v_id, 'chamber_id', p_chamber_id, 'weekday', p_weekday, 'start', p_start, 'end', p_end));
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.doctor_delete_session_impl(p_session_id uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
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
  DELETE FROM public.chamber_sessions WHERE id = p_session_id AND doctor_id = v_doc AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'session_not_found';
  END IF;
  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'session_delete', 'session_id', p_session_id));
END;
$function$;

CREATE OR REPLACE FUNCTION private.doctor_set_schedule_exception_impl(
  p_kind text, p_date date, p_session_id uuid, p_chamber_id uuid, p_start text, p_end text, p_note text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_start int := private.hhmm_to_minutes(p_start);
  v_end int := private.hhmm_to_minutes(p_end);
  v_note text := nullif(pg_catalog.btrim(p_note), '');
  v_clash record;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('cancel', 'add', 'change') THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;
  IF p_date IS NULL OR p_date < v_today OR p_date > v_today + 366 THEN
    RAISE EXCEPTION 'invalid_date';
  END IF;
  IF v_note IS NOT NULL AND pg_catalog.char_length(v_note) > 200 THEN
    RAISE EXCEPTION 'invalid_note';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF p_kind IN ('cancel', 'change') THEN
    IF NOT EXISTS (SELECT 1 FROM public.chamber_sessions s
                    WHERE s.id = p_session_id AND s.doctor_id = v_doc AND s.is_active
                      AND s.weekday = extract(isodow FROM p_date)::int) THEN
      RAISE EXCEPTION 'session_not_on_date';
    END IF;
  ELSIF p_session_id IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;

  IF p_kind IN ('add', 'change') THEN
    IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
      RAISE EXCEPTION 'invalid_time_range';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL) THEN
      RAISE EXCEPTION 'chamber_not_found';
    END IF;
    SELECT i.chamber_name, i.start_min, i.end_min INTO v_clash
      FROM private.effective_intervals(v_doc, p_date, p_session_id, NULL) i
     WHERE int4range(i.start_min, i.end_min) && int4range(v_start, v_end)
     ORDER BY i.start_min LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'session_overlap' USING DETAIL = jsonb_build_object(
        'chamber_name', v_clash.chamber_name,
        'start', private.minutes_to_hhmm(v_clash.start_min),
        'end', private.minutes_to_hhmm(v_clash.end_min))::text;
    END IF;
  ELSIF p_chamber_id IS NOT NULL OR p_start IS NOT NULL OR p_end IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;

  IF p_session_id IS NOT NULL THEN
    DELETE FROM public.chamber_session_exceptions WHERE session_id = p_session_id AND on_date = p_date;
  END IF;
  IF (SELECT count(*) FROM public.chamber_session_exceptions x WHERE x.doctor_id = v_doc AND x.on_date >= v_today) >= 400 THEN
    RAISE EXCEPTION 'too_many_exceptions';
  END IF;

  INSERT INTO public.chamber_session_exceptions (doctor_id, on_date, kind, session_id, chamber_id, start_min, end_min, note)
  VALUES (v_doc, p_date, p_kind, p_session_id,
          CASE WHEN p_kind = 'cancel' THEN NULL ELSE p_chamber_id END,
          CASE WHEN p_kind = 'cancel' THEN NULL ELSE v_start END,
          CASE WHEN p_kind = 'cancel' THEN NULL ELSE v_end END,
          v_note)
  RETURNING id INTO v_id;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'exception_' || p_kind, 'exception_id', v_id, 'date', p_date));
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.doctor_delete_schedule_exception_impl(p_id uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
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
  DELETE FROM public.chamber_session_exceptions WHERE id = p_id AND doctor_id = v_doc;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'exception_not_found';
  END IF;
  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'exception_delete', 'exception_id', p_id));
END;
$function$;

-- Public wrappers: security invoker, authenticated only ----------------------------------------

CREATE OR REPLACE FUNCTION public.doctor_save_session(p_session_id uuid, p_chamber_id uuid, p_weekday int, p_start text, p_end text)
RETURNS uuid LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_save_session_impl(p_session_id, p_chamber_id, p_weekday, p_start, p_end); $function$;

CREATE OR REPLACE FUNCTION public.doctor_delete_session(p_session_id uuid)
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_delete_session_impl(p_session_id); $function$;

CREATE OR REPLACE FUNCTION public.doctor_set_schedule_exception(
  p_kind text, p_date date, p_session_id uuid, p_chamber_id uuid, p_start text, p_end text, p_note text)
RETURNS uuid LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_set_schedule_exception_impl(p_kind, p_date, p_session_id, p_chamber_id, p_start, p_end, p_note); $function$;

CREATE OR REPLACE FUNCTION public.doctor_delete_schedule_exception(p_id uuid)
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_delete_schedule_exception_impl(p_id); $function$;

REVOKE ALL ON FUNCTION
  private.doctor_save_session_impl(uuid, uuid, int, text, text),
  private.doctor_delete_session_impl(uuid),
  private.doctor_set_schedule_exception_impl(text, date, uuid, uuid, text, text, text),
  private.doctor_delete_schedule_exception_impl(uuid),
  private.effective_intervals(uuid, date, uuid, uuid),
  public.doctor_save_session(uuid, uuid, int, text, text),
  public.doctor_delete_session(uuid),
  public.doctor_set_schedule_exception(text, date, uuid, uuid, text, text, text),
  public.doctor_delete_schedule_exception(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  private.doctor_save_session_impl(uuid, uuid, int, text, text),
  private.doctor_delete_session_impl(uuid),
  private.doctor_set_schedule_exception_impl(text, date, uuid, uuid, text, text, text),
  private.doctor_delete_schedule_exception_impl(uuid),
  private.effective_intervals(uuid, date, uuid, uuid),
  public.doctor_save_session(uuid, uuid, int, text, text),
  public.doctor_delete_session(uuid),
  public.doctor_set_schedule_exception(text, date, uuid, uuid, text, text, text),
  public.doctor_delete_schedule_exception(uuid)
  TO authenticated;

-- Trigger functions and helpers are internal only.
REVOKE ALL ON FUNCTION
  private.weekday_key(int), private.minutes_to_hhmm(int), private.hhmm_to_minutes(text),
  private.sync_chamber_schedule(uuid), private.chamber_sessions_sync_trg(),
  private.parse_schedule_slots(jsonb), private.chambers_schedule_to_sessions(), private.chambers_archive_sessions()
  FROM PUBLIC, anon, authenticated, service_role;
