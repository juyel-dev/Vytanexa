# Doctor verification: what the marks mean (#204)

Written from the code and schema, not from an external process. Update it if the real process changes.

For the complete Doctor Management lifecycle and Admin/Doctor responsibilities, see [Doctor Management — Current System of Record](doctor-management/README.md).

## Current standard (what the code supports today)

| Mark | Meaning | Source of truth |
|---|---|---|
| Green ✓ | A Vytanexa admin set `verification_status = 'verified'` AND `registration_unverified = false` (registration details unchanged since the review). | `showsVerifiedBadge()` in `apps/web/src/lib/doctor-verification.ts`, used by every card and profile. |
| PRO | `is_featured` — a promotion flag. Unrelated to registration or quality. | `doctors.is_featured` |

- Listing review = an admin looked at the listing and set the status manually in the admin panel.
- **Medical-registration verification** (number + council checked against WBMC/NMC) is **not** recorded anywhere and is **not** automated. No official lookup API was found or assumed. So no user-facing text may say "WBMC/NMC verified".
- Any edit to registration number/council sets `registration_unverified` and queues a revision (`20261206100000_doctor_self_edit.sql`); an admin review clears it (`20261206130000_admin_review_doctor_revision.sql`). The ✓ stays hidden until then.
- Pending, rejected, suspended or missing fields never show the ✓ (fail closed).

## Not done yet (proposed follow-up PR, needs a decision from the owner)

An auditable registration check: per doctor, record method/source, council, registration id, outcome, reviewer, date and a private note/evidence reference; invalidate it automatically when the registration details change; show a separate "registration checked" mark only when such a record exists. Until the team confirms a real, repeatable manual process (for example checking the WBMC register by hand), the public copy stays at "listing reviewed".
