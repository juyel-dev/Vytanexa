## What
- Audit log viewer: 🤖 badge showing which agent token acted (action id in tooltip), actor filter (human / agent), more entity filters.
- PII redaction of before/after snapshots: secrets always; phones, emails and (for lead/blood_donor/user) names for entities about members of the public. Applied at write time and when rendering legacy rows.
- Pure `audit-redact` module + 7 `node:test` unit tests; admin CI now runs `npm test`.

## Verified
tsc clean, i18n check OK, 7/7 tests, `next build` OK.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_011mxz5VpwWVhCqrecNq2Pdo
