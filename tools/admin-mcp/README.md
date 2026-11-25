# vytanexa-admin-mcp

An [MCP](https://modelcontextprotocol.io) server that lets an AI agent (OpenCode, Claude, Hermes, any MCP client) work the admin **moderation queues** — reviews, community questions, data-correction reports — through the guarded `/api/agent/*` routes of `apps/admin`.

The agent sits **outside** the app. The app stays deterministic; AI cost and risk live in the agent, and every action it takes is audited with `actor_type = 'agent'`.

## What the agent can and cannot do

| Tool | Scope | Effect |
|---|---|---|
| `get_pending_counts`, `list_pending` | read | moderation backlog (no phone numbers / user ids) |
| `preview_decision` / `apply_decision` | moderate | dry-run / apply approve·reject·resolve·dismiss on pending reviews, questions, reports (`apply_decision` needs `user_confirmed: true`) |
| `list_operations` | read | every admin operation this token may propose, with its mode and body fields |
| `query_data` | read | read doctors, hospitals, categories, locations, articles, polls, ads, ambulance, custom pages, plans, subscriptions, leads, donors, notifications, audit log, app settings — never personal data |
| `propose_action` | propose | propose any registered admin operation (create/edit/delete/verify/broadcast/settings…) |
| `get_action_status`, `list_my_actions`, `cancel_action` | read / propose | follow or withdraw your proposals |

### Approval model: allow / approve / decline

An agent never executes an admin route directly. It **proposes** a named operation and the server decides, per token **and** per operation:

| Mode | What happens |
|---|---|
| `approve` (default) | queued in the admin panel under **Agent → অনুমোদন**; a human approves or declines. Approval runs the real admin handler under the **approver's own role**. Pending proposals expire after 24 h. |
| `allow` | runs immediately on behalf of the token owner (the admin who created it), counted against the daily cap. |
| `deny` | refused. |

Operations have a risk tier: `standard` (reversible edits), `high` (deletes, verification, bulk, donor data, ads, push broadcasts) and `critical` (site settings/god-mode, plans, subscriptions). **Critical operations can never be `allow`** and need a `super_admin` to approve. Super admins set modes in **Agent → টোকেন ও অ্যাক্সেস**.

Not reachable at all (no operation exists): admin accounts and roles, login/sign-out, agent tokens and grants. An agent therefore cannot widen its own access or approve its own proposals (approval needs a human cookie session and a same-origin request).

Server-side guard rails (enforced in `apps/admin/src/app/api/agent/*` and `src/lib/agent-*.ts`, not in prompts):

- only registry operations exist; body is validated at proposal time and again by the real route handler at execution time; verification changes cannot be smuggled through generic edit operations
- the stored request is immutable and executed at most once (atomic claim); identical pending proposals are de-duplicated; max 50 pending per token
- tokens are scoped (`read` / `moderate` / `propose`), expire, can be revoked (which cancels their pending proposals), and only their sha256 is stored
- `AGENT_API_ENABLED=true` must be set on the deployment (kill switch: unset → every agent route answers 503)
- every executed write → `audit_logs` row with `actor_type='agent'`, `agent_token_id`, `agent_action_id` (admin_id = the human who authorised it)

## One-time setup

### 1. Apply the migration

`supabase/migrations/20261121100000_agent_access.sql` and `20261122000000_agent_actions.sql` (tokens, usage/quota, audit columns, `agent_actions`, `agent_grants`, the `propose` scope). Follow `supabase/README.md` — review it before applying to the hosted project.

### 2. Enable the agent API on the admin deployment

Set `AGENT_API_ENABLED=true` in the admin app's environment and redeploy.

### 3. Create a token

Easiest: a super admin creates it in the admin panel (**Agent → টোকেন ও অ্যাক্সেস**); the raw token is shown once. Manual alternative (the raw token never goes in SQL or git):

```bash
TOKEN="vtx_agent_$(openssl rand -hex 32)"
echo "$TOKEN"                                   # save it in your password manager / agent config
printf '%s' "$TOKEN" | shasum -a 256 | cut -d' ' -f1   # this hash is what you store
```

In the Supabase SQL editor (replace the hash and your admin user id):

```sql
insert into public.agent_tokens
  (name, token_hash, scopes, daily_action_cap, created_by, expires_at)
values
  ('opencode-laptop', '<sha256 hex from above>', array['read','moderate','propose'], 200,
   '<your admin_users.id>', now() + interval '90 days');
```

Revoke any time: `update public.agent_tokens set is_active = false, revoked_at = now() where name = 'opencode-laptop';`

For a scheduled/unattended agent, create a second token with `array['read']` only.

### 4. Build the server

```bash
npm install            # from the repo root (tools/admin-mcp is a workspace)
npm run build --workspace=tools/admin-mcp
```

This bundles the shared tool package (`packages/agent-mcp`, MCP SDK v2) into a single `dist/index.js`.

## Connect an agent

All clients run the same stdio command: `node /absolute/path/to/tools/admin-mcp/dist/index.js` with these environment variables:

```
VYTANEXA_ADMIN_URL=https://<your-admin-domain>
VYTANEXA_AGENT_TOKEN=vtx_agent_...
VYTANEXA_READ_ONLY=false        # "true" → only the two read tools are registered
```

**Claude Code**

```bash
claude mcp add vytanexa-admin \
  --env VYTANEXA_ADMIN_URL=https://<your-admin-domain> \
  --env VYTANEXA_AGENT_TOKEN=vtx_agent_... \
  -- node /absolute/path/to/tools/admin-mcp/dist/index.js
```

**OpenCode** (`opencode.json`)

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "vytanexa-admin": {
      "type": "local",
      "command": ["node", "/absolute/path/to/tools/admin-mcp/dist/index.js"],
      "environment": {
        "VYTANEXA_ADMIN_URL": "https://<your-admin-domain>",
        "VYTANEXA_AGENT_TOKEN": "vtx_agent_..."
      },
      "enabled": true
    }
  }
}
```

**Remote (no local install): `https://<your-admin-domain>/api/mcp`**

The admin app also serves the same tools over Streamable HTTP (stateless). Use it from clients that can send a custom header; auth is the same agent token:

```bash
claude mcp add --transport http vytanexa-admin https://<your-admin-domain>/api/mcp \
  --header "Authorization: Bearer vtx_agent_..."
```

```json
{ "mcp": { "vytanexa-admin": { "type": "remote", "url": "https://<your-admin-domain>/api/mcp",
  "headers": { "Authorization": "Bearer vtx_agent_..." }, "enabled": true } } }
```

- The tool list follows the token: no `moderate`/`propose` scope → read-only tools. Add `?mode=shadow` or `?mode=read_only` to narrow further (it can never widen).
- Every call runs the real `/api/agent/*` handler, so token checks, scopes, daily caps, grants, approvals and audit apply exactly as for stdio. The `AGENT_API_ENABLED` kill switch covers it too.
- Browser requests (anything with an `Origin` header) are refused.
- Claude.ai / Desktop / mobile use OAuth instead of a static header: see the next section.

### Connect Claude.ai (OAuth)

The admin app is its own OAuth 2.1 authorization server (design: `docs/adr/0001-oauth-for-remote-mcp.md`).

1. On the admin deployment set `AGENT_API_ENABLED=true` and `ADMIN_PUBLIC_URL=https://<your-admin-domain>` (the exact origin you will give Claude; no path). Optional: `OAUTH_REDIRECT_HOSTS=host1,host2` to allow more https redirect hosts (Claude's `claude.ai` and loopback addresses are always allowed). Redeploy.
2. Claude.ai → Settings → Connectors → Add custom connector → URL `https://<your-admin-domain>/api/mcp`.
3. Claude opens the consent page. Sign in as a **super_admin**, check the client name/redirect host, untick any scope you don't want, **Approve**.
4. The connection appears in **Agent Access** as `OAuth: <client>` (90-day lifetime, daily cap 200). Set its per-operation modes there (new connections default to approval-gated); **Revoke** there kills it at once.

Notes: access tokens last 1 h, refresh tokens rotate on every use (a replayed one revokes the connection); tokens only work on `/api/mcp`, not on `/api/agent/*`. If you later change domains, reconnect: the resource URL is part of the token. Custom-connector availability depends on your Claude plan.

**Hermes / any other MCP client**: register a local stdio server with the command and environment above (use that client's own MCP config format).

Keep the token out of git: put the config file in a gitignored location or inject the token from your shell environment.

## Shadow mode (recommended first step for moderation)

Set `VYTANEXA_SHADOW_ONLY=true` for the agent. It then gets the read tools, `get_moderation_playbook` and `suggest_moderation` only: it records what it *would* decide for each pending review/question/report and changes nothing. You keep moderating as usual; the **/agent** page compares its suggestions with your final decisions (agreement %, "false approvals" = agent said approve, you rejected). A category shows ✅ only after at least 50 decisions with 95%+ agreement and at most 1% false approvals. Items the agent moderated itself never count. The token needs the `moderate` scope.

## Suggested rollout

1. **Interactive**: you chat with the agent ("show pending reviews, reject obvious spam"). It must `preview_decision` and wait for your explicit yes before `apply_decision`.
2. Leave every operation on `approve`. After a few weeks, flip individual low-risk `standard` operations to `allow` where the approval history shows you always say yes.
3. After 2–3 weeks, check `audit_logs where actor_type = 'agent'` against your own decisions. Only a category where the agent matches you ~95%+ is worth automating.
4. Unattended runs: use a separate **read-only** token first (daily digest), and only consider a `moderate` token for the categories that earned it.

## Prompt-injection note

Review/question/report text and other stored content are written by the public or by staff. Read tools prefix responses with an untrusted-content notice. A prompt-injected agent can at worst *propose* something: anything beyond `allow` operations waits for a human who sees the exact JSON, high-risk operations are never auto-allowed by default, critical ones never at all, and everything executed is audited and linked to its action.
