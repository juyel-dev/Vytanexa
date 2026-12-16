-- Planner support (#292 follow-up): atomic multi-date extra sessions and the
-- IST "no time travel" guard on date-specific changes.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(9);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-planner@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000d11', 'pgtap-planner-cat', '{"en":"Planner cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000d12', 'state'::public.location_type, 'pgtap-planner-state', '{"en":"Planner state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000d21', 'pgtap-planner-one', '00000000-0000-4000-8000-000000000d11', '{"en":"Planner"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-000000000d21', '00000000-0000-0000-0000-000000000d01', 'v1', 'invite');
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-000000000d31', '00000000-0000-4000-8000-000000000d21', 'Planner A', '00000000-0000-4000-8000-000000000d12', '1 Road', '9876543210');

-- A weekly session that already finished today (only possible after 00:01 IST).
INSERT INTO public.chamber_sessions (id, doctor_id, chamber_id, weekday, start_min, end_min)
SELECT '00000000-0000-4000-8000-000000000d41', '00000000-0000-4000-8000-000000000d21', '00000000-0000-4000-8000-000000000d31',
       extract(isodow FROM (now() AT TIME ZONE 'Asia/Kolkata'))::int, 0,
       (extract(hour FROM (now() AT TIME ZONE 'Asia/Kolkata')) * 60 + extract(minute FROM (now() AT TIME ZONE 'Asia/Kolkata')))::int - 1
 WHERE (extract(hour FROM (now() AT TIME ZONE 'Asia/Kolkata')) * 60 + extract(minute FROM (now() AT TIME ZONE 'Asia/Kolkata')))::int >= 2;

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_add_extra_sessions(date[], uuid, text, text, text)', 'EXECUTE'), 'anon cannot add extra sessions');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000d01', true);

SELECT is(
  cardinality(public.doctor_add_extra_sessions(
    ARRAY[(now() AT TIME ZONE 'Asia/Kolkata')::date + 10, (now() AT TIME ZONE 'Asia/Kolkata')::date + 11, (now() AT TIME ZONE 'Asia/Kolkata')::date + 12],
    '00000000-0000-4000-8000-000000000d31', '10:00', '13:00', 'planner test')),
  3, 'one call adds the session on every selected date');

SELECT is(
  cardinality(public.doctor_add_extra_sessions(
    ARRAY[(now() AT TIME ZONE 'Asia/Kolkata')::date + 20, (now() AT TIME ZONE 'Asia/Kolkata')::date + 20],
    '00000000-0000-4000-8000-000000000d31', '10:00', '13:00', NULL)),
  1, 'a repeated date is added once');

-- Atomic: the second date clashes (+11 already has 10:00-13:00), so the first date must not be inserted either.
SELECT throws_ok(
  $q$SELECT public.doctor_add_extra_sessions(ARRAY[(now() AT TIME ZONE 'Asia/Kolkata')::date + 30, (now() AT TIME ZONE 'Asia/Kolkata')::date + 11], '00000000-0000-4000-8000-000000000d31', '11:00', '12:00', NULL)$q$,
  'P0001', 'session_overlap', 'an overlapping date rejects the whole batch');
SELECT is(
  (SELECT count(*)::int FROM public.chamber_session_exceptions WHERE on_date = (now() AT TIME ZONE 'Asia/Kolkata')::date + 30),
  0, 'nothing was inserted for the other dates of a rejected batch');

SELECT throws_ok(
  $q$SELECT public.doctor_add_extra_sessions(ARRAY[(now() AT TIME ZONE 'Asia/Kolkata')::date - 1], '00000000-0000-4000-8000-000000000d31', '10:00', '13:00', NULL)$q$,
  'P0001', 'invalid_date', 'a past date is rejected');

-- No time travel: today's window that already ended cannot be added (needs at least 00:02 IST to build one).
SELECT CASE
  WHEN (extract(hour FROM (now() AT TIME ZONE 'Asia/Kolkata')) * 60 + extract(minute FROM (now() AT TIME ZONE 'Asia/Kolkata')))::int >= 2 THEN
    throws_ok(
      format($q$SELECT public.doctor_add_extra_sessions(ARRAY[(now() AT TIME ZONE 'Asia/Kolkata')::date], '00000000-0000-4000-8000-000000000d31', '00:00', %L, NULL)$q$,
             to_char(make_time(((extract(hour FROM (now() AT TIME ZONE 'Asia/Kolkata')) * 60 + extract(minute FROM (now() AT TIME ZONE 'Asia/Kolkata')))::int - 1) / 60,
                               ((extract(hour FROM (now() AT TIME ZONE 'Asia/Kolkata')) * 60 + extract(minute FROM (now() AT TIME ZONE 'Asia/Kolkata')))::int - 1) % 60, 0), 'HH24:MI')),
      'P0001', 'time_in_past', 'a window that already ended today is rejected')
  ELSE skip('too close to IST midnight to build a past window', 1)
END;

-- A session that finished earlier today cannot be cancelled.
SELECT CASE
  WHEN (extract(hour FROM (now() AT TIME ZONE 'Asia/Kolkata')) * 60 + extract(minute FROM (now() AT TIME ZONE 'Asia/Kolkata')))::int >= 2 THEN
    throws_ok(
      $q$SELECT public.doctor_set_schedule_exception('cancel', (now() AT TIME ZONE 'Asia/Kolkata')::date, '00000000-0000-4000-8000-000000000d41', NULL, NULL, NULL, NULL)$q$,
      'P0001', 'session_over', 'a session that has finished today cannot be cancelled')
  ELSE skip('too close to IST midnight to build a finished session', 1)
END;

SELECT throws_ok(
  $q$SELECT public.doctor_add_extra_sessions((SELECT array_agg((now() AT TIME ZONE 'Asia/Kolkata')::date + g) FROM generate_series(1, 32) g), '00000000-0000-4000-8000-000000000d31', '10:00', '13:00', NULL)$q$,
  'P0001', 'invalid_dates', 'more than 31 dates are rejected');

SELECT * FROM finish();
ROLLBACK;
