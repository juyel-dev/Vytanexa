# Admin sign-in: compromised-password protection (#214)

**Status (checked 2026-12-09):** Supabase Security Advisor still reports `auth_leaked_password_protection` as disabled on the live project.

## Why this is a dashboard setting, not code
- Admin passwords are set through Supabase's own invite / reset flow (`inviteUserByEmail`, see `apps/admin/src/app/api/admin/admins/route.ts`), so the app never sees a new password and cannot run its own breach check at set time.
- Sign-in (`/api/admin/login`) only verifies an existing password. Rate limits and the `admin_users` membership check stay exactly as they are; they do not replace this control.
- The setting cannot be changed from the repo or from the tools available to the engineering agent; it needs the project owner.

## Owner action
1. Supabase dashboard -> Authentication -> Sign In / Providers -> Email -> password security.
2. Turn on **Prevent use of leaked passwords** (HaveIBeenPwned check). Supabase documents this as a Pro-plan feature; if the toggle is locked, the project is on the Free plan.
3. In the same screen set the minimum length to 12 and require upper/lower case and digits.
4. Re-run the Security Advisor; the `auth_leaked_password_protection` warning should clear.

## If the plan does not include it
Rate limiting is not an equivalent control. Alternative policy until the plan changes:
- Minimum 12 characters with the character-class requirement (free on every plan).
- Operators use a password-manager-generated password, never one reused elsewhere.
- Enable TOTP MFA for operator accounts (available on every plan). Enrolment/challenge UI in the admin app is not built yet; that is a separate piece of work to schedule.

## Acceptance test (disposable account only)
1. Create a throwaway auth user. Never use an operator's real password.
2. Set its password to a well-known breached one (e.g. `password123`): Supabase must reject it.
3. Set a strong random password: it must be accepted, and `/api/admin/login` must still apply its role/membership check and error messages.
4. Delete the throwaway user.
