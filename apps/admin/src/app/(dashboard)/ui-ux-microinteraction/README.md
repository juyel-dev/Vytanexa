# Admin Shell 2.0 — visual prototype

This route is an isolated design review surface for the Vytanexa Admin navigation redesign.

## Open the preview

After signing in to the Admin app, visit:

`/ui-ux-microinteraction`

## What to review

- Navy sidebar, active navigation treatment, spacing, icon rhythm and section hierarchy.
- Expanded, compact and expand-on-hover sidebar modes.
- Single account identity in the TopBar.
- Context-aware breadcrumb and command search (`Ctrl/⌘ + K`).
- Notification and account popovers, including outside-click and Escape dismissal.
- Responsive navigation at tablet and mobile widths.
- Reduced-motion preference.

## Constraints

- The prototype uses the real `NAV_GROUPS`, Bengali translation keys and role visibility rules.
- Page selection is simulated inside the preview; it does not navigate to or mutate production data.
- Notification content and dashboard figures are illustrative.
- Sign out is disabled inside the preview.
- Existing production Sidebar, TopBar, auth, permissions and database behaviour are untouched.

This route is for visual approval only. Do not merge as the final shell implementation without design review and a separate production integration pass.
