-- Agent moderation now covers pending community answers (issue #126).
-- agent_suggestions.entity_type must accept 'answers'. Nothing else changes.
ALTER TABLE public.agent_suggestions
  DROP CONSTRAINT IF EXISTS agent_suggestions_entity_type_check;
ALTER TABLE public.agent_suggestions
  ADD CONSTRAINT agent_suggestions_entity_type_check
  CHECK (entity_type IN ('reviews', 'questions', 'answers', 'reports'));
