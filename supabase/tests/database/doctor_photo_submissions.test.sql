-- Doctor photo submissions: owner registers an upload, admin approves or rejects,
-- one pending photo per doctor, ownership isolation.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(15);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000006a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ph-a@example.com'),
  ('00000000-0000-0000-0000-0000000006a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ph-b@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000006c1', 'pgtap-sp-cat', '{"en":"SP cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000006d1', 'pgtap-sp-one', '00000000-0000-4000-8000-0000000006c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES ('00000000-0000-4000-8000-0000000006d1', '00000000-0000-0000-0000-0000000006a1', 'v1', 'invite');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_submit_photo(text)', 'EXECUTE'), 'anon cannot submit a photo');
SELECT ok(NOT has_function_privilege('authenticated', 'public.admin_decide_doctor_photo(uuid, text, uuid, text, text)', 'EXECUTE'),
  'signed-in users cannot decide photos');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT throws_ok($$SELECT public.doctor_submit_photo('00000000-0000-4000-8000-0000000006d1/00000000-0000-4000-8000-0000000006f1.webp')$$,
  '28000', 'not_authenticated', 'submitting needs a signed-in user');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000006a2', true);
SELECT throws_ok($$SELECT public.doctor_submit_photo('00000000-0000-4000-8000-0000000006d1/00000000-0000-4000-8000-0000000006f1.webp')$$,
  'P0001', 'no_doctor_profile', 'a user without a profile cannot submit');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000006a1', true);
SELECT throws_ok($$SELECT public.doctor_submit_photo('00000000-0000-4000-8000-0000000006d9/00000000-0000-4000-8000-0000000006f1.webp')$$,
  'P0001', 'invalid_path', 'the path must be inside the owner''s own folder');
SELECT throws_ok($$SELECT public.doctor_submit_photo('00000000-0000-4000-8000-0000000006d1/../x.webp')$$,
  'P0001', 'invalid_path', 'the path format is enforced');
SELECT isnt(public.doctor_submit_photo('00000000-0000-4000-8000-0000000006d1/00000000-0000-4000-8000-0000000006f1.webp'),
  NULL::uuid, 'a valid photo can be submitted');
SELECT isnt(public.doctor_submit_photo('00000000-0000-4000-8000-0000000006d1/00000000-0000-4000-8000-0000000006f2.webp'),
  NULL::uuid, 'a second photo can be submitted');
SELECT is((SELECT count(*)::int FROM public.doctor_photo_submissions WHERE status = 'pending'), 1, 'only the newest photo stays pending');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000006a2', true);
SELECT is((SELECT count(*)::int FROM public.doctor_photo_submissions), 0, 'another user sees no submissions');

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT public.admin_decide_doctor_photo((SELECT id FROM public.doctor_photo_submissions WHERE status = 'pending'), 'approve', NULL, 'https://evil.example/x.webp')$$,
  'P0001', 'invalid_photo_url', 'the approved URL must be in the public photo bucket for this doctor');
SELECT is(public.admin_decide_doctor_photo(
  (SELECT id FROM public.doctor_photo_submissions WHERE status = 'pending'), 'approve', NULL,
  'https://x.supabase.co/storage/v1/object/public/doctor-photos/00000000-0000-4000-8000-0000000006d1/' || (SELECT id FROM public.doctor_photo_submissions WHERE status = 'pending') || '.webp'),
  'approved', 'an admin can approve a photo');
RESET ROLE;
SELECT ok((SELECT photo_url FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000006d1') LIKE '%/doctor-photos/%', 'the doctor now shows the approved photo');
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT public.admin_decide_doctor_photo((SELECT id FROM public.doctor_photo_submissions WHERE status = 'approved'), 'reject', NULL)$$,
  'P0001', 'photo_not_pending', 'a decided photo cannot be decided again');
SELECT throws_ok($$SELECT public.admin_decide_doctor_photo('00000000-0000-4000-8000-0000000006ff', 'reject', NULL)$$,
  'P0001', 'photo_not_found', 'an unknown photo is reported');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
