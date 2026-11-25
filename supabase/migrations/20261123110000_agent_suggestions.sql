-- Shadow-mode moderation: an agent records what it WOULD decide for a pending
-- item without changing it. Humans moderate as usual; comparing the two
-- (see /agent) measures whether the agent is trustworthy enough for autopilot.
-- Service-role only, like the other agent_* tables.
CREATE TABLE public.agent_suggestions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id         uuid NOT NULL REFERENCES public.agent_tokens(id) ON DELETE CASCADE,
  entity_type      text NOT NULL CHECK (entity_type IN ('reviews', 'questions', 'reports')),
  entity_id        uuid NOT NULL,
  suggested_action text NOT NULL CHECK (suggested_action IN ('approve', 'reject', 'resolve', 'dismiss')),
  reason           text NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 300),
  confidence       smallint CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 100),
  created_at       timestamptz NOT NULL DEFAULT now(),
  -- latest suggestion per token and item wins (upsert)
  UNIQUE (token_id, entity_type, entity_id)
);

CREATE INDEX idx_agent_suggestions_created ON public.agent_suggestions (created_at DESC);

ALTER TABLE public.agent_suggestions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_suggestions FROM PUBLIC, anon, authenticated;
