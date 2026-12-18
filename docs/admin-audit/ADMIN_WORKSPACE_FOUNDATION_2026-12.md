# Admin Workspace Foundation — Phase 0 / Phase 1

**Date:** 18 December 2026  
**Repository:** `juyel-dev/Vytanexa`  
**Baseline:** `main` @ `0d7638418c97a442a2ce74d27a238769450e6e18`  
**Implementation branch:** `redesign/admin-workspace-foundation`  
**Status:** Phase 1 foundation in review; not merged

## Scope

This PR implements the first checkpoint from the accepted Admin redesign blueprint. It is intentionally limited to the Admin shell, the dashboard, and the first Doctors quick-view interaction. It does not migrate all Admin pages.

## Design decisions applied

- One brand mark in the primary rail. The account identity appears once, in the top bar.
- Six real primary work areas: Overview, Directory, Moderation, Content, Business and Control.
- A contextual second navigation panel groups actual Vytanexa routes. No fake tenant, project, branch or environment selector.
- Bengali-first navigation labels. Product/technical terms are kept where they are already established.
- Lucide outline icons instead of emoji navigation.
- Route-aware top-bar context.
- Ctrl/⌘+K opens a real route command palette. It only searches currently available routes; it does not pretend to search database records.
- The Bell opens a live attention summary based on real queue counts. A failed count is unavailable, not zero.
- One account control and the existing POST sign-out endpoint.
- Optional right inspector is available as a shared pattern and is used for an explicit quick-view action in the Doctors table.
- Desktop shell uses a 64px rail, 248px contextual panel and 60px top bar. The contextual panel becomes a drawer at narrower widths; the inspector becomes an overlay.
- Reduced-motion preference is respected.

## Phase 1 files / behaviour

- `nav-config.ts`: route-aware Admin areas, contextual groups, item icons and role-filtered visibility.
- `AdminShell.tsx` / `AdminShell.module.css`: shell, rail, contextual panel, topbar, command palette, attention popover, account menu, optional inspector and responsive behaviour.
- `messages/bn/nav.json`: Bengali-first navigation and shell copy.
- `globals.css` / Tailwind admin extensions: warm neutral canvas, semantic surfaces, typography and 48px standard compact row token.
- `moderation-counts.ts`: expanded to one shared, request-cached attention-count query for doctor review queues, moderation queues and new patient leads. Errors return null.
- `admin-badge-count.ts`: preserves successful zero and represents failed/missing values as unavailable; unit tests cover both.
- Dashboard: shows grouped real queue counts for doctor operations, moderation and patient enquiries.
- Doctors list: adds an explicit “দ্রুত তথ্য” action that opens the optional inspector. Bulk selection remains independent.
- Moderation shell: bulk-action bar is no longer offset with a hard-coded 240px viewport coordinate.
- `ADMIN_ROUTE_METHOD_MATRIX_2026-12-18.md`: exact route-file / exported-method inventory and security-review follow-ups.

## Current access behaviour

The UI uses the existing server-side role model. It does not grant new moderator/editor permissions.

A discrepancy remains: `ROLE_DEFAULTS` advertises moderation capability for the Moderator role, while the existing moderation Server Components require `admin`. This must be addressed through an explicit permission-policy decision, not by silently broadening access inside the UI redesign.

## Exclusions

- No database migration or schema change.
- No mutation to existing API contracts.
- No merge of PR #311.
- No bulk migration of all 45 dashboard page files.
- No fabricated notification records or unread count.
- No command palette database search yet.
- No full editor/inspector rewrite of Articles or Custom Pages.
- No authentication or permission-policy rewrite.

## QA still required

This source commit must pass CI first. Before visual acceptance:
- test the preview at 1440px, 1280px, 1024px, 768px and phone widths;
- inspect Dashboard, Doctors and a Moderation queue in an authenticated session;
- verify rail, contextual drawer, account popover, attention counts and command palette using keyboard and pointer;
- test inspector, Doctors actions, bulk selection and page navigation;
- verify Bengali rendering with actual loaded font files in a browser;
- check contrast pairs, focus visibility, dialog focus containment/restoration and reduced-motion behaviour;
- test the four role classes and all route guards before any permission change.

The code is not approved for production merge until the user reviews this visual checkpoint and the QA evidence is attached.
