# Doctor Practice & Schedule UI — Preview 1

Status: UI-first preview. This PR changes the Doctor Mode presentation and keeps working database actions wired where they already exist. It does not claim that every planned capability is implemented.

## Screens in this preview

- Chamber home: location-first cards, visibility/default labels, fee and weekly-hours summaries, clearer empty state and entry points.
- Add/Edit chamber: grouped location/contact/profile sections, searchable area selection, map-link field, persistent save actions and clearer default/public visibility.
- Weekly sessions: day-first planner; every weekday shows all sessions in time order, with add/edit/delete actions.
- Daily schedule: Monday-first stable week strip, direct date selection, one-day horizontal snap viewport, chamber filter and time-based availability filtering.

## Explicitly Coming Soon

These controls are visible but non-interactive in this preview:

- Doctor-side chamber photo upload (existing storage workflow is Admin-only).
- Interactive map pin picker (the existing manual Google Maps link remains available).
- Reordering practice locations.
- Bulk apply a session to multiple weekdays in one action.

## Product rules retained

- A single chamber is automatically the default; the default selector is only shown when there are multiple chambers.
- Public visibility is separate from the doctor profile's overall visibility.
- Each saved chamber remains independent; weekly sessions reference a saved chamber.
- A date-only daily view shows the day's full itinerary. A chamber filter narrows it to one location. A time filter shows the active session at that time, or only later sessions when none is active.
- Past sessions remain visible in a subdued completed style.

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

- PR 2: atomic multi-day weekly-session entry and related workflow hardening.
- Later: doctor-owned chamber photo upload and interactive map/location picking. These remain explicitly out of scope until storage and location contracts are ready.

## Verification

Run database pgTAP, app CI, typecheck, i18n validation and the Vercel preview build. Authenticated doctor and patient QA is still needed on mobile and desktop before production rollout.
