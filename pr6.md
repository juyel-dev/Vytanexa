## What
Telegram heads-up when an agent proposal is queued for approval (`approve` mode only).
- Env: `TELEGRAM_BOT_TOKEN` (Sensitive), `TELEGRAM_CHAT_ID`; optional `NOTIFY_BASE_URL` (falls back to `VERCEL_PROJECT_PRODUCTION_URL`). Without them it is a no-op.
- Content is link-only metadata; agent summary is escaped and truncated. No approve button.
- Fail-safe: 3 s timeout, errors swallowed, token never logged.

## Verified
tsc clean, `npm test` 26/26, `next build` OK. Live send untestable from the sandbox (egress allowlist).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_011mxz5VpwWVhCqrecNq2Pdo
