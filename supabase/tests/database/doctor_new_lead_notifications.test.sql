-- New lead -> owning doctor personal notification.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(15);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dln-doctor-bn@example.com'),
  ('00000000-0000-0000-0000-0000000007a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dln-doctor-hi@example.com'),
  ('00000000-0000-0000-0000-0000000007a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dln-doctor-en@example.com');

INSERT INTO public.users (id, name, preferred_language) VALUES
  ('00000000-0000-0000-0000-0000000007a1', 'Doctor BN', 'bn'),
  ('00000000-0000-0000-0000-0000000007a2', 'Doctor HI', 'hi'),
  ('00000000-0000-0000-0000-0000000007a3', 'Doctor EN', 'en')
ON CONFLICT (id) DO UPDATE
SET preferred_language = EXCLUDED.preferred_language;

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000007c1', 'pgtap-dln-category', '{"en":"DLN category"}'::jsonb);

INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status)
VALUES
  ('00000000-0000-4000-8000-0000000007d1', 'pgtap-dln-doctor-bn', '00000000-0000-4000-8000-0000000007c1', '{"en":"Doctor BN"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000007d2', 'pgtap-dln-doctor-hi', '00000000-0000-4000-8000-0000000007c1', '{"en":"Doctor HI"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000007d3', 'pgtap-dln-doctor-en', '00000000-0000-4000-8000-0000000007c1', '{"en":"Doctor EN"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000007d4', 'pgtap-dln-unowned', '00000000-0000-4000-8000-0000000007c1', '{"en":"Unowned listing"}'::jsonb, 'verified'::public.verification_status);

INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES
  ('00000000-0000-4000-8000-0000000007d1', '00000000-0000-0000-0000-0000000007a1', 'v1', 'invite'),
  ('00000000-0000-4000-8000-0000000007d2', '00000000-0000-0000-0000-0000000007a2', 'v1', 'invite'),
  ('00000000-0000-4000-8000-0000000007d3', '00000000-0000-0000-0000-0000000007a3', 'v1', 'invite');

-- Guest and signed-in patient requests both notify the doctor who owns the profile.
INSERT INTO public.leads (id, doctor_id, patient_name, patient_phone, status, user_id)
VALUES
  ('00000000-0000-4000-8000-0000000007e1', '00000000-0000-4000-8000-0000000007d1', 'Private Patient A', '9876543210', 'new'::public.lead_status, NULL),
  ('00000000-0000-4000-8000-0000000007e2', '00000000-0000-4000-8000-0000000007d1', 'Private Patient B', '9876543211', 'new'::public.lead_status, '00000000-0000-0000-0000-0000000007a3'),
  ('00000000-0000-4000-8000-0000000007e3', '00000000-0000-4000-8000-0000000007d2', 'Private Patient C', '9876543212', 'new'::public.lead_status, NULL),
  ('00000000-0000-4000-8000-0000000007e4', '00000000-0000-4000-8000-0000000007d3', 'Private Patient D', '9876543213', 'new'::public.lead_status, NULL),
  ('00000000-0000-4000-8000-0000000007e5', '00000000-0000-4000-8000-0000000007d1', 'Spam Fixture', '9876543214', 'spam'::public.lead_status, NULL),
  ('00000000-0000-4000-8000-0000000007e6', '00000000-0000-4000-8000-0000000007d4', 'Unowned Fixture', '9876543215', 'new'::public.lead_status, NULL);

SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000007a1' AND target_url = '/doctor/requests'), 2,
  'each new request creates a separate notification for its owning doctor');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000007a2' AND target_url = '/doctor/requests'), 1,
  'the second doctor receives only their own new request notification');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000007a3' AND target_url = '/doctor/requests'), 1,
  'the third doctor receives one notification');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id IS NULL AND target_url = '/doctor/requests'), 0,
  'a doctor listing without an owner has no notification recipient');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/doctor/requests' AND title = 'নতুন রোগীর অনুরোধ এসেছে'), 2,
  'Bengali title follows the doctor account preference');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/doctor/requests' AND title = 'नया मरीज़ अनुरोध आया है'), 1,
  'Hindi title follows the doctor account preference');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/doctor/requests' AND title = 'You have a new patient request'), 1,
  'English is the default title');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/doctor/requests' AND body LIKE '%Private Patient%'), 0,
  'notification body never includes patient names');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/doctor/requests' AND body LIKE '%987654%'), 0,
  'notification body never includes patient phone numbers');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/doctor/requests' AND target_user_id = '00000000-0000-0000-0000-0000000007a1'), 2,
  'the notification is a personal notification for the owner');
SELECT ok(NOT has_function_privilege('anon', 'private.notify_doctor_new_lead()', 'EXECUTE'),
  'anonymous callers cannot invoke the private trigger function');
SELECT ok(NOT has_function_privilege('authenticated', 'private.notify_doctor_new_lead()', 'EXECUTE'),
  'authenticated callers cannot invoke the private trigger function');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgname = 'leads_notify_doctor_new_request'
    AND tgrelid = 'public.leads'::regclass
    AND NOT tgisinternal
), 'the after-insert lead notification trigger is installed');

-- Personal notification RLS remains private to each doctor account.
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
SELECT is((SELECT count(*)::int FROM public.notifications WHERE type = 'personal' AND target_url = '/doctor/requests'), 2,
  'Doctor BN sees only their personal request notifications');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE type = 'personal' AND target_user_id = '00000000-0000-0000-0000-0000000007a2'), 0,
  'Doctor BN cannot see Doctor HI notifications');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
