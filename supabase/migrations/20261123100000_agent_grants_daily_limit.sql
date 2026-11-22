-- Optional per-operation ceiling on auto-allowed actions per UTC day.
-- Once a token has used its allowance for an operation, further proposals are
-- not rejected: they fall back to the normal human-approval queue.
ALTER TABLE public.agent_grants
  ADD COLUMN IF NOT EXISTS daily_limit integer
  CHECK (daily_limit IS NULL OR daily_limit BETWEEN 1 AND 1000);
