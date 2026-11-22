## What
Filters (tier / agent / operation) and batch approve on `/agent`.
- Batch = sequential calls to the existing decide route, so nothing new to secure server-side.
- Critical and stale-target actions are excluded; max 25; confirm dialog; summary toast.

## Verified
tsc clean, i18n OK, `npm test` 30/30, `next build` OK.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_011mxz5VpwWVhCqrecNq2Pdo
