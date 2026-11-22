## What
- `agent_actions.snapshot` (migration `20261122100000`, already applied to hosted + ledger aligned).
- Approvers see label + before/after diff (PII masked for donors/leads) and a delete notice.
- Stale protection: if the record was edited/deleted after the proposal, approve returns 409 unless the approver acknowledges (UI shows a warning and a "approve anyway" button).
- Proposals on missing/soft-deleted targets fail fast with 404.
- Snapshot never reaches agent endpoints (`publicAction`).

## Verified
tsc clean, i18n OK, `npm test` 22/22, `next build` OK.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_011mxz5VpwWVhCqrecNq2Pdo
