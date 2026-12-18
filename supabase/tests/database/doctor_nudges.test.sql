-- Doctor nudges (#297): who is nudged, how often, when, in which language, and who may call it.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(21);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-nudge-a@example.com'),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-nudge-b@example.com'),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-nudge-c@example.com');
UPDATE public.users SET preferred_language = 'bn' WHERE id = '00000000-0000-0000-0000-00000000e001';
UPDATE public.users SET preferred_language = 'en' WHERE id = '00000000-0000-0000-0000-00000000e002';
UPDATE public.users SET notification_prefs = notification_prefs || '{"doctor_nudges": false}'::jsonb
 WHERE id = '00000000-0000-0000-0000-00000000e003';

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-00000000e011', 'pgtap-nudge-cat', '{"en":"Nudge cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-00000000e021', 'pgtap-nudge-1', '00000000-0000-4000-8000-00000000e011', '{"en":"N1"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-00000000e022', 'pgtap-nudge-2', '00000000-0000-4000-8000-00000000e011', '{"en":"N2"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-00000000e023', 'pgtap-nudge-3', '00000000-0000-4000-8000-00000000e011', '{"en":"N3"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-00000000e024', 'pgtap-nudge-4', '00000000-0000-4000-8000-00000000e011', '{"en":"N4"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-00000000e021', '00000000-0000-0000-0000-00000000e001', 'v1', 'invite'),
  ('00000000-0000-4000-8000-00000000e022', '00000000-0000-0000-0000-00000000e002', 'v1', 'invite'),
  ('00000000-0000-4000-8000-00000000e023', '00000000-0000-0000-0000-00000000e003', 'v1', 'invite');

-- Reference moment: 2026-12-18 12:00 IST (06:30 UTC).
-- d1: e101 waited 3h (due), e102 waited 1h (too fresh), e103 contacted, e104 spam, e105 10 days old.
-- d2: e106 and e107 waited 5-6h (due). d3 opted out: e108. d4 has no owner: e109.
INSERT INTO public.leads (id, doctor_id, patient_name, patient_phone, status, created_at) VALUES
  ('00000000-0000-4000-8000-00000000e101', '00000000-0000-4000-8000-00000000e021', 'Pat One',   '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '3 hours'),
  ('00000000-0000-4000-8000-00000000e102', '00000000-0000-4000-8000-00000000e021', 'Pat Two',   '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '1 hour'),
  ('00000000-0000-4000-8000-00000000e103', '00000000-0000-4000-8000-00000000e021', 'Pat Three', '9876543210', 'contacted', '2026-12-18 06:30:00+00'::timestamptz - interval '3 hours'),
  ('00000000-0000-4000-8000-00000000e104', '00000000-0000-4000-8000-00000000e021', 'Pat Four',  '9876543210', 'spam',      '2026-12-18 06:30:00+00'::timestamptz - interval '3 hours'),
  ('00000000-0000-4000-8000-00000000e105', '00000000-0000-4000-8000-00000000e021', 'Pat Five',  '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '10 days'),
  ('00000000-0000-4000-8000-00000000e106', '00000000-0000-4000-8000-00000000e022', 'Pat Six',   '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '5 hours'),
  ('00000000-0000-4000-8000-00000000e107', '00000000-0000-4000-8000-00000000e022', 'Pat Seven', '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '6 hours'),
  ('00000000-0000-4000-8000-00000000e108', '00000000-0000-4000-8000-00000000e023', 'Pat Eight', '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '5 hours'),
  ('00000000-0000-4000-8000-00000000e109', '00000000-0000-4000-8000-00000000e024', 'Pat Nine',  '9876543210', 'new',       '2026-12-18 06:30:00+00'::timestamptz - interval '5 hours');

CREATE TEMP TABLE first_round AS
  SELECT * FROM private.enqueue_doctor_nudges_impl('nudge', '2026-12-18 06:30:00+00');

SELECT is((SELECT count(*)::int FROM first_round), 2, 'first nudge round notifies the two doctors with a request waiting 2+ hours');
SELECT is((SELECT title FROM first_round WHERE target_user_id = '00000000-0000-0000-0000-00000000e001'),
  'একটি রোগীর অনুরোধ আপনার সাড়ার অপেক্ষায়', 'a Bengali doctor with one waiting request gets the Bengali singular text');
SELECT is((SELECT title FROM first_round WHERE target_user_id = '00000000-0000-0000-0000-00000000e002'),
  '2 patient requests are waiting for your reply', 'two waiting requests become one English notification with the count');
SELECT ok((SELECT NOT bool_or(body LIKE '%9876543210%' OR title LIKE '%Pat %' OR body LIKE '%Pat %') FROM first_round),
  'notification text never contains patient names or phone numbers');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('nudge', '2026-12-18 06:30:00+00')), 0,
  'running the same round again notifies nobody');
SELECT is((SELECT count(*)::int FROM public.doctor_nudge_log WHERE kind = 'nudge'), 3,
  'each nudged request is logged once (e101, e106, e107)');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('nudge', '2026-12-18 11:30:00+00')), 0,
  'a doctor gets at most one nudge per IST day even when another request becomes due');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('nudge', '2026-12-18 16:30:00+00')), 0,
  'no nudges at night (22:00 IST)');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('nudge', '2026-12-19 06:30:00+00')), 1,
  'next day the still-unanswered request e102 is nudged once; the 10-day-old one never is');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('nudge', '2026-12-20 06:30:00+00')), 0,
  'nothing is nudged twice');

CREATE TEMP TABLE digest_round AS
  SELECT * FROM private.enqueue_doctor_nudges_impl('digest', '2026-12-19 02:30:00+00');
SELECT is((SELECT count(*)::int FROM digest_round), 2, 'morning digest goes to both doctors who have new requests');
SELECT is((SELECT title FROM digest_round WHERE target_user_id = '00000000-0000-0000-0000-00000000e001'),
  'আজ সাড়া দেওয়ার মতো 3টি রোগীর অনুরোধ আছে', 'the digest counts every request still waiting, including old ones');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('digest', '2026-12-19 03:00:00+00')), 0,
  'only one digest per doctor per day');
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('digest', '2026-12-20 08:30:00+00')), 0,
  'no digest in the afternoon (14:00 IST)');

UPDATE public.leads SET status = 'contacted' WHERE id = '00000000-0000-4000-8000-00000000e106';
UPDATE public.leads SET status = 'spam' WHERE id = '00000000-0000-4000-8000-00000000e107';
SELECT is((SELECT count(*)::int FROM private.enqueue_doctor_nudges_impl('digest', '2026-12-20 02:30:00+00')), 1,
  'once requests are answered or marked spam the doctor stops getting a digest');

SELECT is((SELECT count(*)::int FROM public.notifications
            WHERE target_user_id = '00000000-0000-0000-0000-00000000e003'
              AND title NOT LIKE 'You have a new%' AND title NOT LIKE 'নতুন%' AND title NOT LIKE 'नया%'), 0,
  'a doctor who turned reminders off gets no nudge or digest');
SELECT throws_ok($$SELECT * FROM private.enqueue_doctor_nudges_impl('bogus', now())$$, '22023', 'invalid_mode', 'unknown modes are refused');

SELECT ok(NOT has_function_privilege('anon', 'public.enqueue_doctor_nudges(text)', 'EXECUTE'), 'anon cannot run nudges');
SELECT ok(NOT has_function_privilege('authenticated', 'public.enqueue_doctor_nudges(text)', 'EXECUTE'), 'signed-in users cannot run nudges');
SELECT ok(has_function_privilege('service_role', 'public.enqueue_doctor_nudges(text)', 'EXECUTE'), 'the service role can run nudges');
SELECT ok(NOT has_function_privilege('service_role', 'private.enqueue_doctor_nudges_impl(text, timestamptz)', 'EXECUTE')
          AND NOT has_table_privilege('authenticated', 'public.doctor_nudge_log', 'SELECT'),
  'the private function and the nudge log are not reachable from the API');

SELECT * FROM finish();
ROLLBACK;
