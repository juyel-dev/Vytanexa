-- Chamber photo submissions: owner registers, admin decides, ownership isolation.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(9);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-cp-a@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000007c1', 'pgtap-cp-cat', '{"en":"CP cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000007d1', 'pgtap-cp-one', '00000000-0000-4000-8000-0000000007c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES ('00000000-0000-4000-8000-0000000007d1', '00000000-0000-0000-0000-0000000007a1', 'v1', 'invite');
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000007c2', 'state'::public.location_type, 'pgtap-cp-state', '{"en":"State"}'::jsonb);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone)
VALUES ('00000000-0000-4000-8000-0000000007e1', '00000000-0000-4000-8000-0000000007d1', 'A', '00000000-0000-4000-8000-0000000007c2', '1 Road', '9876543201');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_submit_chamber_photo(uuid, text, text)', 'EXECUTE'), 'anon cannot submit');
SELECT ok(NOT has_function_privilege('authenticated', 'public.admin_decide_chamber_photo(uuid, text, uuid, text)', 'EXECUTE'), 'users cannot decide');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
SELECT throws_ok($$SELECT public.doctor_submit_chamber_photo('00000000-0000-4000-8000-0000000007e9', 'inside', '00000000-0000-4000-8000-0000000007d1/00000000-0000-4000-8000-0000000007f1.webp')$$,
  'P0001', 'chamber_not_found', 'only own chambers');
SELECT throws_ok($$SELECT public.doctor_submit_chamber_photo('00000000-0000-4000-8000-0000000007e1', 'inside', '00000000-0000-4000-8000-0000000007d9/00000000-0000-4000-8000-0000000007f1.webp')$$,
  'P0001', 'invalid_path', 'only own folder');
SELECT isnt(public.doctor_submit_chamber_photo('00000000-0000-4000-8000-0000000007e1', 'inside', '00000000-0000-4000-8000-0000000007d1/00000000-0000-4000-8000-0000000007f1.webp'), NULL::uuid, 'submits');
SELECT isnt(public.doctor_submit_chamber_photo('00000000-0000-4000-8000-0000000007e1', 'inside', '00000000-0000-4000-8000-0000000007d1/00000000-0000-4000-8000-0000000007f2.webp'), NULL::uuid, 'resubmits');
SELECT is((SELECT count(*)::int FROM public.chamber_photo_submissions WHERE status = 'pending'), 1, 'one pending per slot');

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT is(public.admin_decide_chamber_photo((SELECT id FROM public.chamber_photo_submissions WHERE status = 'pending'), 'approve', NULL), NULL::text, 'approves; nothing replaced');
SELECT is((SELECT count(*)::int FROM public.chamber_photos WHERE chamber_id = '00000000-0000-4000-8000-0000000007e1' AND kind = 'inside'), 1, 'photo is published');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
