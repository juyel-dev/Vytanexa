-- #211: anon cannot write analytics_events / page_submissions directly; the signed RPCs validate.
-- Run via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(19);

INSERT INTO private.rate_limit_secret (id, secret)
VALUES (true, 'pgtap-secret-pgtap-secret-pgtap-secret-0123')
ON CONFLICT (id) DO UPDATE SET secret = EXCLUDED.secret;

INSERT INTO public.custom_pages (id, slug, title, is_published, blocks) VALUES
  ('00000000-0000-4000-8000-0000000009e1', 'pgtap-form-page', 'Form page', true,
   '[{"type":"rich_text"},{"type":"report_form"}]'::jsonb),
  ('00000000-0000-4000-8000-0000000009e2', 'pgtap-form-draft', 'Draft page', false,
   '[{"type":"report_form"}]'::jsonb);

-- Proofs computed as owner and handed to the anon session through settings.
SELECT set_config('t.ts', extract(epoch FROM now())::bigint::text, true);
SELECT set_config('t.sig_a', encode(extensions.hmac('analytics|' || current_setting('t.ts'), 'pgtap-secret-pgtap-secret-pgtap-secret-0123', 'sha256'), 'hex'), true);
SELECT set_config('t.sig_f', encode(extensions.hmac('page_form|' || current_setting('t.ts'), 'pgtap-secret-pgtap-secret-pgtap-secret-0123', 'sha256'), 'hex'), true);
SELECT set_config('t.old_ts', (extract(epoch FROM now())::bigint - 3600)::text, true);
SELECT set_config('t.old_sig', encode(extensions.hmac('analytics|' || current_setting('t.old_ts'), 'pgtap-secret-pgtap-secret-pgtap-secret-0123', 'sha256'), 'hex'), true);

SELECT ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'analytics_events' AND cmd = 'INSERT'),
  'no INSERT policy on analytics_events');
SELECT ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'page_submissions' AND cmd = 'INSERT'),
  'no INSERT policy on page_submissions');

SET LOCAL ROLE anon;

SELECT throws_ok($$INSERT INTO public.analytics_events (event_type, user_id) VALUES ('doctor_view', gen_random_uuid())$$,
  '42501', NULL, 'anon cannot insert analytics directly');
SELECT throws_ok($$INSERT INTO public.page_submissions (page_id, block_index, submission_data) VALUES ('00000000-0000-4000-8000-0000000009e1', 1, '{}')$$,
  '42501', NULL, 'anon cannot insert page submissions directly');

SELECT throws_ok($$SELECT public.record_analytics_event('doctor_view', NULL, NULL, NULL, '{}', 'mobile', 1, 'x')$$,
  'invalid_server_proof', 'analytics RPC needs a server proof');
SELECT throws_ok($$SELECT public.record_analytics_event('doctor_view', NULL, NULL, NULL, '{}', 'mobile', current_setting('t.ts')::bigint, 'deadbeef')$$,
  'invalid_server_proof', 'a wrong signature is rejected');
SELECT lives_ok($$SELECT public.record_analytics_event('doctor_view', 'doctor', '00000000-0000-4000-8000-0000000009f1', NULL, '{"a":1}', 'mobile', current_setting('t.ts')::bigint, current_setting('t.sig_a'))$$,
  'a signed, valid analytics event is accepted');

RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.analytics_events WHERE entity_id = '00000000-0000-4000-8000-0000000009f1' AND user_id IS NULL AND session_id IS NULL AND device_type = 'mobile'), 1,
  'stored with server-derived fields (no caller user_id/session)');
SET LOCAL ROLE anon;

SELECT throws_ok($$SELECT public.record_analytics_event('made_up_event', NULL, NULL, NULL, '{}', 'mobile', current_setting('t.ts')::bigint, current_setting('t.sig_a'))$$,
  'unknown_event_type', 'unknown event types are rejected');
SELECT throws_ok($$SELECT public.record_analytics_event('doctor_view', NULL, NULL, NULL, jsonb_build_object('x', repeat('a', 3000)), 'mobile', current_setting('t.ts')::bigint, current_setting('t.sig_a'))$$,
  'invalid_metadata', 'oversized metadata is rejected');
SELECT throws_ok($$SELECT public.record_analytics_event('doctor_view', NULL, NULL, NULL, '[1,2]', 'mobile', current_setting('t.ts')::bigint, current_setting('t.sig_a'))$$,
  'invalid_metadata', 'non-object metadata is rejected');

SELECT lives_ok($$SELECT public.submit_page_form('00000000-0000-4000-8000-0000000009e1', 1, '{"name":"A"}', '9876543210', current_setting('t.ts')::bigint, current_setting('t.sig_f'))$$,
  'a signed valid form submission is accepted');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.page_submissions WHERE page_id = '00000000-0000-4000-8000-0000000009e1' AND handled_at IS NULL AND handled_by IS NULL AND ip_address IS NULL), 1,
  'stored with server-controlled moderation fields');
SET LOCAL ROLE anon;

SELECT throws_ok($$SELECT public.submit_page_form('00000000-0000-4000-8000-0000000009e1', 7, '{}', NULL, current_setting('t.ts')::bigint, current_setting('t.sig_f'))$$,
  'unknown_form', 'a block index that does not exist is rejected');
SELECT throws_ok($$SELECT public.submit_page_form('00000000-0000-4000-8000-0000000009e1', 0, '{}', NULL, current_setting('t.ts')::bigint, current_setting('t.sig_f'))$$,
  'unknown_form', 'a non-report_form block is rejected');
SELECT throws_ok($$SELECT public.submit_page_form('00000000-0000-4000-8000-0000000009e2', 0, '{}', NULL, current_setting('t.ts')::bigint, current_setting('t.sig_f'))$$,
  'unknown_form', 'an unpublished page is rejected');
SELECT throws_ok($$SELECT public.submit_page_form('00000000-0000-4000-8000-0000000009e1', 1, jsonb_build_object('x', repeat('a', 11000)), NULL, current_setting('t.ts')::bigint, current_setting('t.sig_f'))$$,
  'invalid_submission', 'oversized submission JSON is rejected');
SELECT throws_ok($$SELECT public.submit_page_form('00000000-0000-4000-8000-0000000009e1', 1, '{}', '12345', current_setting('t.ts')::bigint, current_setting('t.sig_f'))$$,
  'invalid_phone', 'an invalid phone is rejected');
SELECT throws_ok($$SELECT public.record_analytics_event('doctor_view', NULL, NULL, NULL, '{}', 'mobile', current_setting('t.old_ts')::bigint, current_setting('t.old_sig'))$$,
  'invalid_server_proof', 'a stale proof is rejected');

SELECT * FROM finish();
ROLLBACK;
