-- Doctor self-service editing: whitelisted profile edits, review flag, badge vs visibility,
-- chamber create/edit/delete, ownership isolation.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(27);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-se-1@example.com'),
  ('00000000-0000-0000-0000-0000000004a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-se-2@example.com'),
  ('00000000-0000-0000-0000-0000000004a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-se-3@example.com');
INSERT INTO public.categories (id, slug, name_translations) VALUES
  ('00000000-0000-4000-8000-0000000004c1', 'pgtap-se-cat1', '{"en":"SE cat 1"}'::jsonb),
  ('00000000-0000-4000-8000-0000000004c3', 'pgtap-se-cat2', '{"en":"SE cat 2"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000004c2', 'state'::public.location_type, 'pgtap-se-state', '{"en":"SE state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, registration_no, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000004d1', 'pgtap-se-one', '00000000-0000-4000-8000-0000000004c1', '{"en":"One"}'::jsonb, 'WB-111', 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000004d2', 'pgtap-se-two', '00000000-0000-4000-8000-0000000004c1', '{"en":"Two"}'::jsonb, 'WB-222', 'verified'::public.verification_status);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone)
VALUES ('00000000-0000-4000-8000-0000000004e2', '00000000-0000-4000-8000-0000000004d2', 'Other chamber', '00000000-0000-4000-8000-0000000004c2', '9 Road', '9876543299');
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-0000000004d1', '00000000-0000-0000-0000-0000000004a1', 'v1', 'invite'),
  ('00000000-0000-4000-8000-0000000004d2', '00000000-0000-0000-0000-0000000004a3', 'v1', 'invite');

-- Privileges
SELECT ok(NOT has_function_privilege('anon', 'public.doctor_update_profile(jsonb)', 'EXECUTE'), 'anon cannot edit a profile');
SELECT ok(NOT has_function_privilege('anon', 'public.doctor_save_chamber(uuid, jsonb)', 'EXECUTE'), 'anon cannot save a chamber');
SELECT ok(NOT has_function_privilege('authenticated', 'private.doctor_text_list(jsonb, text, integer, integer)', 'EXECUTE'), 'helpers are not callable directly');

SET LOCAL ROLE authenticated;

-- Not signed in / no profile
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT throws_ok($$SELECT public.doctor_update_profile('{"experience_years": 5}')$$, '28000', 'not_authenticated', 'editing needs a signed-in user');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000004a2', true);
SELECT throws_ok($$SELECT public.doctor_update_profile('{"experience_years": 5}')$$, 'P0001', 'no_doctor_profile', 'a user without a profile cannot edit');
SELECT is(public.get_my_doctor_profile(), NULL::jsonb, 'a user without a profile reads nothing');

-- Owner edits
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000004a1', true);
SELECT is((public.doctor_update_profile('{"experience_years": 12, "languages": ["English", "Bengali", "English"]}')->>'needs_review')::boolean, false,
  'a plain edit needs no review');
SELECT is((public.get_my_doctor_profile()->'doctor'->>'experience_years')::int, 12, 'the change is stored');
SELECT is(public.get_my_doctor_profile()->'doctor'->'languages', '["English", "Bengali"]'::jsonb, 'list values are trimmed and de-duplicated');
SELECT is(public.doctor_update_profile('{"experience_years": 12}')->'changed', '[]'::jsonb, 'an unchanged value reports no change');
SELECT throws_ok($$SELECT public.doctor_update_profile('{"verification_status": "verified"}')$$, 'P0001', 'unknown_field', 'protected fields cannot be written');
SELECT throws_ok($$SELECT public.doctor_update_profile('{"experience_years": 200}')$$, 'P0001', 'invalid_experience_years', 'experience is range checked');
SELECT throws_ok($$SELECT public.doctor_update_profile('{"category_id": "00000000-0000-4000-8000-00000000ffff"}')$$, 'P0001', 'invalid_category_id', 'category must exist');

-- Identity change is flagged for review
SELECT is((public.doctor_update_profile('{"name_translations": {"en": "Dr One", "bn": "ডা. ওয়ান"}}')->>'needs_review')::boolean, true,
  'a name change is flagged for review');
SELECT is((SELECT count(*)::int FROM public.doctor_profile_revisions WHERE doctor_id = '00000000-0000-4000-8000-0000000004d1' AND needs_review), 1,
  'the owner can see the flagged revision');
SELECT is(public.get_my_doctor_profile()->'doctor'->'name_translations'->>'en', 'Dr One', 'the new name is live immediately');

-- Registration change keeps the profile public but removes the badge
SELECT is((public.doctor_update_profile('{"registration_no": "WB-999"}')->>'needs_review')::boolean, true, 'a registration change is flagged');
SELECT is((SELECT registration_unverified FROM public.get_my_doctor_home()), true, 'the badge is removed');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000004d1'), 1, 'the profile stays public');

-- Chambers
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000004a1', true);
SELECT throws_ok(
  $$SELECT public.doctor_save_chamber(NULL, '{"chamber_name": "C1", "location_id": "00000000-0000-4000-8000-0000000004c2", "address_line": "1 Road", "schedule": [{"day": "mon", "open": "18:00", "close": "17:00"}]}')$$,
  'P0001', 'invalid_schedule', 'a schedule slot must open before it closes');
SELECT isnt(public.doctor_save_chamber(NULL,
  '{"chamber_name": "C1", "location_id": "00000000-0000-4000-8000-0000000004c2", "address_line": "1 Road", "phone": "98765 43210", "consultation_fee": 400, "is_primary": true, "schedule": [{"day": "mon", "open": "17:00", "close": "20:00"}]}'),
  NULL::uuid, 'a chamber can be created');
SELECT is(jsonb_array_length(public.get_my_doctor_profile()->'chambers'), 1, 'the owner sees the chamber');
SELECT is(public.get_my_doctor_profile()->'chambers'->0->>'phone', '9876543210', 'the phone number is normalised');
SELECT throws_ok(
  $$SELECT public.doctor_save_chamber('00000000-0000-4000-8000-0000000004e2', '{"chamber_name": "Hijack"}')$$,
  'P0001', 'chamber_not_found', 'another doctor''s chamber cannot be edited');
SELECT throws_ok(
  $$SELECT public.doctor_delete_chamber('00000000-0000-4000-8000-0000000004e2')$$,
  'P0001', 'chamber_not_found', 'another doctor''s chamber cannot be deleted');
SELECT lives_ok(
  $$SELECT public.doctor_delete_chamber((public.get_my_doctor_profile()->'chambers'->0->>'id')::uuid)$$,
  'the owner can delete their chamber');
SELECT is(jsonb_array_length(public.get_my_doctor_profile()->'chambers'), 0, 'a deleted chamber is gone from the editor');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
