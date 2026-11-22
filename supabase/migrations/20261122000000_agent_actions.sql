-- Approval-gated admin actions for MCP agents.
--
-- An agent never calls an admin route directly. It PROPOSES a named operation
-- (agent_actions). Per token + operation, agent_grants decides what happens:
--   allow   -> executed immediately on behalf of the token owner (created_by)
--   approve -> queued until a human admin approves/declines it in the admin UI
--   deny    -> rejected
-- With no grant row the default is 'approve' (never 'allow'); critical
-- operations can never be 'allow' (enforced in application code).
--
-- All tables are service-role only (RLS on, no policies, privileges revoked),
-- like agent_tokens / agent_usage.

-- 1. A third token scope: may propose admin actions.
ALTER TABLE public.agent_tokens DROP CONSTRAINT IF EXISTS chk_agent_token_scopes;
ALTER TABLE public.agent_tokens
  ADD CONSTRAINT chk_agent_token_scopes CHECK (
    cardinality(scopes) >= 1
    AND scopes <@ ARRAY['read', 'moderate', 'propose']::text[]
  );

-- 2. Proposed actions.
CREATE TABLE public.agent_actions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id        uuid NOT NULL REFERENCES public.agent_tokens(id) ON DELETE RESTRICT,
  operation       text NOT NULL CHECK (char_length(operation) BETWEEN 3 AND 80),
  tier            text NOT NULL CHECK (tier IN ('standard', 'high', 'critical')),
  mode            text NOT NULL CHECK (mode IN ('approve', 'allow')),
  method          text NOT NULL CHECK (method IN ('POST', 'PATCH', 'DELETE')),
  path            text NOT NULL CHECK (char_length(path) <= 300),
  params          jsonb NOT NULL DEFAULT '{}'::jsonb,
  body            jsonb,
  request_hash    text NOT NULL CHECK (char_length(request_hash) = 64),
  summary         text CHECK (summary IS NULL OR char_length(summary) <= 500),
  status          text NOT NULL DEFAULT 'pending' CHECK (
                    status IN ('pending', 'executing', 'executed', 'failed',
                               'declined', 'expired', 'cancelled')),
  decided_by      uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  decided_at      timestamptz,
  decision_note   text CHECK (decision_note IS NULL OR char_length(decision_note) <= 500),
  executed_at     timestamptz,
  result_status   integer,
  result          jsonb,
  expires_at      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_actions_status_created ON public.agent_actions (status, created_at DESC);
CREATE INDEX idx_agent_actions_token_created  ON public.agent_actions (token_id, created_at DESC);
-- Proposing the exact same request twice while one is pending is idempotent.
CREATE UNIQUE INDEX uq_agent_actions_pending_hash
  ON public.agent_actions (token_id, request_hash) WHERE status = 'pending';

-- 3. Per-token, per-operation access.
CREATE TABLE public.agent_grants (
  token_id    uuid NOT NULL REFERENCES public.agent_tokens(id) ON DELETE CASCADE,
  operation   text NOT NULL CHECK (char_length(operation) BETWEEN 3 AND 80),
  mode        text NOT NULL CHECK (mode IN ('allow', 'approve', 'deny')),
  updated_by  uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (token_id, operation)
);

-- 4. Link audit rows to the action that caused them.
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS agent_action_id uuid;
CREATE INDEX IF NOT EXISTS idx_audit_agent_action
  ON public.audit_logs (agent_action_id) WHERE agent_action_id IS NOT NULL;

-- 5. Lock the new tables down (service_role bypasses RLS).
ALTER TABLE public.agent_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_grants  ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_actions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.agent_grants  FROM PUBLIC, anon, authenticated;
