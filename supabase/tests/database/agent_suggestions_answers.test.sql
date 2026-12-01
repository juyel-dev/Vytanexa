-- agent_suggestions accepts community answers (issue #126).
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(3);

CREATE TEMP TABLE _t (id uuid);
WITH i AS (
  INSERT INTO public.agent_tokens (name, token_hash, scopes, daily_action_cap)
  VALUES ('pgtap-answers-agent', repeat('d', 64), ARRAY['read', 'moderate'], 5)
  RETURNING id
)
INSERT INTO _t SELECT id FROM i;

SELECT lives_ok(
  $$INSERT INTO public.agent_suggestions (token_id, entity_type, entity_id, suggested_action, reason)
    SELECT id, 'answers', gen_random_uuid(), 'approve', 'Relevant civil reply' FROM _t$$,
  'a suggestion for a community answer is accepted');

SELECT lives_ok(
  $$INSERT INTO public.agent_suggestions (token_id, entity_type, entity_id, suggested_action, reason)
    SELECT id, 'reviews', gen_random_uuid(), 'reject', 'Looks like spam' FROM _t$$,
  'existing entity types still work');

SELECT throws_ok(
  $$INSERT INTO public.agent_suggestions (token_id, entity_type, entity_id, suggested_action, reason)
    SELECT id, 'doctors', gen_random_uuid(), 'approve', 'Not a moderation queue' FROM _t$$,
  '23514',
  NULL,
  'unknown entity types are still rejected');

SELECT * FROM finish();
ROLLBACK;
