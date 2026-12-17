# Admin Shell 2.0

The Admin navigation redesign is integrated into the authenticated dashboard layout.

## Brand and page context

- The Sidebar brand block is the only persistent Vytanexa identity: `vytanexa` with the caption `অ্যাডমিন প্যানেল`.
- The duplicate `Vytanexa Admin / ADMIN WORKSPACE` block is removed.
- TopBar shows only the current page or its section-to-page breadcrumb; it does not repeat the brand.
- The Dashboard page no longer repeats `VYTANEXA · ADMIN WORKSPACE`.

## Navigation

- Existing `NAV_GROUPS`, hrefs, Bengali label keys, and role visibility remain the source of truth.
- Multi-item navigation groups can be expanded/collapsed independently.
- Expanded group choices persist in local storage.
- The current route's group opens automatically when entering a route.
- The single-item Dashboard entry is always visible.
- Compact and collapsed-hover rails continue to expose every route icon, even when the expanded Sidebar has groups collapsed.
- God Mode remains visually distinct.
- Sidebar modes: Expanded, Collapsed, and Expand on hover; the selected mode is stored locally.
- Hover expansion respects pointer and keyboard focus.
- Mobile navigation closes after route selection, backdrop click, or Escape.

## TopBar and controls

- TopBar contains the current page breadcrumb, route-only command search (`Ctrl/⌘ + K`), moderation attention counts, and one account menu.
- Notification counts come from the existing moderation-count query.
- Sign out uses the existing server endpoint; navigation happens only after success.
- The Sidebar footer uses the `PanelLeft` icon to open its three-mode control popover.

## Integrity

Navigation routes, role gates, session verification, moderation count queries, audit queries, sign-out endpoint, and page permissions are not changed.

No database migration or schema change.
`/ui-ux-microinteraction` remains a backwards-compatible redirect to the Admin dashboard.
