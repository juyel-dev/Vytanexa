-- OAuth 2.1 authorization server for the remote MCP endpoint (ADR-0001).
--
-- A connected client (e.g. Claude.ai) is represented by exactly ONE
-- agent_tokens row (its scopes, daily cap, per-operation grants, audit and
-- revocation all keep working unchanged). The OAuth tables only hold the
-- protocol state around it:
--   oauth_clients       public clients registered via DCR (RFC 7591)
--   oauth_auth_requests validated /authorize requests awaiting admin consent
--   oauth_grants        one consent = one grant -> one agent_tokens row
--   oauth_codes         single-use authorization codes (hashed)
--   oauth_tokens        access + refresh tokens (hashed); refresh rotates
--
-- Secrets are never stored: only sha256 hex digests. All tables are
-- service-role only (RLS on, no policies, privileges revoked).

CREATE TABLE public.oauth_clients (
  client_id     text PRIMARY KEY CHECK (client_id ~ '^vtx_cli_[0-9a-f]{32}$'),
  client_name   text NOT NULL CHECK (char_length(btrim(client_name)) BETWEEN 1 AND 80),
  redirect_uris text[] NOT NULL CHECK (cardinality(redirect_uris) BETWEEN 1 AND 5),
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz
);
CREATE INDEX idx_oauth_clients_created ON public.oauth_clients (created_at DESC);

CREATE TABLE public.oauth_auth_requests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      text NOT NULL REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE,
  redirect_uri   text NOT NULL CHECK (char_length(redirect_uri) <= 2000),
  scopes         text[] NOT NULL CHECK (cardinality(scopes) >= 1 AND scopes <@ ARRAY['read', 'moderate', 'propose']::text[]),
  state          text CHECK (state IS NULL OR char_length(state) <= 1000),
  code_challenge text NOT NULL CHECK (char_length(code_challenge) = 43),   -- S256, base64url(sha256)
  resource       text NOT NULL CHECK (char_length(resource) <= 500),
  nonce          text NOT NULL CHECK (char_length(nonce) = 32),            -- binds the consent form
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  consumed_at    timestamptz
);
CREATE INDEX idx_oauth_auth_requests_expires ON public.oauth_auth_requests (expires_at);

CREATE TABLE public.oauth_grants (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      text NOT NULL REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE,
  agent_token_id uuid NOT NULL UNIQUE REFERENCES public.agent_tokens(id) ON DELETE CASCADE,
  created_by     uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  scopes         text[] NOT NULL CHECK (cardinality(scopes) >= 1 AND scopes <@ ARRAY['read', 'moderate', 'propose']::text[]),
  resource       text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_oauth_grants_client ON public.oauth_grants (client_id);

CREATE TABLE public.oauth_codes (
  code_hash      text PRIMARY KEY CHECK (char_length(code_hash) = 64),
  grant_id       uuid NOT NULL REFERENCES public.oauth_grants(id) ON DELETE CASCADE,
  client_id      text NOT NULL,
  redirect_uri   text NOT NULL,
  code_challenge text NOT NULL CHECK (char_length(code_challenge) = 43),
  resource       text NOT NULL,
  expires_at     timestamptz NOT NULL,
  used_at        timestamptz
);
CREATE INDEX idx_oauth_codes_expires ON public.oauth_codes (expires_at);

CREATE TABLE public.oauth_tokens (
  token_hash text PRIMARY KEY CHECK (char_length(token_hash) = 64),
  kind       text NOT NULL CHECK (kind IN ('access', 'refresh')),
  grant_id   uuid NOT NULL REFERENCES public.oauth_grants(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,               -- refresh: set when rotated (reuse => grant revoked)
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_oauth_tokens_grant   ON public.oauth_tokens (grant_id);
CREATE INDEX idx_oauth_tokens_expires ON public.oauth_tokens (expires_at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['oauth_clients', 'oauth_auth_requests', 'oauth_grants', 'oauth_codes', 'oauth_tokens']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
  END LOOP;
END $$;
