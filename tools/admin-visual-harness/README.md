# Admin visual harness (audit tooling, local only)

Renders the real admin app against a tiny **fake Supabase** (auth + PostgREST) so every dashboard
screen can be screenshotted without a database. Nothing here ships; it holds no secrets (the
session cookie is forged for a fake user that only the fake server accepts).

```bash
# from the repo root, after `npm ci`
node tools/admin-visual-harness/fake-supabase.js &          # 127.0.0.1:54321
cd apps/admin
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
SUPABASE_SERVICE_ROLE_KEY=service npx next dev -p 3001 &
python3 ../../tools/admin-visual-harness/shoot.py "/,/categories,/hospitals" 1440 900   # needs `pip install playwright`
```

Screenshots land in `/tmp/shots`. Unknown tables return `[]`; add rows to `ROWS` in
`fake-supabase.js` to populate a page. Limits: mock data only, Chromium only.
