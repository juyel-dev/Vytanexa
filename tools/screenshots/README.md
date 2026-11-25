# Vytanexa user-app screenshots

Capture exactly what is requested — nothing more. Manual only (`workflow_dispatch`), default OFF, never part of regular CI.

## GitHub Actions (Actions → Screenshots → Run workflow)

| Input | Values | Notes |
|---|---|---|
| enable | true / false (default false) | Safety switch. Off = nothing runs. |
| pages | `all` or comma-separated page ids | Ids are printed by the `validate` job (e.g. `home,doctors,hospitals`). |
| routes | comma-separated paths | Real dynamic URLs, e.g. `/doctors/dr-x,/westbengal/kolkata`. Same origin only. |
| themes | light / dark / both | The app currently has no dark theme; identical dark captures are flagged in the report. |
| viewports | desktop / mobile / both | desktop = 1440×1000 @1x; mobile = Playwright `iPhone 13`. |
| auth | anonymous / authenticated / both | `authenticated` needs the `SCREENSHOT_AUTH_STATE` secret (base64 Playwright storage state of a dedicated test account). |
| states | none / all / ids | Configured interaction states from `tools/screenshots/states.json` (menu open, filter applied, typed query…). Steps are limited to click/hover/fill/press/waitFor/wait and all non-GET requests are blocked, so nothing is ever submitted or modified. Output: `states/{viewport}/{id}.png`. |
| publish | true / false | Also push PNGs + reports to the `screenshots-preview` branch (images/reports only). |

Nothing is ever "all" by default: an empty or invalid selection fails in the `validate` job, before any install or build. Page ids come from route discovery (`apps/web/src/app`), so new pages appear automatically; dynamic routes are resolved from `routes.json` and the site's sitemap, and unresolved templates are reported.

Full-page images are taken with fixed chrome (bottom nav, FAB) hidden; the `.viewport.png` keeps it. Capture fails if the page is not at scrollY 0.

Output: `artifacts/screenshots/{run}/{auth/}{viewport}/{theme}/{page-id}.png` (+ `.viewport.png`), `report.json`, `README.md`. Artifacts are kept 14 days and uploaded even when captures fail.

A capture is `captured` only if nothing went wrong. `failed` = HTTP ≥400, page JS error, timeout, unexpected redirect (e.g. back to onboarding), failed auth, or a missing file; the workflow then fails. `redirected` = anonymous visit to a protected page, which captured the login page (reported, not a failure).

## Locally

```bash
npm ci && npx playwright install chromium
SCREENSHOT_ENABLE=true SCREENSHOT_PAGES=home,doctors SCREENSHOT_VIEWPORTS=mobile \
  SCREENSHOT_BASE_URL=http://localhost:3000 node tools/screenshots/capture.mjs
```

`node tools/screenshots/plan.mjs` validates a selection without a browser. `node --test tools/screenshots/lib/selection.test.mjs` runs the unit tests. `npm run screenshots:auth` (local only) saves a signed-in session to the git-ignored `.auth/user.json`.

## Layout

`lib/discovery.mjs` route discovery · `lib/selection.mjs` selection, validation, matrix (pure) · `lib/plan.mjs` glue · `capture.mjs` Playwright engine · `lib/report.mjs` reports.
