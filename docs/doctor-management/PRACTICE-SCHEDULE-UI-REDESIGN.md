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

- Doctor-side chamber photo upload (the existing upload workflow is Admin-only).
- Interactive map pin picker (manual Google Maps link remains available).
- Practice location reordering.
- One-day cancellations, time changes and extra sessions in the Doctor UI. The database supports exception records and a draft sheet exists, but public/patient-facing schedule reads still use the recurring chamber schedule. Enabling doctor controls before public availability resolves those exceptions would show patients an incorrect schedule.

## Product rules retained

- Each chamber is saved independently; recurring sessions reference a saved chamber.
- One doctor cannot have overlapping recurring sessions across any of their chambers.
- Date-only schedule view shows the day's full itinerary. Chamber and time filters narrow the visible result.
- A time filter shows the active session at that time, or only later sessions when none is active.
- Past sessions remain visible in a subdued completed style.
- A single chamber remains the default automatically; with multiple chambers, the doctor chooses the default explicitly.

## Next PR

- Implement one effective schedule resolver for public doctor profiles, search/availability surfaces and patient appointment requests. It must combine weekly sessions with date-specific cancel/add/change exceptions in IST.
- Add regression tests proving that the same effective schedule is used by every patient-facing entry point.
- Only then enable one-day cancellation/change/add controls in Doctor Mode.
- Revisit chamber photo upload and map/location support after storage ownership and location-data contracts are verified.
