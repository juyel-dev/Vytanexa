-- Personal notification triggers: answer approved, lead status change.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(11);

-- Fixtures -------------------------------------------------------------
INSERT INTO auth.users (id, instance_id, aud, role, email)
VALUES ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-asker@example.com');
INSERT INTO public.users (id, name, preferred_language)
VALUES ('00000000-0000-0000-0000-0000000000a1', 'Asker', 'bn')
ON CONFLICT (id) DO UPDATE SET preferred_language = 'bn';

INSERT INTO public.questions (id, title, user_id, status)
VALUES ('00000000-0000-0000-0000-0000000000b1', 'pgtap question', '00000000-0000-0000-0000-0000000000a1', 'approved'),
       ('00000000-0000-0000-0000-0000000000b2', 'guest question', NULL, 'approved');

-- 1. Pending answer does not notify; approving it does ------------------------
INSERT INTO public.answers (id, question_id, body, status)
VALUES ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 'answer', 'pending');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000000a1'), 0,
  'a pending answer creates no notification');

UPDATE public.answers SET status = 'approved' WHERE id = '00000000-0000-0000-0000-0000000000c1';
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000000a1' AND type = 'personal'), 1,
  'approving the answer notifies the asker');
SELECT is((SELECT target_url FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000000a1' LIMIT 1),
  '/community/qa/00000000-0000-0000-0000-0000000000b1', 'it deep-links to the Q&A thread');
SELECT is((SELECT title FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000000a1' LIMIT 1),
  'আপনার প্রশ্নের উত্তর এসেছে', 'text follows the user language');

-- 2. Re-saving an approved answer does not repeat -------------------------------
UPDATE public.answers SET body = 'answer edited', status = 'approved' WHERE id = '00000000-0000-0000-0000-0000000000c1';
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_user_id = '00000000-0000-0000-0000-0000000000a1'), 1,
  'editing an already approved answer does not notify again');

-- 3. Guest questions notify nobody ----------------------------------------------
INSERT INTO public.answers (question_id, body, status)
VALUES ('00000000-0000-0000-0000-0000000000b2', 'answer for guest', 'approved');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE type = 'personal' AND target_user_id IS DISTINCT FROM '00000000-0000-0000-0000-0000000000a1'), 0,
  'a question without a user creates no notification');

-- 4. Lead status changes ----------------------------------------------------------
WITH c AS (INSERT INTO public.categories (slug) VALUES ('pgtap-notif-cat') RETURNING id),
     d AS (INSERT INTO public.doctors (slug, category_id) SELECT 'pgtap-notif-doc', id FROM c RETURNING id)
INSERT INTO public.leads (id, doctor_id, patient_name, patient_phone, user_id)
SELECT '00000000-0000-0000-0000-0000000000d1', d.id, 'Patient', '9000000000', '00000000-0000-0000-0000-0000000000a1' FROM d;

UPDATE public.leads SET status = 'spam' WHERE id = '00000000-0000-0000-0000-0000000000d1';
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/account/history'), 0,
  'marking a lead as spam is not announced');

UPDATE public.leads SET status = 'contacted' WHERE id = '00000000-0000-0000-0000-0000000000d1';
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/account/history' AND target_user_id = '00000000-0000-0000-0000-0000000000a1'), 1,
  'contacted notifies the requester');

UPDATE public.leads SET status = 'new' WHERE id = '00000000-0000-0000-0000-0000000000d1';
UPDATE public.leads SET status = 'contacted' WHERE id = '00000000-0000-0000-0000-0000000000d1';
SELECT is((SELECT count(*)::int FROM public.notifications WHERE target_url = '/account/history'), 1,
  'a repeated identical update within an hour is suppressed');

-- 5. Helpers are not callable by app roles ------------------------------------------
SELECT ok(NOT has_function_privilege('authenticated', 'public.notify_personal(uuid,text,text,text)', 'EXECUTE'),
  'authenticated cannot call notify_personal');
SELECT ok(NOT has_function_privilege('anon', 'public.notify_personal(uuid,text,text,text)', 'EXECUTE'),
  'anon cannot call notify_personal');

SELECT * FROM finish();
ROLLBACK;
