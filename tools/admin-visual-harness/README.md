# Admin visual harness (local only — not shipped)

Renders the real admin app against a tiny **fake Supabase** (auth + PostgREST,
mock rows in `fake-supabase.js`) so dashboard screens can be screenshotted
for visual baselines without a database. The session cookie is forged for a
fake user only the fake server accepts; nothing here holds real secrets.

## One command

```bash
# from the repo root, after `npm ci`
node tools/admin-visual-harness/run.mjs
```

This builds the admin app against the fake Supabase, starts both servers,
captures every route in the default list at **1440px and 820px**, writes
PNGs + `manifest.json` to `tools/admin-visual-harness/baseline/`, then shuts
everything down. Output is gitignored — regenerate any time.

Options:

```bash
node tools/admin-visual-harness/run.mjs --list                      # print routes/widths
node tools/admin-visual-harness/run.mjs --routes=/,/doctors         # subset
node tools/admin-visual-harness/run.mjs --widths=1440               # one width
node tools/admin-visual-harness/run.mjs --skip-build                # reuse .next build (must have been built against the fake env)
node tools/admin-visual-harness/run.mjs --out=C:/tmp/shots          # custom output dir
```

Env: `CHROME_PATH` overrides Chromium auto-detection (system Chrome/Edge on
Windows, `/Applications/Google Chrome.app` on macOS, `google-chrome`/
`chromium` on Linux, else Playwright's bundled binary).

## Reliability rules (learned the hard way)

- **Ports 3001/54321 must be free.** The runner refuses to start otherwise —
  a stale `next start` serving an old build from memory is how captures
  silently screenshot the wrong code. Stop whatever is listening first.
- **Never `next build` while a dev server shares the same `.next`** — it
  corrupts the dev server's chunks (unstyled pages, 400s on static files).
  The runner uses production `next start` only.
- **Builds bake `NEXT_PUBLIC_*` env at build time.** The runner always builds
  with the fake Supabase URL unless `--skip-build`; a `.next` built against
  the real project will not work against the fake one.
- Servers the runner starts are always killed on exit (including Ctrl+C).

## Fake data

`fake-supabase.js` holds mock rows per table (`ROWS`). Unknown tables return
`[]`; add rows there to populate a page. PostgREST filters/embeds are
ignored — rows are returned as stored, so include embedded shapes (e.g.
`subscription_plans: {...}`) directly on the row. Auth endpoints return the
one fake super_admin user.

## Limits

Mock data only; Chromium only; no interaction beyond page load (dialogs,
hover states etc. are not exercised). `manifest.json` records per-page
status and console errors so blank/broken captures are visible.
