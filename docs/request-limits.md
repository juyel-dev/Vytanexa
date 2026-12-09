# Request limits (admin and agent mutation endpoints)

Issue #213 / GHSA-mrhx-c7xc-m3w5. Zod is on 4.6.7 (patched). Defence in depth: every
collection in a request-facing schema has a maximum, and bodies are capped before parsing.

| Limit | Value | Where |
|---|---|---|
| Request body | 1 MB (`413`; chunked without length `411`; malformed length `400`) | `apps/admin/src/middleware.ts` (`/api/admin/*`, `/api/agent/*`) |
| Tag-like lists (doctor degree/expertise/conditions/aliases, article tags 20, category keywords 50) | 30 items x 100 chars (per field overrides in the schema) | `lib/validations/limits.ts` |
| Doctor chambers | 10 | `validations/doctors.ts` |
| Schedule entries | 21 | doctors, hospitals |
| Hospital services / facility tags | 60 | `validations/hospitals.ts` |
| Custom page blocks | 200 blocks, 100 KB and depth 8 each | `validations/custom-pages.ts` |
| Free-form JSON (plan benefits) | 20 KB, depth 8 | `boundedJsonObject` |
| Flags / permissions / menu visibility records | 200 keys | `boundedRecord` |

Raise a limit only with a matching reason here. The 1 MB cap sits well below the platform's
4.5 MB function-body limit.
Not covered: the web app's public endpoints rely on per-route caps and the rate limits from #206/#211.
