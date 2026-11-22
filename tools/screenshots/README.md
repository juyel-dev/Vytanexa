# Vytanexa user-app screenshot automation

This tool discovers Next.js App Router pages under `apps/web/src/app` and captures full-page and viewport screenshots for desktop and mobile.

## Setup

From the repository root:

```bash
npm run screenshots:install
npm --prefix tools/screenshots run install:browsers
```

Start the user app in another terminal:

```bash
npm run dev:web
```

The default target is `http://localhost:3000`. Override it when needed:

**PowerShell**
```powershell
$env:SCREENSHOT_BASE_URL = "https://your-preview-url.example"
```

## Capture authenticated pages

Create a local browser session once. A visible browser opens; complete the normal Vytanexa sign-in/OTP flow and return to the terminal:

```bash
npm run screenshots:auth
```

The session is saved to `tools/screenshots/.auth/user.json`. It is sensitive and git-ignored. Never commit or share it. Re-run the auth command when the session expires.

## Run all screenshots

```bash
npm run screenshots
```

Output is written to `artifacts/screenshots/<run-id>/`, with separate `desktop/` and `mobile/` folders. Each concrete route gets a full-page PNG and a viewport PNG. A JSON and Markdown report list failures, redirects, skipped pages, and unresolved dynamic route templates.

## Dynamic routes

Static pages are discovered from the App Router automatically. Dynamic routes require real URLs; the runner also imports same-origin URLs from `/sitemap.xml` when they match a discovered route template.

If a dynamic page is not represented in the sitemap, add real paths to `routes.json`, for example:

```json
{
  "routes": {
    "/doctors/[slug]": ["/doctors/a-real-doctor-slug"],
    "/hospitals/[slug]": ["/hospitals/a-real-hospital-slug"]
  }
}
```

Do not use made-up slugs. API route handlers are intentionally excluded.

## Notes

- The first-run onboarding bypass cookie is set in the isolated screenshot browser context.
- Public onboarding/login/verify/offline routes use a clean browser context; other user pages reuse the local authenticated state.
- The script does not submit forms, create records, or intentionally mutate user data.
- Screenshots may contain personal data from the signed-in account. Keep the output private and inspect before sharing.
