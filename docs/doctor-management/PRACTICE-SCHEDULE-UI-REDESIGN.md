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
- One-day schedule changes/cancellations in the Doctor UI. The backend exception records exist, but patient-facing availability/status does not yet resolve those exceptions consistently.

## Product rules retained

- A single chamber is automatically the default; the default selector is only shown when there are multiple chambers.
- Public visibility is separate from the doctor profile's overall visibility.
- Each saved chamber remains independent; weekly sessions reference a saved chamber.
- A date-only daily view shows the day's full itinerary. A chamber filter narrows it to one location. A time filter shows the active session at that time, or only later sessions when none is active.
- Past sessions remain visible in a subdued completed style.

## Next PRs

- PR 2: workflow and scheduling interaction hardening, including atomic multi-day operations where supported, date-specific exception editing and robust filters/navigation.
- PR 3: patient-facing effective schedule/status resolution, doctor-owned chamber photo workflow and map/location capability where the data and security contracts support it; add regression coverage and close remaining operational gaps.

## Verification still required

This PR needs the web typecheck, i18n check, web tests, production build and authenticated preview QA at mobile and desktop widths before merge.
