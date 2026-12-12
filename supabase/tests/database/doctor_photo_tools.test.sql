-- Doctor photo tools: delete the live photo, set a decorative frame, ownership isolation.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(14);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-pt-a@example.com'),
  ('00000000-0000-0000-0000-0000000007a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-pt-b@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000007c1', 'pgtap-pt-cat', '{"en":"PT cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status, photo_url) VALUES
  ('00000000-0000-4000-8000-0000000007d1', 'pgtap-pt-one', '00000000-0000-4000-8000-0000000007c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status,
   'https://example.supabase.co/storage/v1/object/public/doctor-photos/00000000-0000-4000-8000-0000000007d1/00000000-0000-4000-8000-0000000007f1.webp'),
  ('00000000-0000-4000-8000-0000000007d2', 'pgtap-pt-two', '00000000-0000-4000-8000-0000000007c1', '{"en":"Two"}'::jsonb, 'verified'::public.verification_status,
   'https://example.supabase.co/storage/v1/object/public/doctor-photos/00000000-0000-4000-8000-0000000007d2/00000000-0000-4000-8000-0000000007f2.webp');
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-0000000007d1', '00000000-0000-0000-0000-0000000007a1', 'v1', 'invite'),
  ('00000000-0000-4000-8000-0000000007d2', '00000000-0000-0000-0000-0000000007a2', 'v1', 'invite');
INSERT INTO public.doctor_photo_submissions (id, doctor_id, user_id, storage_path, status) VALUES
  ('00000000-0000-4000-8000-0000000007e1', '00000000-0000-4000-8000-0000000007d1', '00000000-0000-0000-0000-0000000007a1',
   '00000000-0000-4000-8000-0000000007d1/00000000-0000-4000-8000-0000000007e1.webp', 'pending');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_delete_photo()', 'EXECUTE'), 'anon cannot delete a photo');
SELECT ok(NOT has_function_privilege('anon', 'public.doctor_set_photo_frame(text)', 'EXECUTE'), 'anon cannot set a frame');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT throws_ok($$SELECT public.doctor_delete_photo()$$, '28000', 'not_authenticated', 'deleting needs a signed-in user');
SELECT throws_ok($$SELECT public.doctor_set_photo_frame('sky')$$, '28000', 'not_authenticated', 'framing needs a signed-in user');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
SELECT throws_ok($$SELECT public.doctor_set_photo_frame('gold-star')$$, 'P0001', 'invalid_frame', 'unknown frames are refused');
SELECT is(public.doctor_set_photo_frame('aurora'), 'aurora', 'owner can set a frame');

RESET ROLE;
SELECT is((SELECT photo_frame FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000007d1'), 'aurora', 'frame is stored');
SELECT is((SELECT photo_frame FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000007d2'), 'none', 'another doctor keeps the default frame');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
SELECT is(public.doctor_delete_photo(),
  'https://example.supabase.co/storage/v1/object/public/doctor-photos/00000000-0000-4000-8000-0000000007d1/00000000-0000-4000-8000-0000000007f1.webp',
  'deleting returns the old public URL');

RESET ROLE;
SELECT is((SELECT photo_url FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000007d1'), NULL, 'the live photo is cleared');
SELECT is((SELECT status FROM public.doctor_photo_submissions WHERE id = '00000000-0000-4000-8000-0000000007e1'), 'replaced', 'the pending photo is withdrawn');
SELECT isnt((SELECT photo_url FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000007d2'), NULL, 'another doctor keeps their photo');
SELECT is((SELECT count(*)::int FROM public.doctor_profile_revisions WHERE doctor_id = '00000000-0000-4000-8000-0000000007d1' AND kind = 'photo' AND changes->>'op' = 'deleted'), 1, 'the deletion is recorded');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
SELECT is(public.doctor_delete_photo(), NULL, 'deleting with no photo is harmless');

SELECT * FROM finish();
ROLLBACK;
