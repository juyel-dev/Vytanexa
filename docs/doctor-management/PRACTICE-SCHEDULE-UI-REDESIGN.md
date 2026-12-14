# Doctor Practice & Schedule — Preview 2

Status: scheduling workflow hardening. This PR builds on the first UI review and makes multi-day recurring-session creation a real, atomic action.

## Working in this PR

- Add one recurring chamber session to one or more weekdays from the same sheet.
- Save all selected weekdays through one database RPC and one transaction.
- Validate the doctor-owned chamber, selected weekdays, time range and 300-session limit on the server.
- Check overlaps across every selected weekday before insertion. If any one day conflicts, the complete operation is rejected; no partial sessions are written.
- Keep edit and delete operations on the existing single-session RPCs.
- Record one audit revision for the bulk operation, including selected weekdays and created session IDs.
- Provide matching English, Bengali and Hindi labels and error messages.

## Explicitly Coming Soon

These controls remain non-interactive until their complete data and security flows are ready:

- Doctor-side chamber photo upload (existing storage workflow is Admin-only).
- Interactive map pin picker (the existing manual Google Maps link remains available).
- Reordering practice locations.

## Product rules retained

- Each chamber is saved independently; recurring sessions reference a saved chamber.
- One doctor cannot have overlapping recurring sessions across any of their chambers.
- Date-only schedule view shows the day's full itinerary. Chamber and time filters narrow the visible result.
- A time filter shows the active session at that time, or only later sessions when none is active.
- Past sessions remain visible in a subdued completed style.
- A single chamber remains the default automatically; with multiple chambers, the doctor chooses the default explicitly.

## Functional schedule follow-up

The schedule follow-up adds the missing end-to-end date-specific flow:

- Daily Schedule: cancel one date, move a visit to another active chamber/time, restore the weekly slot, add an extra visit, and remove that extra visit. Past dates are read-only.
- Public schedule resolver: one shared, read-only, RLS-respecting RPC resolves recurring sessions plus date exceptions for verified, visible doctors. Queries are capped to 50 doctors and 31 inclusive dates.
- Patient profile: regular weekly hours are explicitly labeled as usual hours. Date-specific cancellation, extra visits, and time/chamber changes appear separately.
- Chamber moves are visible from both sides: the previous chamber shows where the visit moved to; the new chamber shows where it moved from. This avoids leaving patients with a misleading old location.
- Doctor cards: a live IST-based “open now / opens later / no visit today” hint is shown when the public schedule query succeeds.
- Appointment request sheet: shows the next listed visiting hours for the selected chamber. It remains a contact request, not confirmed appointment booking; the chamber must confirm directly.
- Bengali, Hindi, and English labels are maintained together.

The public resolver runs as SECURITY INVOKER, relies on the existing doctor/chamber/session RLS visibility policies, returns no private exception notes, and is covered by pgTAP tests for hidden/unverified profiles and date overrides.

## Remaining follow-up

- Later: doctor-owned chamber photo upload and interactive map/location picking. These remain explicitly out of scope until storage and location contracts are ready.

## Verification

Run database pgTAP, app CI, typecheck, i18n validation and the Vercel preview build. Authenticated doctor and patient QA is still needed on mobile and desktop before production rollout.
