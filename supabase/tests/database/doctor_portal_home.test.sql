-- get_my_doctor_home: the owner sees their own profile summary even when it is hidden and
-- unverified; anyone else, and guests, get nothing.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ph-1@example.com'),
  ('00000000-0000-0000-0000-0000000003a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ph-2@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000003c1', 'pgtap-ph-cat', '{"en":"PH cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000003c2', 'state'::public.location_type, 'pgtap-ph-state', '{"en":"PH state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status, hidden_by_doctor)
VALUES ('00000000-0000-4000-8000-0000000003d1', 'pgtap-ph-one', '00000000-0000-4000-8000-0000000003c1', '{"en":"One"}'::jsonb, 'pending'::public.verification_status, true);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone, is_active) VALUES
  ('00000000-0000-4000-8000-0000000003e1', '00000000-0000-4000-8000-0000000003d1', 'Active', '00000000-0000-4000-8000-0000000003c2', '1 Road', '9876543210', true),
  ('00000000-0000-4000-8000-0000000003e2', '00000000-0000-4000-8000-0000000003d1', 'Inactive', '00000000-0000-4000-8000-0000000003c2', '2 Road', '9876543211', false);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES ('00000000-0000-4000-8000-0000000003d1', '00000000-0000-0000-0000-0000000003a1', 'v1', 'invite');

SELECT ok(NOT has_function_privilege('anon', 'public.get_my_doctor_home()', 'EXECUTE'),
  'anon cannot call get_my_doctor_home');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000003a1', true);
SELECT is((SELECT count(*)::int FROM public.get_my_doctor_home()), 1,
  'the owner gets one row even though the profile is hidden and unverified');
SELECT is((SELECT slug FROM public.get_my_doctor_home()), 'pgtap-ph-one', 'the row is their own profile');
SELECT is((SELECT chamber_count FROM public.get_my_doctor_home()), 1, 'only active chambers are counted');
SELECT is((SELECT hidden_by_doctor FROM public.get_my_doctor_home()), true, 'the hidden flag is reported');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000003a2', true);
SELECT is((SELECT count(*)::int FROM public.get_my_doctor_home()), 0, 'another user gets nothing');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
