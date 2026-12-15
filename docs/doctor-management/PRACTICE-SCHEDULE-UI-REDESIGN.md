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

## Regression fixes (issue #289)

### Source of truth for regular hours and availability

- **Canonical source:** `chamber_sessions` rows with their seasonal `effective_from` / `effective_to`, evaluated against the **IST calendar date at read time**. A recurring session is a *regular* session only while `effective_from <= IST today <= effective_to` (both bounds inclusive).
- **Date-specific changes** (cancel, move, extra) stay in `chamber_session_exceptions` and are resolved on top of the regular sessions by the existing resolvers (`get_public_doctor_effective_schedule` for patients, `resolveDay` for Doctor Mode).
- **`chambers.schedule` is a legacy write-time cache.** It is no longer read to display regular hours. It is still maintained, and `sync_chamber_schedule` now honours both validity bounds, but it can lag an IST date rollover by design (nothing refreshes it when the calendar date changes), so it must not be displayed.
- **Public read:** `get_public_chamber_regular_sessions(doctor_id)` (SECURITY INVOKER, anon + authenticated) returns only sessions in effect today for verified, visible doctors and active, non-deleted chambers. The public profile page maps these into the Chambers tab. If the read fails the tab shows no regular hours instead of a possibly stale cached copy.
- **Doctor Mode:** `getMyDoctorProfile` derives each chamber's regular hours from the doctor's own sessions with the same pure helper (`regularHoursOn`), so Doctor Mode and the public profile agree.
- **Doctor cards / search and appointment-request context** already read the date-aware effective-schedule resolver and are unchanged.
- Consequences: a future season does not appear before its start date; an expired season disappears at the IST date boundary with no later edit and no scheduled job; editing a season's dates changes regular hours immediately.

### One-day schedule management

- **Hidden chambers stay editable.** The one-day sheet receives every saved, non-deleted chamber (active first, hidden ones labelled). Editing an existing visit always keeps its original chamber by default; extra visits may target any saved chamber, hidden ones included.
- **IST midnight.** Doctor Mode follows the live IST date until the doctor deliberately picks a day. Today / Tomorrow labels, Jump to Today, editability and the visible schedule recompute when midnight passes; a deliberately selected date is never overridden by the clock. Navigating onto Today re-enables following.
- **One-day swipe.** Exactly one day is shown. A horizontal swipe/drag of at least 56 px (mostly horizontal) moves to the adjacent day with a short settle animation, never a free multi-day scroll. Previous/next arrows, the date picker and Left/Right arrow keys on the day group remain. The drag offset is skipped under `prefers-reduced-motion`; vertical scrolling is untouched (`touch-action: pan-y`) and the container clips horizontal overflow.
- **Filters.** Rule kept: at a selected time show the session active at that time, otherwise only later sessions; earlier sessions and cancelled sessions never appear in a time-filtered result. The rules live in `lib/schedule-view.ts` with unit tests.

### Tests added

- `day-change-chambers.test.ts`, `schedule-view.test.ts` (filter combinations, IST rollover, selection) and regular-hours cases in `doctor-schedule.test.ts`.
- pgTAP: `regular_hours_source_of_truth.test.sql` (before / within / after a window, date rollover without writes, hidden chamber/doctor, cache bounds).

### Not yet verified

- The pgTAP suite and database CI were not run where these changes were authored (no local Supabase stack).
- Authenticated end-to-end QA on a Vercel preview with a test doctor account is still required (see the issue checklist).

## Remaining follow-up

- Later: doctor-owned chamber photo upload and interactive map/location picking. These remain explicitly out of scope until storage and location contracts are ready.

## Verification

Run database pgTAP, app CI, typecheck, i18n validation and the Vercel preview build. Authenticated doctor and patient QA is still needed on mobile and desktop before production rollout.
