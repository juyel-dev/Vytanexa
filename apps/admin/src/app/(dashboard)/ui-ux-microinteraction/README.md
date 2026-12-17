# Admin Shell 2.0

The Admin navigation redesign is now integrated into the authenticated dashboard layout.

## Components

- `components/layout/AdminShellContext.tsx`: shared responsive navigation state.
- `components/layout/Sidebar.tsx`: role-filtered navigation, three display modes, mobile drawer.
- `components/layout/TopBar.tsx`: route-aware breadcrumbs, route command palette, live moderation attention popover, single account menu.
- `components/layout/AdminShell.module.css`: shell surfaces, layout, responsive states and motion.
- `components/layout/nav-icons.ts`: shared Lucide icon map.
- `lib/nav-config.ts`: existing hrefs, role visibility and label keys retained; emoji metadata replaced with icon keys.

## Interaction behaviour

- Sidebar modes: expanded, compact and expand-on-hover. The selected mode is stored in local storage.
- Hover expansion remains open while either the pointer or keyboard focus is inside the sidebar.
- Mobile navigation opens from the TopBar menu control and closes after route selection, backdrop click or Escape.
- Command palette: click the page-search control or use `Ctrl/⌘ + K`; filter route names, use arrow keys, Enter and Escape.
- Notification/attention count is derived from the existing moderation counts query; each row links to its real moderation route.
- Account menu has one persistent identity surface in the TopBar. Sign out calls the existing POST route and only navigates after a successful response.
- Reduced-motion preferences are respected.

## Integrity

Navigation hrefs, role gates, dashboard session resolution, service-role moderation counts, Supabase sign-out endpoint, and page contents are not redefined by the visual shell.

`/ui-ux-microinteraction` is retained as a backwards-compatible redirect to the main Admin dashboard.
