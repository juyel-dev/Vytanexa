-- What the target looked like when the agent proposed the action, so the
-- approver sees a before/after diff and a warning if the target changed since.
-- Contains (redacted) admin-side data only; never exposed to agent tokens.
ALTER TABLE public.agent_actions ADD COLUMN IF NOT EXISTS snapshot jsonb;
