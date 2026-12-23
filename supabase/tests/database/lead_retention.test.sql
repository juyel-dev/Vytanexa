-- Contact requests older than one year are deleted by the daily prune; newer ones stay.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(4);

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000f11', 'pgtap-lr-cat', '{"en":"LR cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000f21', 'pgtap-lr-one', '00000000-0000-4000-8000-000000000f11', '{"en":"Lead Retention"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.leads (id, doctor_id, patient_name, patient_phone, source, status, created_at) VALUES
  ('00000000-0000-4000-8000-000000000f31', '00000000-0000-4000-8000-000000000f21', 'Old One', '9876543210', 'profile_page', 'new', now() - interval '400 days'),
  ('00000000-0000-4000-8000-000000000f32', '00000000-0000-4000-8000-000000000f21', 'Recent One', '9876543211', 'profile_page', 'new', now() - interval '300 days');
INSERT INTO public.lead_outcomes (lead_id, doctor_id, outcome)
VALUES ('00000000-0000-4000-8000-000000000f31', '00000000-0000-4000-8000-000000000f21', 'came');

SELECT ok((public.admin_prune_high_volume_tables() ->> 'leads')::int >= 1, 'prune reports deleted requests');
SELECT is((SELECT count(*)::int FROM public.leads WHERE id = '00000000-0000-4000-8000-000000000f31'), 0, 'older than a year is gone');
SELECT is((SELECT count(*)::int FROM public.leads WHERE id = '00000000-0000-4000-8000-000000000f32'), 1, 'newer than a year stays');
SELECT is((SELECT count(*)::int FROM public.lead_outcomes WHERE lead_id = '00000000-0000-4000-8000-000000000f31'), 0, 'its outcome goes with it');

SELECT * FROM finish();
ROLLBACK;
