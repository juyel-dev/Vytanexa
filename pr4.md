## What
- `agent-policy.ts`: pure helpers extracted from `agent-actions`/`agent-operations` (no behaviour change) + 12 unit tests total now run in CI.
- `supabase/tests/database/agent_access.test.sql` (31 pgTAP assertions): RLS + privilege lockdown, token scopes, atomic quota, pending de-dup, status/method checks, grant/FK rules.

## Verified
tsc clean, i18n OK, `npm test` 12/12. pgTAP logic replayed against hosted DB in a rolled-back transaction (all outcomes as asserted); the pgTAP run itself happens in `database-ci`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_011mxz5VpwWVhCqrecNq2Pdo
