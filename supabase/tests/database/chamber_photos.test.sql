-- Chamber photos: public read limited to verified doctors' active chambers, one photo per kind,
-- strict storage path, writes closed to anon/authenticated.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(9);

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000000c1', 'pgtap-photo-cat', '{"en":"Photo cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000000c2', 'state'::public.location_type, 'pgtap-photo-state', '{"en":"Photo state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000000c3', 'pgtap-photo-verified', '00000000-0000-4000-8000-0000000000c1', '{"en":"Verified"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000000c4', 'pgtap-photo-pending', '00000000-0000-4000-8000-0000000000c1', '{"en":"Pending"}'::jsonb, 'pending'::public.verification_status);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c3', 'Verified chamber', '00000000-0000-4000-8000-0000000000c2', '1 Road', '9876543210'),
  ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000c4', 'Pending chamber', '00000000-0000-4000-8000-0000000000c2', '2 Road', '9876543211');

INSERT INTO public.chamber_photos (chamber_id, kind, storage_path) VALUES
  ('00000000-0000-4000-8000-0000000000d3', 'signboard',
   '00000000-0000-4000-8000-0000000000c3/00000000-0000-4000-8000-0000000000d3/00000000-0000-4000-8000-0000000000e1.webp'),
  ('00000000-0000-4000-8000-0000000000d4', 'signboard',
   '00000000-0000-4000-8000-0000000000c4/00000000-0000-4000-8000-0000000000d4/00000000-0000-4000-8000-0000000000e2.webp');

SELECT throws_ok(
  $$INSERT INTO public.chamber_photos (chamber_id, kind, storage_path) VALUES
    ('00000000-0000-4000-8000-0000000000d3', 'signboard',
     '00000000-0000-4000-8000-0000000000c3/00000000-0000-4000-8000-0000000000d3/00000000-0000-4000-8000-0000000000e3.webp')$$,
  '23505', NULL, 'a chamber holds one photo per kind');

SELECT throws_ok(
  $$INSERT INTO public.chamber_photos (chamber_id, kind, storage_path) VALUES
    ('00000000-0000-4000-8000-0000000000d3', 'lobby',
     '00000000-0000-4000-8000-0000000000c3/00000000-0000-4000-8000-0000000000d3/00000000-0000-4000-8000-0000000000e4.webp')$$,
  '23514', NULL, 'unknown photo kind is rejected');

SELECT throws_ok(
  $$INSERT INTO public.chamber_photos (chamber_id, kind, storage_path) VALUES
    ('00000000-0000-4000-8000-0000000000d3', 'inside', '../../etc/passwd.webp')$$,
  '23514', NULL, 'storage path must be doctor/chamber/photo.webp');

SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.chamber_photos), 1, 'anon sees only the verified doctor''s photo');
SELECT is((SELECT kind FROM public.chamber_photos), 'signboard', 'the visible photo is the verified chamber''s');
SELECT throws_ok(
  $$INSERT INTO public.chamber_photos (chamber_id, kind, storage_path) VALUES
    ('00000000-0000-4000-8000-0000000000d3', 'entrance',
     '00000000-0000-4000-8000-0000000000c3/00000000-0000-4000-8000-0000000000d3/00000000-0000-4000-8000-0000000000e5.webp')$$,
  '42501', NULL, 'anon cannot insert photos');
SELECT throws_ok($$DELETE FROM public.chamber_photos$$, '42501', NULL, 'anon cannot delete photos');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT throws_ok($$UPDATE public.chamber_photos SET kind = 'inside'$$, '42501', NULL, 'authenticated cannot update photos');
RESET ROLE;

DELETE FROM public.chambers WHERE id = '00000000-0000-4000-8000-0000000000d3';
SELECT is((SELECT count(*)::int FROM public.chamber_photos WHERE chamber_id = '00000000-0000-4000-8000-0000000000d3'), 0,
  'photos are removed with their chamber');

SELECT * FROM finish();
ROLLBACK;
