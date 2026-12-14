-- Public effective schedule: verified/public visibility and date overrides.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(11);

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000009c1', 'pgtap-public-schedule-cat', '{"en":"Schedule"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000009c2', 'state'::public.location_type, 'pgtap-public-schedule-state', '{"en":"State"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status, hidden_by_doctor) VALUES
  ('00000000-0000-4000-8000-0000000009d1', 'pgtap-public-schedule-one', '00000000-0000-4000-8000-0000000009c1', '{"en":"Visible"}'::jsonb, 'verified'::public.verification_status, false),
  ('00000000-0000-4000-8000-0000000009d2', 'pgtap-public-schedule-pending', '00000000-0000-4000-8000-0000000009c1', '{"en":"Pending"}'::jsonb, 'pending'::public.verification_status, false),
  ('00000000-0000-4000-8000-0000000009d3', 'pgtap-public-schedule-hidden', '00000000-0000-4000-8000-0000000009c1', '{"en":"Hidden"}'::jsonb, 'verified'::public.verification_status, true);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-0000000009e1', '00000000-0000-4000-8000-0000000009d1', 'Public A', '00000000-0000-4000-8000-0000000009c2', '1 Road', '9876543201'),
  ('00000000-0000-4000-8000-0000000009e2', '00000000-0000-4000-8000-0000000009d1', 'Public B', '00000000-0000-4000-8000-0000000009c2', '2 Road', '9876543202'),
  ('00000000-0000-4000-8000-0000000009e3', '00000000-0000-4000-8000-0000000009d2', 'Pending chamber', '00000000-0000-4000-8000-0000000009c2', '3 Road', '9876543203'),
  ('00000000-0000-4000-8000-0000000009e4', '00000000-0000-4000-8000-0000000009d3', 'Hidden chamber', '00000000-0000-4000-8000-0000000009c2', '4 Road', '9876543204');

-- Next Monday at least one week away, so all exception rows are inside the valid window.
CREATE TEMP TABLE _dates AS
  SELECT ((now() AT TIME ZONE 'Asia/Kolkata')::date
    + ((8 - extract(isodow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)::int) % 7) + 7) AS monday;
GRANT SELECT ON _dates TO anon;

INSERT INTO public.chamber_sessions (id, doctor_id, chamber_id, weekday, start_min, end_min) VALUES
  ('00000000-0000-4000-8000-0000000009f1', '00000000-0000-4000-8000-0000000009d1', '00000000-0000-4000-8000-0000000009e1', 1, 600, 720),
  ('00000000-0000-4000-8000-0000000009f2', '00000000-0000-4000-8000-0000000009d1', '00000000-0000-4000-8000-0000000009e1', 1, 840, 900),
  ('00000000-0000-4000-8000-0000000009f3', '00000000-0000-4000-8000-0000000009d1', '00000000-0000-4000-8000-0000000009e1', 1, 960, 1020),
  ('00000000-0000-4000-8000-0000000009f4', '00000000-0000-4000-8000-0000000009d1', '00000000-0000-4000-8000-0000000009e1', 2, 540, 600),
  ('00000000-0000-4000-8000-0000000009f5', '00000000-0000-4000-8000-0000000009d2', '00000000-0000-4000-8000-0000000009e3', 1, 540, 600),
  ('00000000-0000-4000-8000-0000000009f6', '00000000-0000-4000-8000-0000000009d3', '00000000-0000-4000-8000-0000000009e4', 1, 540, 600);

INSERT INTO public.chamber_session_exceptions (doctor_id, on_date, kind, session_id, chamber_id, start_min, end_min) VALUES
  ('00000000-0000-4000-8000-0000000009d1', (SELECT monday FROM _dates), 'cancel', '00000000-0000-4000-8000-0000000009f2', NULL, NULL, NULL),
  ('00000000-0000-4000-8000-0000000009d1', (SELECT monday FROM _dates), 'add', NULL, '00000000-0000-4000-8000-0000000009e1', 780, 840),
  ('00000000-0000-4000-8000-0000000009d1', (SELECT monday FROM _dates), 'change', '00000000-0000-4000-8000-0000000009f3', '00000000-0000-4000-8000-0000000009e2', 1020, 1080);

SELECT ok(has_function_privilege('anon', 'public.get_public_doctor_effective_schedule(uuid[],date,date)', 'EXECUTE'), 'anon can read public effective schedules');
SELECT ok(has_function_privilege('authenticated', 'public.get_public_doctor_effective_schedule(uuid[],date,date)', 'EXECUTE'), 'authenticated can read public effective schedules');

SET LOCAL ROLE anon;
SELECT is(
  (SELECT count(*)::int
     FROM public.get_public_doctor_effective_schedule(
       ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid, '00000000-0000-4000-8000-0000000009d2'::uuid, '00000000-0000-4000-8000-0000000009d3'::uuid],
       (SELECT monday FROM _dates), (SELECT monday FROM _dates))),
  5, 'only the verified, visible doctor''s effective visits are returned, including cancellation and move markers');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates)) WHERE is_available),
  3, 'the effective availability contains weekly, added and changed sessions');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates)) WHERE source = 'cancelled' AND NOT is_available),
  1, 'a cancellation is returned as a non-available marker');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates)) WHERE is_available AND start_min = 840),
  0, 'the cancelled weekly interval is not shown as available');

SELECT is(
  (SELECT chamber_id FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates)) WHERE source = 'changed'),
  '00000000-0000-4000-8000-0000000009e2'::uuid, 'a changed visit points to its new chamber');

SELECT is(
  (SELECT related_chamber_name FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates)) WHERE source = 'moved'),
  'Public B', 'the old chamber gets a moved-out marker naming the new chamber');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d2'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates))),
  0, 'unverified doctors are not exposed');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d3'::uuid],
    (SELECT monday FROM _dates), (SELECT monday FROM _dates))),
  0, 'hidden doctors are not exposed');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
    ARRAY['00000000-0000-4000-8000-0000000009d1'::uuid],
    (SELECT monday FROM _dates), (SELECT monday + 31 FROM _dates))),
  0, 'a range longer than 31 inclusive dates is rejected');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
