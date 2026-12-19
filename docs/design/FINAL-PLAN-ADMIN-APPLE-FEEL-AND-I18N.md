# Vytanexa: Final Plan for Admin "Apple Feel" and 12-Language i18n

Status: **FINAL, canonical.** Implementation has not started. Date: 2026-12-10.
**Amended 2026-12-18** by [`ADMIN-MASTER-PLAN-RECONCILED-2026-12-18.md`](ADMIN-MASTER-PLAN-RECONCILED-2026-12-18.md) (owner-approved): the two-panel workspace shell (A1–A13) and the incremental translation fallback (A14). Where that amendment conflicts with this document, the amendment wins; everything else stands.
This file is written in parts (Part 0 to Part 11). Nothing here changes application code.

## Part 0. About this document

### 0.1 Purpose
1. One source of truth for the admin redesign and the multi-language work.
2. Every decision is numbered (D1, D2, ...) so issues and PRs can cite it.
3. Every claim says where it comes from, so nothing is accepted on trust.

### 0.2 Inputs that were merged
1. Claude audit and plan: PR #229 (`ADMIN-APPLE-FEEL-AUDIT-AND-PLAN.md`, screenshots, visual harness).
2. Claude i18n research: PR #231 (`I18N-12-INDIAN-LOCALES-PLAN.md`, copied unchanged into this branch).
3. ChatGPT 6.2 report A: "Apple Feel: Complete Design Research".
4. ChatGPT 6.2 report B: "i18n Architecture Research and Proposed Plan".
5. ChatGPT 6.2 report C: deep source audit (45 routes, 82 API routes, backend, database, docs).

### 0.3 Evidence tags used in this file
1. **[V]** Verified by Claude in the repository, in a real browser render, or by running code.
2. **[C]** Claimed by the ChatGPT reports; **not** independently verified by Claude. Treat as "to confirm during implementation".
3. **[R]** Recommendation or judgement (a decision, not a fact).

### 0.4 Order of principles (applies to every decision)
1. Correctness first.
2. Then consistency.
3. Then usability and speed for operators.
4. Then visual refinement.
5. Then delight.

### 0.5 Parts
1. Part 1: Final decisions (D1 to D43).
2. Part 2: Verified current state.
3. Part 3: Design system specification.
4. Part 4: Components and patterns.
5. Part 5: Shell, navigation, permissions.
6. Part 6: Page-family plans (all 45 routes).
7. Part 7: i18n final architecture.
8. Part 8: Backend, database, security, trust.
9. Part 9: Roadmap and work items.
10. Part 10: Quality gates and tooling.
11. Part 11: Risks, owner confirmations, limits, source map, change log.

### 0.6 Status of older documents after this one is merged
1. `docs/design/ADMIN-APPLE-FEEL-AUDIT-AND-PLAN.md` (PR #229): evidence and history; where it conflicts with this file, this file wins (conflicts listed in 11.5).
2. `docs/design/I18N-12-INDIAN-LOCALES-PLAN.md` (PR #231): research detail; decisions D26 to D34 here override it where they differ (11.5).
3. `I18N-ARCHITECTURE.md`, `ADMIN-I18N-PLAN.md`, `ADMIN-PANEL-SPEC.md` (density), `DEEPDIVE-REFACTOR-PLAN.md`, `docs/admin-audit/ADMIN_AUDIT_2026-12.md`: historical; add a "superseded by" banner (work item P0-5).

## Part 1. Final decisions

### 1.1 Scope and principles
- **D1** Goal: a premium, consistent, fast and trustworthy admin. "Apple feel" means Apple's clarity, craft and consistency, not a copy of Apple's UI. [R]
- **D2** Supported devices: desktop and tablet, minimum width 768px. Phones are not designed for. But below 768px the app must never be blocked or clipped: the sidebar becomes an overlay and a dismissible notice appears. Reason: at 400% browser zoom a 1280px screen is 320 CSS px wide (WCAG reflow), so a hard "unsupported" block would lock out low-vision users. This reconciles three earlier statements (owner: no phone; PR #229: no horizontal scroll at 390px; original spec: unsupported notice). [R]
- **D3** Shared brand, separate admin experience: admin keeps its own density, surfaces and navigation (from `ADMIN-PANEL-SPEC.md`). [V]
- **D4** Density: **Comfortable by default** (controls 44px, rows 56px) with a per-user **Compact** switch (controls 32px, rows 40px). No pointer control is ever below 32px high. 44px is a comfort target for touch; WCAG 2.2 AA only requires 24x24 CSS px, so 44px is never described as an AA rule. [R]
- **D5** Dark mode is **required**, built in Phase 1, not optional. Default follows the system; user can choose Light, Dark or System; the choice is saved; no flash on load. (Fixes the conflict in PR #229 where Phase 6 called it optional.) [R]
- **D6** Keep what already works: server-side pagination, `requireRoleApi`, `admin-read` failure handling, HTML sanitization, audit logging, agent approvals, the DataTable shell with bespoke cells. The work is to unify, not to rebuild. [V]

### 1.2 Visual system
- **D7** Fonts: self-hosted through `next/font`. Plus Jakarta Sans for Latin; one Noto family per script for the other languages; only the active locale's font is used; only the default font is preloaded. [R]
- **D8** Colour has two layers: a **palette** (complete scales) and **semantic roles** (surface, text, border, accent, success, warning, danger). Components use only roles. Admin semantic tokens live in an admin scope so the public Theme Editor can never change admin contrast, focus ring or danger colours. [R]
- **D9** Contrast: normal text at least 4.5:1, large text 3:1, UI boundaries and focus indicators 3:1. A build/test check fails on any colour class whose shade does not exist. [R]
- **D10** Type scale (admin): page title 24px, section heading 18px, body 15px, dense table text 14px, helper and metadata at least 13px, IDs and codes 13px monospace. No 12px content text. No uppercase or letter-spacing on Indic scripts. This replaces the 17/15/13 scale in PR #229 (too coarse for tables). [R]
- **D11** Geometry: 4px grid (4, 8, 12, 16, 24, 32, 40, 48). Radii: 8px controls, 12px cards, 16px dialogs and sheets, pill for badges. 1px borders. [R]
- **D12** Elevation: three levels only (flat, raised, overlay). Translucency may be tried on sidebar and top bar only; tables, forms and editors stay on solid surfaces. [R]
- **D13** Motion: hover 100-140ms, state change 120-180ms, menu or popover 160-220ms, dialog 200-260ms, sheet 240-320ms. Reduced-motion is honoured everywhere, including smooth scrolling. No press-scale on controls in data views (pressed state is a background step); no entrance animation on table rows; focus rings are never animated away. (Replaces the "press scale .98" idea in PR #229.) [R]
- **D14** Icons: Lucide only (1.75 stroke, 16 or 20px). No emoji as UI. Only direction-implying icons mirror in RTL. [R]

### 1.3 Components and patterns
- **D15** Three layers: tokens, primitives, patterns. For behaviour-heavy primitives use **Radix Primitives** (Dialog and AlertDialog, DropdownMenu, Select, Popover, Tooltip, Tabs) with our own Tailwind styling. Native `button`, `input`, `checkbox` stay native. React Aria is not mixed in. Radix is not a dependency today, so adding it is a deliberate decision. [R]
- **D16** One accessible Dialog foundation replaces the hand-made overlays (13 components use `fixed inset-0`). First classify each as dialog, menu, side panel or confirmation, then migrate. [V for count, R for plan]
- **D17** DataTable v2 keeps the generic shell with bespoke cells and adds: `scope="col"`, `aria-sort`, sticky header, a single pagination component, row actions reachable by keyboard and touch (never hover-only), column visibility, and a bulk bar positioned from the real sidebar width. [R]
- **D18** Distinct workflow patterns, not one generic CRUD: Review Workspace (doctor claims, listings, photos, revisions), Moderation Queue, List Manager, Form Section, Nested Repeatable Form (chambers), Detail Sheet, Dashboard. [R]
- **D19** Save-state model for every editor: Saved, Saving, Failed with Retry, Unsaved changes; autosave must check the HTTP result; leaving with unsaved changes is guarded. [R]
- **D20** Data-state model: loading (skeleton shaped like the content), empty (with next action), no results, error (with retry), stale, conflict, offline. A failed query is never shown as zero or "all done". [R]
- **D21** Optimistic update and Undo only for reversible actions. Never for verification, suspension, deletion or configuration. [R]

### 1.4 Shell, navigation, permissions
- **D22** Sidebar v2: all 45 routes kept, regrouped into 6 logical groups, Lucide icons, collapsible groups, collapse state persisted per user, `aria-expanded` and `aria-controls` on the collapse control, 64px icon rail at 768-1023px, collapse button at least 32px. [R]
- **D23** TopBar: real breadcrumb and title from the nav model. Search and notification buttons are disabled or removed until they work. A command palette comes after the shell is stable. [R]
- **D24** One **capability model** drives nav visibility, page guard, button visibility, mutation API guard and the per-user `permissions` overrides. A page a role can open must be a page whose main action it can perform. [R]
- **D25** The sticky bulk-action bar and any other element that depends on the sidebar width reads a shared CSS variable, not the literal 240px. [R]

### 1.5 Internationalisation
- **D26** Both apps default to **`en-IN`**. Twelve locales: `en-IN, hi-IN, bn-IN, mr-IN, te-IN, ta-IN, gu-IN, kn-IN, ml-IN, pa-IN, or-IN, ur-IN`. The **full BCP 47 tag is the single locale identifier** everywhere (UI state, URL, cookie, `hreflang`, `preferred_language`). This adopts the ChatGPT proposal and replaces the short-code (`/hi`) idea in PR #231. [R]
- **D27** Routing: **web** uses `next-intl` with `localePrefix: 'as-needed'` (`/` is English, `/hi-IN/...`, `/ur-IN/...`). **Admin stays cookie-based with no URL prefix.** This is the one deliberate difference from the ChatGPT proposal, which also prefixes admin URLs. Reason: admin is authenticated (no SEO value), and prefixing would touch 45 pages, 82 API routes, the auth middleware and the agent endpoints for no user benefit. Both apps share one facade, one locale registry and one switcher component. [R]
- **D28** Database content (`*_translations` JSONB, about 45 columns in 10 tables) keeps **language-only keys** (`bn`, `en`, `hi`, then `mr`, `ta`, ...). A function maps a locale to its key (`hi-IN` to `hi`). No mass rewrite; old keys keep working; fallback is `locale -> en`. [R]
- **D29** `users.preferred_language` stores the full tag. Old `bn`, `en`, `hi` values are migrated to `bn-IN`, `en-IN`, `hi-IN`. The SQL function `user_lang()` is rewritten to take the language part and fall back to `en` (today it returns only `bn`, `hi` or `en`, so new locales would silently get English notifications). Doctor "languages spoken" fields stay separate from UI locale. [V for the function, R for the fix]
- **D30** Formatting is pinned to `en-IN` grouping (lakh/crore) with Latin digits by default and an optional native-digit setting; our own K/L/Cr compact formatter; display timezone `Asia/Kolkata`. [V, measured in PR #231]
- **D31** RTL (Urdu): `<html dir>` from the locale registry, Tailwind logical utilities, mirrored direction icons, `<bdi>` isolation for phone numbers, emails and Latin names, Urdu font with generous line-height, mirrored sidebar, toast and dropdown placement. [R]
- **D32** Switcher: navbar dropdown on web, user menu or top bar on admin; endonyms; only `live` locales listed; first visit gets a suggestion banner from `Accept-Language`, never a forced redirect. Precedence: URL, then signed-in preference, then cookie, then suggestion, then `en-IN`. [R]
- **D33** Translation operations: the owner translates with ChatGPT; engineering provides export, prompt, import validator, glossary and coverage gates. Medical, emergency, legal and consent text requires human review before a locale is `live`; unreviewed machine translation is `noindex`. [R]
- **D34** Version policy: build on `next-intl` 3.26 and Next 14 now; the framework upgrade is a separate project. The ChatGPT note about a newer `next-intl` release is [C] and unverified. [R]

### 1.6 Backend, trust and process
- **D35** User-facing errors are generic with a reference ID; details stay in server logs. Raw `error.message` is currently shown in 13 UI places and returned by 63 API places. [V for counts, R for fix]
- **D36** Audit policy: best-effort audit for low-risk changes; **fail-closed (mutation and audit succeed together)** for doctor verification, suspension, deletion, role changes and sensitive configuration. Needs owner confirmation (11.3). [R]
- **D37** Generated database types are regenerated after every migration and checked in CI; the `as never` RPC workaround is removed. [V for drift, R for CI]
- **D38** Analytics day buckets use `Asia/Kolkata`, not UTC; charts have a text summary; CSV export is accessible. [V for UTC, R for fix]
- **D39** New admin feature: a queue for `data_export_requests` (table exists, no admin screen). [V]
- **D40** High-impact feature flags (login providers, blood service, user-facing features) ask for confirmation with the impact stated. [C]
- **D41** One canonical plan (this file); older plans get a "superseded by" banner; stale code comments are corrected. [R]
- **D42** The visual harness must be made reliable (fixture filtering, failure exit codes, readiness waits) before it is used as a quality gate. [V, defects found in Claude's own PR #229 tooling]
- **D43** Every PR: one concern, about 400 changed lines at most, before and after screenshots from the harness, `npm test`, `npx tsc --noEmit`, `npm run i18n:check`, and no behaviour change unless the PR says so. [R]

## Part 2. Verified current state (what is true today)

### 2.1 Size and stack
1. [V] 45 dashboard pages, 82 API routes, 125 TSX files in `apps/admin/src` (the ChatGPT count of 358 files includes `.ts`).
2. [V] Installed: Next 14.2.35, React 18.3.1, TypeScript 5.9.3, Tailwind 3.4.19, `next-intl` ^3.26.5 in both apps and in `packages/i18n`. (ChatGPT quoted Next 14.2.15; that matches the declared range, not the installed version.)
3. [V] Radix is not installed.

### 2.2 Foundations
1. [V] No web font loads on any admin page (measured in Chromium: `document.fonts` loaded list is empty). `globals.css` names "Plus Jakarta Sans" only. The web app loads fonts with `next/font`; admin does not.
2. [V] Colour scales are incomplete: `brand` 50/500/600/700, `life` 50/600/700, `emergency` 50/500/600. 244 of 1,999 colour utilities (12%) use shades that do not exist, in 65 files. Worst: `ring-brand-100` x121 (every focus ring), `text-emergency-700` x46, `border-emergency-200` x21, `bg-life-100`/`bg-brand-100`/`bg-emergency-100` x23. Confirmed with a real Tailwind build: no CSS is produced for them.
3. [V] `StatusBadge` uses `accent-700`, `accent-200`, `life-200`, `emergency-700`, none of which exist.
4. [V] Contrast from token values: `neutral-400` on canvas 2.33:1, sidebar group label 2.54:1, `life-600` text on white 2.84:1 and white on `life-600` 2.84:1, `accent-500` on white 2.15:1, `neutral-500` on canvas 4.43:1 (all below AA); `brand-600` on white 6.56:1 and `emergency-600` on white 4.83:1 pass.
5. [V] Motion: 14 `transition` uses, one duration (200ms), no `motion-reduce` anywhere; `scroll-behavior: smooth` is set without a reduced-motion rule.
6. [V] Typography in use: 104 hard-coded `text-[Npx]`; secondary text is 12px (62 text nodes on `/hospitals`).
7. [V] Depth: at most one distinct shadow per rendered page; sidebar and top bar are opaque.
8. [V] Radii mix 4, 12, 16, 20 and pill.

### 2.3 Shell and navigation
1. [V] `TopBar` always shows the "dashboardHome" breadcrumb (seen on dashboard, categories, hospitals, symptoms, settings). Search and Bell buttons look active but have no action.
2. [V] `NAV_GROUPS` has 7 groups; the comment says 6. 35 items use emoji icons while 32 files import Lucide. Four menu labels are Latin-only in a Bengali menu. The group label and its first item can both read "ড্যাশবোর্ড".
3. [V] Sidebar collapse state is `useState` only (lost on reload); the collapse button is 24x24px with no `aria-expanded` or `aria-controls`. Widths 64 and 240 are literals.
4. [V] `ModerationShell` bulk bar uses `sm:left-[240px]`, which is wrong when the sidebar is collapsed to 64px.
5. [V] At 390px the 240px sidebar leaves about 150px for content (out of scope for design, but it must not clip, see D2). Tablet widths (768-1023) were not rendered.
6. [V] Dashboard home with one attention card, two stat cards and empty activity leaves large unused space; labels mix Bengali and English.

### 2.4 Components and accessibility
1. [V] Only 5 shared UI components (`AdminPagination`, `ConfirmDialog`, `DataTable`, `StatusBadge`, `Toast`) against 245 raw `<button>`, 225 `<input>`, 46 `<select>`, 21 `<textarea>`; 31 distinct primary-button class strings.
2. [V] 13 components build their own overlay with `fixed inset-0`; only 3 have `role="dialog"` (`ConfirmDialog`, `SymptomModal`, `TestCatalogManager`). The category modal has none.
3. [V] `ConfirmDialog` moves focus in on open and closes on Escape; it has no focus trap, no focus return to the trigger and no `aria-describedby`.
4. [V] `DataTable` has no `scope="col"` and no `aria-sort`. It has its own pagination while `AdminPagination` is used in 10 other files (DataTable is used in 9).
5. [V] 120 `outline-none` against 8 `focus-visible`; the default browser outline is what keyboard users see.
6. [V] On `/hospitals`: 12 icon-only controls without an accessible name and 4 unlabeled inputs.
7. [V] Moderation queues use 32px actions (`h-8`) in Reviews, Questions and Reports, but 44px in Answers.
8. [V] Reorder buttons in `HomepageControl` and `MenuManager` are 24x24px with no label.
9. [V] `Toast` is `aria-live="polite"` and positioned with `right-4` (physical, so wrong for RTL).
10. [V] `DoctorForm` has no `aria-expanded`, `aria-controls` or `aria-label` anywhere.
11. [V] `ChamberEditor` keys rows by array index (`key={idx}`), which can mix up state when a row is removed or reordered.
12. [V] `FeatureFlags` toggles immediately with no confirmation.
13. [V] Page builder: "preview" opens the real public page with `?preview=true`; the in-editor mini preview is simplified. (The ChatGPT claim that preview is not a real render is only partly true.)

### 2.5 Data trust and saving
1. [V] Autosave in `ArticleForm` and `PageBuilder` does not check the HTTP result of its 30-second PATCH; a failed autosave leaves the UI looking saved.
2. [V] Raw `error.message` is shown in 13 UI places and returned in 63 API places.
3. [V] `admin-read` correctly turns read failures into errors (not empty lists); keep and extend it.
4. [V] Analytics are grouped by UTC day in `admin_analytics_summary`.

### 2.6 Permissions
1. [V] `auth-verify.ts` honours per-user overrides in `admin_users.permissions` (`<permission>_access`), but `roleAllows()` and the sidebar only read role defaults, so a granted user may not see the menu item.
2. [V] 11 pages call `requireAdmin()` (any active admin) while 35 call `requireRole(...)`; some pages open for roles whose mutation API returns 403.
3. [V] `ArticleForm` has `const isEditor = false` hard-coded, so the documented "editor can draft but not publish" workflow does not exist.

### 2.7 i18n
1. [V] Web: `bn`, `en`, `hi`, default `en`, cookie-based, no URL locale. Admin: `bn` only, default `bn`, 5 message namespaces, `useT` in 3 files, about 1,290 hard-coded Bengali literals in 186 files, 88 files with interpolation.
2. [V] `SettingsForm` offers only `['bn','en','hi']`.
3. [V] `users.preferred_language` exists. `user_lang()` returns the value only for `bn` or `hi`, otherwise `en`.
4. [V] Formatting by language tag gives wrong lakh/crore grouping in 5 of 12 locales (measured; see PR #231 section 2).

### 2.8 Backend and database
1. [V] Migration `20261209100000_data_export_requests.sql` and a web API route exist; there is no admin screen for the table.
2. [V] `packages/database/types.ts` has neither `data_export_requests` nor the `admin_analytics_summary` RPC; the analytics page and agent route use `as never`.
3. [V] Admin analytics chart accessibility and CSV export were not inspected.

### 2.9 Documentation drift
1. [V] `nav-config.ts` says 6 groups (7 exist).
2. [V] `(dashboard)/loading.tsx` and `error.tsx` mention "33 dashboard routes" (45 exist).
3. [V] `design-tokens.js` comment says the admin Theme Editor changes colours at runtime; the current `ThemeEditor` and `app_settings.theme_colors` need re-checking against that comment.
4. [V] `ADMIN-PANEL-SPEC.md` still describes compact density as the default for large lists; the owner decision is Comfortable.

### 2.10 What is good and stays
1. [V] Role-aware navigation from one config; `requireRoleApi` with tests that forbid redirect-style guards in API handlers.
2. [V] Server-side pagination and `AdminPagination` (44px targets).
3. [V] Audit logging with before and after and redaction; sanitization with an allowlist; Zod validation and body-size limits.
4. [V] Old audit items AUD-01 to AUD-06 are fixed in code (`requireRoleApi`, Symptoms manager, pagination, read-failure handling, test-catalog edit, SQL analytics aggregation).
5. [V] The category modal and the doctor review managers are the strongest existing surfaces.

### 2.11 ChatGPT claims not independently verified [C]
1. [C] `Toast` dismiss text and `AdminPagination` labels are Bengali-only (likely, since admin copy is hard-coded Bengali).
2. [C] `DataTable` internal pagination uses small controls.
3. [C] Several moderation controls and `PageBuilder` block count (12 block types).
4. [C] Current `ThemeEditor` only edits logo and favicon.
5. [C] Latest `next-intl` release number (4.17.1) and its compatibility with Next 14.
6. [C] Contents and accuracy of `docs/admin-audit/ADMIN_AUDIT_2026-12.md` statuses (they match what Claude saw for requireRoleApi, Symptoms, analytics RPC, test catalog).

### 2.12 Visual evidence
1. Seven real renders (local Chromium, mock data) are in `docs/design/admin-audit/`: dashboard, categories, category modal, hospitals, symptoms, settings, hospitals at 390px.
2. PR #229 said "10 real screens"; ten were rendered, seven were committed. This file uses the seven that exist.

## Part 3. Design system specification

### 3.1 Token architecture
1. Layer 1, **palette**: complete scales (50 to 900) for `brand`, `life` (success), `accent` (warning), `emergency` (danger) and `neutral`. Added to the shared preset **additively** so `apps/web` only gains classes it does not use.
2. Layer 2, **semantic roles** as CSS variables with a light and a dark value: `canvas`, `surface`, `surface-raised`, `surface-sunken`, `text-1`, `text-2`, `text-3`, `border`, `border-control`, `accent`, `accent-hover`, `accent-subtle`, `on-accent`, `success`, `warning`, `danger` (each with a foreground and a subtle background), `focus-ring`, `overlay-scrim`.
3. Components use **roles only**, never raw palette classes (enforced by the check in 3.9).
4. Admin roles live in an admin scope (`[data-app="admin"]` or admin root class). The public Theme Editor (`app_settings.theme_colors`) must not feed admin roles. Work item F2-b re-checks that nothing in admin reads those runtime colours.
5. Theme is set with `data-theme` on `<html>`; `color-scheme` is set to match; a tiny inline script sets the theme before first paint (no flash); choices: System (default), Light, Dark; stored per user.
6. Density is set with `data-density="comfortable|compact"` and changes control height, row height and padding through variables only.

### 3.2 Starting colour values (all pairs below were computed, not guessed)
Light theme:
1. `canvas #F5F6F8`, `surface #FFFFFF`, `surface-sunken #EDEFF3`.
2. `text-1 #111827` (17.7:1 on surface), `text-2 #4B5563` (7.6:1), `text-3 #5B6472` (6.0:1 on surface, 5.5:1 on canvas).
3. `border-control #8A92A0` (3.13:1 on surface, meets the 3:1 UI rule); decorative separators may be lighter (`#E5E7EB`).
4. `accent #1756C8` (white on it 6.56:1), `accent-hover #1245A8` (8.6:1), `accent-subtle` background `#EEF4FF` with foreground `#1245A8` (7.8:1).
5. Success foreground `#0B7A52` on `#E8FBF3` (5.0:1) and on white (5.4:1).
6. Warning foreground `#8A4B05` on `#FFF6DB` (6.3:1). The old amber `#F59E0B` is never used for text (2.15:1).
7. Danger foreground `#C81E1E` on `#FEF2F2` (5.2:1), on white (5.7:1); white on danger (5.7:1).
8. Focus ring `#1756C8`: 6.6:1 on surface, 6.1:1 on canvas.

Dark theme:
1. `canvas #0B0F14`, `surface #12171E`, `surface-raised #1A212B`.
2. `text-1 #F3F4F6` (16.4:1 on surface), `text-2 #C3C9D4` (10.8:1), `text-3 #9AA3B2` (7.1:1 on surface, 6.4:1 on raised).
3. `border-control #6B7586` (3.87:1 on surface).
4. `accent #6EA2FF` (7.1:1 on surface); text on accent `#08162E` (7.1:1).
5. Success `#4ADE9B` on `#0F2A20` (8.9:1); warning `#FBBF24` on `#2B2208` (9.4:1); danger `#FF8A8A` on `#2E1315` (7.6:1), on surface (7.9:1).
6. Focus ring `#8DB6FF` (8.8:1 on surface, 7.9:1 on raised).
7. Dark elevation uses lighter surfaces (`surface` to `surface-raised`), not heavier shadows.

These are starting values. They must be re-checked in the rendered pages (opacity, overlays, hover states) with computed colours before they are frozen.

### 3.3 Colour rules
1. Primary blue only for the main action, the active navigation item, links and focus.
2. Success, warning, danger mean the same thing on every screen.
3. Secondary text is never lighter than `text-3`.
4. A status badge always has a text label (and an icon where useful); colour is never the only signal.
5. Destructive red is used for the action itself, not as decoration on every row (today every category row shows a red trash button).
6. Focus ring is always visible, 2px with a 2px offset, in both themes.
7. Missing shade: the build fails (3.9).

### 3.4 Typography
1. Latin: Plus Jakarta Sans via `next/font`, variable weight, `display: swap`.
2. Per script: Noto Sans Devanagari (hi, mr), Bengali, Telugu, Tamil, Gujarati, Kannada, Malayalam, Gurmukhi (pa), Oriya (or), and Noto Nastaliq Urdu (ur) with Noto Naskh Arabic as the dense-table fallback. Availability in `next/font/google` was checked (PR #231).
3. Only the active locale's script font is applied; `preload: false` for all except the default; each font is tested with real text (conjuncts, punctuation, numerals) before it is accepted.
4. Admin scale: 24 title, 18 section, 15 body, 14 dense table, 13 helper and metadata, 13 monospace for IDs. Minimum content size 13px.
5. Line height: Latin 1.5, Indic 1.65 to 1.75, Nastaliq about 2.0. No letter-spacing and no uppercase on Indic.
6. Numbers in tables use tabular figures; phone numbers and IDs are isolated as LTR.
7. Check every screen with long Tamil and Malayalam strings (30 to 40% longer than English) and with Urdu.

### 3.5 Spacing, geometry, elevation
1. Spacing scale: 4, 8, 12, 16, 24, 32, 40, 48.
2. Radius: 8 (controls), 12 (cards), 16 (dialogs, sheets), pill (badges).
3. Borders 1px. Three elevations: flat (content, tables), raised (floating toolbar, important card), overlay (dialog, menu, sheet) with soft shadows.
4. Consistency means one visual grammar, not identical layouts; not every page is a card inside a card.
5. Translucency (backdrop blur) is optional for sidebar and top bar only, and only if contrast stays at AA over the blurred content; otherwise solid.

### 3.6 Motion
1. Durations: hover 100-140ms, state 120-180ms, menu or popover 160-220ms, dialog 200-260ms, sheet 240-320ms.
2. Curves: ease-out for entering, ease-in for leaving, a gentle spring-like curve for sheets only. The existing `easeOut/easeIn/easeSpring` tokens in `design-tokens.js` are wired into the Tailwind preset first.
3. Never: animate table rows on load, stagger large lists, animate focus rings away, press-scale controls in data views.
4. Reduced motion: one global rule disables non-essential animation and smooth scroll.

### 3.7 Density
1. Comfortable (default): control 44px, input 44px, table row 56px, padding steps 16 and 24.
2. Compact (per user): control 32px, row 40px, padding steps 8 and 12; hit area of icon buttons is still at least 32px.
3. Switch lives in the user menu; stored per user; applies instantly through `data-density`.
4. Tables prefer Compact only on explicit choice; the first-run experience is Comfortable.

### 3.8 Icons
1. Lucide only, 1.75 stroke, 16px inline and 20px in nav and buttons.
2. Remove all 35 emoji nav icons; one icon per concept (no duplicate trash for "delete" and "clear", no duplicate globe).
3. Direction icons (chevrons, arrows, back/forward) mirror in RTL through one `DirIcon`; medical or object icons never mirror.
4. Icon-only buttons always have an accessible name and a tooltip.

### 3.9 Guards that keep the system honest
1. Test: every colour utility used in `apps/admin` and `apps/web` resolves to a defined token (fails on `ring-brand-100`-style misses).
2. Lint rule or CI script: no raw `<button>`, `<input>`, `<select>` outside primitives (warning first, error after migration).
3. Lint rule or CI script: no physical direction utilities (`ml-`, `pr-`, `left-`, `text-left`, `border-l`, `rounded-l`, `space-x-`) in new code.
4. Lint rule or CI script: no hard-coded user-facing string literals in components (after the i18n migration).
5. Visual harness baselines (Part 10) fail the PR on unreviewed differences.

## Part 4. Components and patterns

### 4.1 Rules for every control
1. Required states: default, hover, focus-visible, pressed, disabled, loading (where it acts), error (where it validates).
2. Every control is reachable and operable by keyboard; focus order follows reading order (mirrored in RTL).
3. Every icon-only control has an accessible name and a tooltip.
4. Pressed state is a background or border step (no scale) in data views.
5. Disabled controls explain why when the reason is not obvious (tooltip or helper text).
6. All text through `t()`; no string literals inside primitives except through props.

### 4.2 Primitives (Phase 2, one PR each)
1. **Button**: variants Primary, Secondary, Quiet, Danger; sizes follow density; `loading` shows a spinner and keeps width; `asChild` for links.
2. **IconButton**: required `label` prop (becomes `aria-label` and tooltip); hit area at least 32px (44px comfortable).
3. **Field**: label always visible, help text, error text linked with `aria-describedby`, required marker; placeholder never replaces a label.
4. **Input, Textarea, NumberInput**: same height tokens as buttons; error and disabled states; inputs for phone numbers and IDs set `dir="ltr"`.
5. **Select**: Radix Select for custom lists with search where the list is long (locations, categories); native `select` only for tiny fixed lists.
6. **Checkbox, Radio, Switch**: 20px visuals inside a 44px (comfortable) hit area; switch announces on/off.
7. **Badge / StatusBadge**: role-based colours, always with a text label, optional icon; one component replaces the current `StatusBadge` and ad-hoc pills.
8. **Card / Surface**: three elevations; no border and shadow together unless the role requires it.
9. **Dialog and AlertDialog** (Radix): focus trap, `aria-labelledby` and `aria-describedby`, Escape and scrim close (configurable for destructive), scroll lock, background inert, focus returns to the trigger, entrance 200-260ms, reduced-motion aware. AlertDialog for confirmations that state exactly what will change.
10. **Sheet** (Radix Dialog variant): right-side detail panel used by Detail Sheet pattern; mirrors in RTL.
11. **DropdownMenu, Popover, Tooltip, Tabs** (Radix): arrow-key navigation, typeahead where relevant, collision-aware placement, RTL-aware alignment.
12. **Toast v2**: separate roles (`status` for success, `alert` for errors), stackable, pausable on hover, action button (Retry, Undo), positioned with logical properties, never the only place an error is shown.
13. **Skeleton, Spinner, EmptyState**: skeleton matches the layout of the real content; EmptyState has a title, a reason and a primary next action.
14. **PageHeader and Toolbar**: title, optional description, primary action on the right (left in RTL), filters below; every page uses it (replaces the per-page `<h1>` markup).
15. **Pagination**: one component (the current `AdminPagination`), used by DataTable and every list; 44px targets in Comfortable.

### 4.3 DataTable v2 (the most important surface)
1. Keep the generic shell and bespoke cell rendering (this is a good existing decision).
2. Add: `scope="col"`, `aria-sort`, sticky header, consistent row height from density, optional column visibility, selection with an accessible "select all", and a bulk bar that appears with a count and clear actions.
3. Row actions: a visible menu button (not hover-only); reachable by keyboard and touch; no unlabeled "..." buttons.
4. Filters and search live in the URL (shareable, back-button safe); search input has a clear button and a debounce.
5. Built-in states: loading skeleton rows, empty (no data), no results (with "clear filters"), error (with retry), stale (timestamp) where relevant.
6. Server-side pagination only; never fetch everything to filter in the browser.
7. Long text truncates with a tooltip and stays readable; numeric columns right-aligned in LTR (mirrored in RTL) with tabular figures.
8. Test with 0, 1, 25 and 500+ rows and with long Bengali, Tamil and Urdu text.

### 4.4 Form pattern
1. Sections with a heading and short helper text; long forms get a section list or sticky section navigation.
2. A sticky save bar shows state: Unsaved, Saving, Saved, Failed (Retry). Leaving with unsaved changes asks first.
3. Inline validation next to the field after blur and on submit; a summary with links to fields at the top when submit fails.
4. A failed save keeps everything the operator typed.
5. Collapsible sections expose `aria-expanded` and `aria-controls`.
6. Autosave (articles, pages) uses the same state model and checks the HTTP result (fixes 2.5.1).

### 4.5 Nested repeatable pattern (chambers)
1. Each item has a stable `id` key (never array index) so removing or reordering keeps the right state.
2. Add, remove, duplicate and reorder with labelled buttons; reorder has a keyboard alternative to any drag.
3. A primary-item rule (one primary chamber) is enforced and explained.
4. Remove asks for confirmation only when the item contains saved data.

### 4.6 Moderation Queue pattern
1. Shared `ModerationShell`: tabs with counts, search, filters, selection, bulk bar, empty state.
2. Per-entity cards keep their own context and risk (review text and rating, question and answers, report target and change).
3. All actions are at least the density control size (fix the 32px actions in Reviews, Questions, Reports).
4. The bulk bar uses the sidebar-width variable (D25).
5. Reject and delete ask for a reason where the audit needs one; successful actions show a clear toast; partial success is reported ("3 done, 1 skipped").

### 4.7 Review Workspace (doctor claims, listings, photos, revisions)
1. Not a generic table row: shows before and after, who submitted, when, evidence (photos, documents), and the exact effect of each decision.
2. Primary decision buttons are separated from destructive ones; every decision shows its audit consequence.
3. Keyboard flow: next or previous item, approve, reject with reason, without leaving the keyboard.
4. A decision is only shown as done after the server confirms it.

### 4.8 List Manager (categories, locations, symptoms, polls, ads, test catalog)
1. Search, status filter, create, edit in a Dialog or Sheet, deactivate and reactivate, reorder with labelled up and down buttons.
2. Delete is quiet (menu item), not a red button on every row.
3. Counts and coverage ("12 doctors", "7 of 12 languages") are shown where they help decisions.

### 4.9 Detail Sheet
1. Opens beside the list so the operator keeps context; closes with Escape; focus returns to the row.
2. Used for quick view and quick edit of simple entities; large entities (doctor, hospital, article) keep full pages.

### 4.10 Dashboard
1. Three tiers: needs attention (pending reviews, unanswered questions, reports, new leads, failed tasks), operational summary, recent activity.
2. Each KPI answers a decision ("what must I do now?"); each number links to its filtered list.
3. Charts state the time range and metric definition and have a text summary.
4. A failed query shows an error with retry; it never shows 0 or "all up to date" (D20).
5. Remove decorative emoji from titles; one language per label.

### 4.11 State components (shared)
1. `SaveStatus` (Saved, Saving, Failed with Retry, Unsaved).
2. `DataState` wrapper (loading, empty, no results, error, stale, offline).
3. `ConfirmImpact` (alert dialog body listing exactly what will change and who is affected).
4. `UndoToast` for reversible actions only.

## Part 5. Shell, navigation, permissions

### 5.1 Facts to correct first
1. [V] The sidebar currently renders **35 items in 7 groups** (not "43 flat items" as PR #229 said; 43 is the number of label keys in `nav.json`).
2. [V] 45 dashboard pages exist because some items own sub-pages (`/doctors/new`, `/doctors/[id]`, `/hospitals/[id]`, `/articles/[id]`, `/pages/[id]/submissions`, `/polls/[id]`, and so on).

### 5.2 Final navigation hierarchy (6 groups, every current item kept, one new item)
Roles are unchanged from today unless noted.
1. **Overview**
   1. Dashboard (`/`).
   2. Analytics (`/analytics`) (moved here from System).
2. **Directory**
   1. Doctors, Hospitals, Locations, Categories.
   2. Blood donors, Ambulance.
3. **Queues** (every item shows a pending count badge)
   1. Sub-heading "Doctor submissions": Doctor claims, Listing requests, Doctor photos, Doctor reviews/revisions.
   2. Sub-heading "Community": Reviews, Questions, Answers, Reports.
   3. **New:** Data export requests (D39).
4. **Content**
   1. Articles, Pages, Symptoms (admin, super_admin), Test catalog (admin, super_admin).
   2. Polls, Official Q&A (`/qa`), Notifications.
5. **Business**
   1. Leads, Subscriptions, Ads.
6. **System**
   1. Settings (super_admin), Admins and roles (super_admin), Audit log, Agent (admin, super_admin).
   2. Sub-heading "Site control" (super_admin): Homepage, Theme, Footer, Feature flags, Menu.

Rules:
1. No feature is deleted or hidden to make the list shorter; groups only reorganise.
2. A group with no visible items for the current role is not rendered.
3. Group labels and item labels never repeat the same word as the only difference (today "ড্যাশবোর্ড" appears twice).
4. The active group is expanded and the active item is highlighted; other groups remember their open or closed state per user.

### 5.3 Sidebar v2 behaviour
1. Lucide icons (D14), 20px, consistent optical alignment with the label baseline.
2. Collapse: expanded 240px, rail 64px; state stored per user and restored on load (no flicker).
3. Collapse control: at least 32px, `aria-expanded`, `aria-controls`, accessible name, tooltip.
4. In the rail each icon has a tooltip and the accessible name; group headings become dividers.
5. Width is a CSS variable (`--sidebar-w`) used by the layout, the bulk bar and any fixed element (D25).
6. User block: name, role, theme switch, density switch, language switch, sign out, in one menu (not a cramped footer).
7. RTL mirrors the sidebar to the right edge and flips chevrons.
8. Optional translucency per D12, only if contrast remains AA.

### 5.4 TopBar
1. Breadcrumb built from the nav model and route params (for example Directory, Hospitals, "Sadar Hospital 3").
2. Page title lives in `PageHeader`, not in the breadcrumb.
3. Search and notification buttons: **disabled with an explanatory tooltip, or removed, until implemented** (D23). When built, search becomes the command palette (Ctrl or Cmd + K): jump to any page, entity or action; role-aware.
4. Right side: language switcher (D32), theme, user menu.

### 5.5 Responsive rules (reconciles three earlier statements, see D2)
1. 1440px and above: expanded sidebar.
2. 1024 to 1439px: expanded or user-collapsed.
3. 768 to 1023px: 64px rail by default; content scrolls inside its own containers; touch targets stay 44px.
4. Below 768px: not a supported design target. The sidebar becomes an overlay and a dismissible notice says "Best on tablet or desktop"; nothing is clipped; wide tables scroll inside their container. This keeps 400% zoom usable.
5. The "no horizontal page scroll" check applies at 768px and at a 320px-equivalent zoom state, with tables allowed to scroll inside their own container.

### 5.6 Capability model (D24)
1. Define capabilities as strings per feature and action, for example `doctors.view`, `doctors.edit`, `doctors.verify`, `articles.draft`, `articles.publish`, `settings.edit`.
2. Role defaults map roles (`super_admin`, `admin`, `moderator`, `editor`) to capabilities in one file.
3. `admin_users.permissions` overrides add or remove capabilities per user (today only server guards read them).
4. One function, `can(session, capability)`, is used by: navigation visibility, page guard, button visibility, form read-only mode, and every mutation API guard.
5. A page that a role can open must let that role do its main task, or open read-only with a clear banner ("You can view, not edit"). No silent 403 after a save.
6. The 11 pages using `requireAdmin()` and the 35 using `requireRole()` are migrated to capability checks; the API guard remains the real security boundary (UI hiding is never enough).
7. Tests: a generated matrix (role x capability x page and API) asserts nav, page and API agree; includes override cases.
8. Editor workflow: implement the documented "draft yes, publish no" (articles first) by passing the role into `ArticleForm` instead of `isEditor = false`, or remove the claim from the docs. Owner confirms which (11.3).

### 5.7 Loading and error boundaries
1. Keep the dashboard-level `loading.tsx` and `error.tsx`; add family-level boundaries where the layout differs (table, form, dashboard) so skeletons match the page.
2. Update the stale "33 routes" comments (45 pages exist).
3. Errors show a friendly message with a reference ID and a retry; technical details stay in logs (D35).

## Part 6. Page-family plans (all 45 routes)

Each family lists its routes, the pattern it moves to, micro-details to get right, and tests. Route and component names were checked against `main` ([V]) except where marked [C].

### 6.1 Overview (2 routes): `/`, `/analytics`
1. Pattern: Dashboard (4.10).
2. `/`: tier 1 "needs attention" (reviews, questions, reports, leads, failed tasks) with counts linking to filtered queues; tier 2 summary; tier 3 recent activity. Remove the wave emoji and mixed-language labels. Failed queries show an error, not zero.
3. `/analytics`: keep the SQL RPC (already fixed). Change day buckets to Asia/Kolkata (D38). Add a text summary under each chart, a stated date range and metric definitions, accessible CSV export, and a visible "data as of" time.
4. Tests: zero-data, error, 500+ events, IST midnight boundary event.

### 6.2 Directory (9 routes)
1. **Doctors** `/doctors`, `/doctors/new`, `/doctors/[id]`: DataTable v2; filters in URL; row action menu with names and keyboard access (today 28px custom menu); `DoctorForm` becomes Form pattern with `aria-expanded/controls` on collapsible sections and labelled tag-remove buttons; `ChamberEditor` becomes the Nested Repeatable pattern with stable keys (4.5).
2. **Hospitals** `/hospitals`, `/hospitals/new`, `/hospitals/[id]`: same table and form patterns; row menus get accessible names (12 unnamed controls today); status badges use the new Badge.
3. **Categories** `/categories` and **Locations** `/locations`: List Manager (4.8); replace the stacked arrows and always-red trash with a labelled reorder control and a quiet delete in the row menu; both modals move to the Dialog primitive (category modal is the best existing layout and becomes the reference).
4. Tests: long names in three scripts, 500+ rows, location hierarchy, keyboard-only row action, reorder with keyboard.

### 6.3 Doctor operations (4 routes): `/doctor-claims`, `/doctor-listings`, `/doctor-photos`, `/doctor-reviews`
1. Pattern: Review Workspace (4.7). They already have `copy.ts`, server routes and before and after data; keep that depth, do not flatten them into CRUD rows.
2. Show evidence (photos, submitted values) side by side with the current record.
3. Decisions state their consequence; a decision is shown as done only after the server confirms.
4. Tests: approve, reject with reason, conflict (someone else decided first), stale snapshot.

### 6.4 Health services (2 routes): `/blood-donors`, `/ambulance`
1. Pattern: DataTable v2 with detail Dialog or Sheet.
2. Blood inventory freshness (`reported_at`) is visible next to each level; stale levels are marked (public site hides stock older than 48 hours).
3. Phone numbers and IDs are LTR-isolated; personal data stays masked where the audit masks it.
4. Several modals here (`BloodManager`, `AmbulanceManager`) move to the Dialog primitive.

### 6.5 Moderation (4 routes): `/moderation/reviews`, `/moderation/qa`, `/moderation/answers`, `/moderation/reports`
1. Pattern: Moderation Queue (4.6) on the shared `ModerationShell`.
2. Raise Reviews, Questions and Reports actions from 32px to the density size; Answers (44px) is the reference.
3. Bulk bar offset uses `--sidebar-w`.
4. Reports shows what would change if resolved; Q&A shows the answer count that approval will update.
5. Tests: partial bulk success, concurrent decision by an agent or another admin, 0 pending, query failure.

### 6.6 Content (13 routes): `/articles` (+2), `/pages` (+2), `/polls` (+2), `/qa`, `/symptoms`, `/test-catalog`, `/notifications`
1. **Articles** (`ArticleForm`): Form pattern with the SaveStatus model; autosave must check the HTTP result; role passed in (5.6.8); preview opens the real page.
2. **Pages** (`PageBuilder`, 12 block types [C], `SubmissionsInbox`): same save model; the in-editor mini preview stays simple, the real preview link stays; submissions inbox keeps plain-text rendering and the handled/unhandled filter.
3. **Polls, Official Q&A**: List Manager plus Form pattern.
4. **Symptoms and Test catalog**: List Manager with Dialog; symptoms keep the translation-coverage idea ("7/12 languages") and the review status for health content (Part 7).
5. **Notifications**: the composer shows audience size and a preview in the target language before sending; sending is confirmed with an impact statement.
6. Tests: autosave failure shows Failed with Retry; unsaved-change guard; long content; RTL editor.

### 6.7 Business (3 routes): `/leads`, `/subscriptions`, `/ads`
1. Pattern: DataTable v2 plus Dialog or Sheet.
2. Subscription and ad changes confirm with the exact effect (plan, price, dates, audience).
3. Money formatting uses the shared Indian formatter (D30), Latin digits.

### 6.8 System (4 routes): `/admins`, `/audit-log`, `/agent`, `/settings`
1. **Admins**: role and per-user permission editor reflects the capability model (5.6) and shows the effective permissions; destructive changes are fail-closed with audit (D36).
2. **Audit log**: filters in URL, readable before and after diff, masked personal data stays masked, export respects redaction.
3. **Agent**: approval cards keep the current before and after preview; moderation of agent actions follows the Review Workspace conventions.
4. **Settings**: Form pattern; native selects replaced; the language list is driven by the locale registry (today `['bn','en','hi']`), with status per locale (planned, beta, live); the default must be a live locale.
5. Tests: role change effects, override cases, audit export redaction.

### 6.9 Site control (5 routes, super_admin): `/god-mode/homepage`, `/theme`, `/footer`, `/flags`, `/menu`
1. Reorder controls become labelled 32px+ buttons with a keyboard alternative to drag (today 24px, unlabelled).
2. **Feature flags**: high-impact flags ask for confirmation stating the impact (D40); every toggle shows saving state and rolls back visibly on failure.
3. **Theme**: confirm what it changes; it must not alter admin semantic tokens (3.1.4).
4. **Menu and footer**: preview of the public result; same Save model.

### 6.10 System pages (not counted above)
1. Login, not-found, error and loading pages use the same tokens, fonts, language switcher and dark mode.
2. Not-found suggests the nearest sections; error shows a reference ID.

### 6.11 New screen: Data export requests
1. Route proposal: `/queues/data-exports` (under Queues).
2. List: status (pending, in progress, fulfilled, declined), requested time, requester reference (minimum personal data), duplicate pending requests flagged.
3. Actions: assign, mark fulfilled with note, decline with reason; each audited; the export file access is restricted and time-limited.
4. Needs a small API, validation, capability `exports.manage`, tests, and regenerated database types.

## Part 7. i18n final architecture (web and admin)

Research detail and measured numbers are in `I18N-12-INDIAN-LOCALES-PLAN.md` (PR #231). This part is the decision set.

### 7.1 Locale registry (single source of truth, in `@vytanexa/i18n`)
1. Twelve entries; each has: `code` (full BCP 47 tag), `language` (key used in DB content), `endonym`, `englishName`, `script`, `dir`, `numberingSystem` (native digits option), `fonts`, `fallback` (default `en-IN`), and `status` per app (`planned`, `beta`, `live`).
2. Codes and endonyms: `en-IN` English, `hi-IN` हिन्दी, `bn-IN` বাংলা, `mr-IN` मराठी, `te-IN` తెలుగు, `ta-IN` தமிழ், `gu-IN` ગુજરાતી, `kn-IN` ಕನ್ನಡ, `ml-IN` മലയാളം, `pa-IN` ਪੰਜਾਬੀ, `or-IN` ଓଡ଼ିଆ, `ur-IN` اردو (the only `rtl`).
3. `app_settings.supported_locales` can narrow the live list at runtime; the registry is the upper bound.
4. A locale is listed in a switcher only when its status is `live` for that app (`beta` only behind a flag).
5. Legacy aliases kept forever: `bn` to `bn-IN`, `en` to `en-IN`, `hi` to `hi-IN` (cookies, old values, old DB rows).

### 7.2 Routing
1. **Web:** `next-intl` routing, `localePrefix: 'as-needed'`: `/doctors` is English; `/bn-IN/doctors`, `/ur-IN/doctors`, and so on. Existing English URLs stay valid.
2. **Admin:** cookie-based locale, no URL prefix (D27).
3. Middleware composition on web: locale routing runs first; it must not touch `/api`, `_next`, static files, `sw.js`, `manifest`, `robots`, `sitemap`; authentication and rate-limit behaviour of existing middleware stays intact (explicit test).
4. Use `createNavigation` wrappers (`Link`, `useRouter`, `usePathname`, `redirect`) instead of `next/link` and `next/navigation` for user-facing navigation (54 and 60 files import them today); migrate with a codemod and a lint rule.
5. Static and ISR rendering per locale: pre-render English and the highest-traffic locales; use `dynamicParams` with on-demand ISR for the rest; shard sitemaps. Avoid 12x build time on SEO route families.

### 7.3 Locale resolution, switcher, persistence
1. Precedence: explicit URL locale, then signed-in `preferred_language`, then locale cookie, then (suggestion only) `Accept-Language`, then `en-IN`.
2. Cookie: reuse the existing `locale` cookie name, one-year `maxAge`, `SameSite=Lax`, `Secure`, `path=/`; values are full tags; legacy short values are mapped.
3. Signed-in users: switching updates `preferred_language`; login syncs cookie and profile (profile wins on a new device).
4. Switcher component (shared): trigger shows the current endonym; list shows endonyms with `lang` attributes; current item marked; keyboard support; no flags; 44px items; scrolls on short screens; placed in the web navbar and the admin top bar or user menu.
5. Switching keeps path, query and hash; web goes to the same page in the new locale; admin re-renders in place.
6. First visit: a dismissible banner ("View in हिन्दी?") from `Accept-Language`; never a forced redirect; crawlers are never redirected.
7. Emails, push notifications and the PWA use the user's saved language, not the request language.

### 7.4 Messages
1. Per app, per locale, per namespace JSON files (web already has 29 namespaces per locale; admin has 5 and grows to about 25+).
2. English (`en-IN`) is the source of truth; keys are typed from it; every other locale must have the same keys.
3. ICU syntax; no string concatenation; no text in images or icons; names of people and places are data, not messages.
4. Plurals: all 12 locales use only `one` and `other`; in hi, bn, kn, pa the number `0` selects `one`, so any message that needs a distinct zero form uses an explicit `=0` branch.
5. Fallback at message level: requested locale, then `en-IN`; a missing key logs in development and in the coverage report, never shows a raw key to users.
6. Only the active locale's messages are sent to the browser, and only the namespaces a route needs.
7. Message folder names: `messages/en-IN/`, `messages/hi-IN/`, ... (full tags). The current `bn`, `en`, `hi` folders are renamed in one mechanical PR.

### 7.5 Database content (`*_translations` JSONB)
1. About 45 columns in 10 tables keep **language-only keys** (`en`, `bn`, `hi`, then `mr`, `ta`, ...) (D28). The registry's `language` field maps `hi-IN` to `hi`.
2. Resolution chain: requested language, then `en`, then any legacy value present (so old records never go blank).
3. A database CHECK ensures translation columns are JSON objects whose keys belong to the allowed language set and whose values are strings.
4. Empty strings are never stored (the web returns a present empty string as-is, which would render blank instead of falling back); admin saves only non-empty values (already done in the Symptoms manager).
5. **Review status** per record and language (`machine`, `reviewed`, with who and when) for health content: symptoms, causes, when-to-see-a-doctor text, advice, article medical claims. A language is publishable for that content only when `reviewed`.
6. Admin editors show a language strip with coverage and per-field state (translated, needs review, missing), never twelve inputs per field; bulk export and import for the ChatGPT hand-off.
7. Search: use trigram or the `simple` text-search configuration per language; test each script. Slugs stay English and language-neutral.
8. Doctors' "languages spoken" fields use the same language codes but remain a separate concept from UI locale.

### 7.6 Database changes required (with migrations and pgTAP tests)
1. `users.preferred_language`: migrate `bn`, `en`, `hi` to `bn-IN`, `en-IN`, `hi-IN`; accept any registry tag; default `en-IN`.
2. Rewrite `user_lang()` (today: returns `bn` or `hi`, everything else `en`) to extract the language part from a tag and fall back to `en`; update every notification trigger that uses it; templates exist only for the languages translated so far, others fall back to English.
3. Translation-key CHECK (7.5.3) and review-status columns or table (7.5.5).
4. Regenerate `packages/database/types.ts` after these migrations (D37).
5. Nothing is applied to a live database by the implementer; the owner applies migrations.

### 7.7 Formatting API (`@vytanexa/i18n/format`)
1. `formatNumber`, `formatCurrency`, `formatPercent`, `formatDate`, `formatTime`, `formatRelativeTime`, `formatList`, `formatCompactIndian`, all taking a locale and a digits preference.
2. Grouping and currency always use `en-IN` (lakh/crore) with the numbering system chosen by the digits preference: `en-IN-u-nu-latn` by default, or the locale's native digits when the user opts in (D30).
3. `formatCompactIndian` returns K, L, Cr with localized unit words from messages (Intl compact notation is wrong for te, ta, kn, ml, or: it says "million").
4. Dates and times use `Asia/Kolkata`; the database stays UTC.
5. The 12-locale matrix measured in PR #231 becomes the unit-test table.
6. Replace `toBengaliDigits` and `formatRelativeTimeBn` call sites.

### 7.8 RTL (Urdu)
1. `<html lang="ur-IN" dir="rtl">` from the registry; all other locales `dir="ltr"`.
2. Convert physical utilities to logical ones (about 59 in 52 files on web, 91 in 40 files on admin), add the CI rule (3.9.3).
3. `DirIcon` for direction-implying icons (about 50 files use chevrons or arrows); object and medical icons never mirror.
4. `<bdi>` or `dir="ltr"` for phone numbers, emails, IDs, prices and Latin names inside Urdu text; `dir="auto"` for user-generated text.
5. Sidebar, toast, dropdown and popover positions mirror; test collision handling in RTL.
6. Urdu typography: Nastaliq with line height about 2.0 for reading text; Naskh fallback for dense tables.
7. Third-party widgets (maps, date pickers, charts) get an RTL pass.

### 7.9 Fonts per locale
1. Registry points each locale to one script font (3.4); `<html>` gets the locale class that sets the font variable; non-default fonts are not preloaded.
2. Verify with real text per script before a locale goes `beta`.

### 7.10 SEO (public web only)
1. Separate URL per language; `generateMetadata` emits canonical and `alternates.languages` with `hreflang` equal to the full tag, plus `x-default` pointing to the English URL.
2. `sitemap.ts` with language alternates, sharded.
3. `og:locale` and `og:locale:alternate`; `inLanguage` in JSON-LD; correct `lang` on `<html>`.
4. **`noindex` (and no `hreflang`) for any locale or page whose content is still `machine`.** Google treats unreviewed automatic translation as potential spam.
5. Slugs stay English.

### 7.11 PWA, notifications, email
1. Service worker caches per locale (cache key includes the locale) and keeps the emergency content cache.
2. Offline page and manifest text are localized.
3. Push, in-app notification and email templates select language through the fixed `user_lang()` and the registry fallback.

### 7.12 Admin i18n work (Track I)
1. Infrastructure: `en-IN` default, fallback `en-IN` then `bn-IN` while translations arrive, `<html lang dir>`, locale switch persisted in the cookie, formatting through the shared API.
2. Extraction tool (script with tests): finds the roughly 1,290 Bengali literals in 186 files, writes keys and the current Bengali text into `messages/bn-IN/<namespace>.json`, rewrites the call site to `t('key')`, preserves interpolations as ICU placeholders (88 files), and lists anything it could not convert.
3. English text: produced through the ChatGPT hand-off (7.13); until it arrives, English falls back to Bengali so the UI is never blank.
4. API errors: routes return a stable `code` (plus a default message); the client translates the code, so server text is never translated.
5. Convert by feature in the same waves as the page migration (Part 9), one PR per 3 to 5 pages.

### 7.13 Translation operations
1. `npm run i18n:export -- --locale hi-IN` writes JSON per namespace with only missing or changed keys, plus a ready prompt (keep keys and `{placeholders}`, ICU plural syntax, similar length, formal medical-safe tone, glossary).
2. The owner pastes into ChatGPT and saves the answer.
3. `npm run i18n:import` validates: same keys, identical placeholders and ICU structure, no empty values, length-ratio warnings, no leftover source-language text, URLs unchanged; rejects the file otherwise.
4. Per-language glossary (doctor, hospital, emergency, ambulance, blood groups, verification terms).
5. Coverage report in CI; a locale is `beta` at 100% of UI namespaces and `live` only after human review of emergency, legal and consent text.
6. QA locales: `en-XA` pseudo-locale (accented, +40% length) to catch hard-coded strings and overflow; Urdu is also the RTL test.

### 7.14 i18n acceptance tests
1. Default language is English on web and admin.
2. Switcher works on both apps; refresh keeps the choice; sign-in and sign-out keep it; new device uses the profile.
3. Currency shows ₹ with lakh/crore grouping in all 12 locales (matrix test); Latin digits by default; native-digit option works.
4. Content falls back correctly (language, then English, then legacy).
5. Missing or extra keys, changed placeholders, broken plurals fail CI.
6. Urdu is fully RTL (layout, icons, toasts, dropdowns); mixed-direction strings display correctly.
7. `hreflang`, canonical, sitemap alternates are correct and reciprocal; `noindex` appears for unreviewed locales.
8. PWA offline cache and notifications use the right language.
9. API, auth and rate-limit protections are unchanged by the middleware change.
10. `tsc` and production builds pass for both apps.

### 7.15 Documents to update
1. `I18N-ARCHITECTURE.md`: URL-prefixed web routing (reverses section 6), full-tag identifiers, `en-IN`-pinned formatting (corrects the lakh/crore claim), English default for both apps.
2. `ADMIN-I18N-PLAN.md`: English default, full registry, extraction and hand-off tooling.
3. Any text that says Bengali is the admin default.

## Part 8. Backend, database, security and trust workstreams

These are not "design", but a polished screen that shows a wrong or false state in a healthcare tool is worse than a plain one.

### 8.1 Errors and references (D35)
1. One error envelope for admin APIs: `{ error: { code, message, ref } }`. `code` is stable and translatable (7.12.4); `message` is a safe default; `ref` is a short id that is also written to the server log with the real cause.
2. Stop returning or rendering raw database `error.message`: 63 API places and 13 UI places today.
3. UI shows the friendly message plus "Reference: abc123" and a retry where it makes sense.
4. Migrate by family together with the page migration; add a test that fails when a route returns `error.message` directly.

### 8.2 Audit reliability policy (D36)
1. Today `writeAudit` is best-effort: if the audit write fails, the mutation still succeeds.
2. Classify operations: **low risk** (cosmetic, content drafts) stay best-effort and log failures; **high risk** (doctor or hospital verification, suspension, deletion, role and permission changes, sensitive settings and feature flags, data export fulfilment) are **fail-closed**.
3. Implement fail-closed as a single database function (RPC) that performs the change and inserts the audit row in one transaction, called by the API route.
4. Owner confirms the list (11.3). Until then, nothing changes.

### 8.3 Permissions (see 5.6)
1. Capability model, `can(session, capability)` everywhere, generated test matrix with override cases.
2. `requireAdmin()` pages migrate to capability checks; API guards stay authoritative.

### 8.4 Generated types and migrations (D37)
1. After every migration, regenerate `packages/database/types.ts` in the same PR.
2. CI checks that the committed types match the migrated schema (local Supabase stack or migration replay); until CI can, the PR checklist requires it.
3. Remove the `as never` RPC workarounds (analytics, agent routes) once types exist.
4. Every migration ships with a pgTAP test; the implementer replays it on a local Postgres and does not apply it to live data.

### 8.5 Analytics correctness (D38)
1. Change `admin_analytics_summary` day grouping to `Asia/Kolkata` (migration plus test around IST midnight).
2. Charts get a text summary and a table alternative; CSV export has labelled headers and a stated time zone.
3. Show the date range, metric definitions and "data as of".

### 8.6 Data export requests (D39)
1. Table exists (`data_export_requests`); the web API queues requests; fulfilment is manual today.
2. Admin API: list, assign, fulfil, decline; capability `exports.manage`; Zod validation; audit entries (fail-closed, 8.2).
3. Store only the minimum personal data in the list (reference, requested time, status); file access via a private storage location and a time-limited link; retention period stated.
4. One pending request per user is enforced in the database; duplicates are shown, not silently merged.
5. Add the generated types and tests.

### 8.7 Conflict detection for editors
1. Today saves are last-write-wins (two admins editing the same record can overwrite each other).
2. Add `expected_updated_at` to PATCH bodies for articles, pages and the main managers; on mismatch return 409 with the latest version; the UI offers "Reload", "Keep mine" or a field comparison.
3. This is what powers the "Conflict" state in the data-state model (D20).

### 8.8 Autosave contract
1. Autosave sends the same PATCH as manual save and checks the result.
2. States: Saved (with time), Saving, Failed (with Retry and the reason class), Unsaved.
3. Failed autosave never clears local edits and shows a persistent, non-modal warning.

### 8.9 Feature flags and risky toggles (D40)
1. Classify flags: harmless, user-visible, safety-relevant (login providers, blood service, emergency features).
2. User-visible and safety-relevant flags show a confirmation with the impact; every flag shows Saving and rolls back visibly if the request fails.
3. Flag changes are audited (fail-closed for safety-relevant).

### 8.10 Agent and MCP alignment
1. New admin routes keep working under agent execution and respect the same capability checks.
2. Approver previews keep before and after and the stale-state warning; review text labels stay plain text.
3. Operations added in PR #170 (`reviews.reply`, `blood_inventory.update`) are not changed by this plan.

### 8.11 Security regression checklist (run on every wave)
1. All user-generated text renders as plain text; HTML only through the sanitizer allowlist.
2. API guards use `requireRoleApi` (real 401 and 403), never redirect-style guards; the existing guard test stays green.
3. Personal data stays masked in audit and in the UI where it is masked today.
4. RLS and migration tests stay green; no migration is applied to live data by the implementer.
5. No secrets in code or logs; reference IDs contain no personal data.

### 8.12 Healthcare trust rules (apply everywhere)
1. Verification, rejection, suspension and deletion confirm exactly what will change and who is affected.
2. Success is shown only after the server confirms.
3. Stale or old data (for example blood stock) shows its age.
4. Health content shows language and review status; unreviewed machine translation is never presented as reviewed.
5. Reversible actions offer Undo; irreversible ones say so.

## Part 9. Roadmap and work items

Sizes: **S** up to half a day, **M** one to two days, **L** three to five days (split if larger). Every item cites the decision it implements. Three tracks run in parallel but never edit the same files in the same week: **Design (D)**, **i18n (I)**, **Backend (B)**.

### 9.1 Phase 0: baseline and decision freeze
1. **P0-1** Make the visual harness reliable (D42): create the output folder, exit non-zero on any failure, wait for page readiness and `document.fonts.ready`, freeze animations, capture console errors and failed requests, support filters (`eq`, `is`, `in`, `or`, order) in the fake server, add fixtures (zero rows, normal, 500+, long labels, missing images), README with Chromium install and PowerShell steps. M
2. **P0-2** Baseline screenshots: about 25 representative screens at 1440 and 820 px. S
3. **P0-3** Test that fails on colour classes whose shade is undefined (report mode first, error after F2). S
4. **P0-4** Warning-mode checks: raw controls outside primitives, physical direction utilities, hard-coded strings. S
5. **P0-5** "Superseded by" banners on older docs; fix stale comments (7 nav groups, 45 routes in `loading.tsx` and `error.tsx`, the `design-tokens.js` Theme Editor comment, density default in `ADMIN-PANEL-SPEC.md`). S
6. **P0-6** Apply the corrections to PR #229 and #231 documents listed in 11.5 (or close them in favour of this file). S

### 9.2 Phase 1: foundations (Design track)
1. **F1** Fonts through `next/font` (D7). S
2. **F2** Complete colour scales (additive), semantic CSS variables, admin scope, fix every AA failure (D8, D9); **F2-b** confirm admin does not read public theme colours. M
3. **F3** Type scale and Indic line-heights; no 12px content text (D10). S
4. **F4** Spacing, radius, elevation tokens (D11, D12). S
5. **F5** Motion tokens wired into the preset; global reduced-motion rule (D13). S
6. **F6** Global `:focus-visible` ring. S
7. **F7** Dark mode: `data-theme`, `color-scheme`, no-flash script, System/Light/Dark, saved per user (D5). M
8. **F8** Density tokens and per-user switch (D4). S
9. **F9** Locale registry and facade types (Track I, A1). S

### 9.3 Phase 2: primitives (Design track, one PR each, each with a gallery entry and accessibility test)
1. **PR-0** Add Radix Primitives dependency and the gallery route or harness page. S
2. **PR-1** Button, IconButton. 3. **PR-2** Field, Input, Textarea. 4. **PR-3** Select. 5. **PR-4** Checkbox, Radio, Switch. 6. **PR-5** Badge (replaces `StatusBadge`). 7. **PR-6** Card/Surface. 8. **PR-7** Dialog and AlertDialog (replace `ConfirmDialog`, then migrate the 13 overlays one family at a time). 9. **PR-8** Sheet. 10. **PR-9** DropdownMenu, Popover, Tooltip. 11. **PR-10** Tabs and segmented control. 12. **PR-11** Toast v2. 13. **PR-12** Skeleton, Spinner, EmptyState. 14. **PR-13** PageHeader, Toolbar. 15. **PR-14** Pagination merge (one component).
   Sizes: S to M each.

### 9.4 Phase 3: shell (Design plus Backend)
1. **S1** Capability model, role defaults, `can()`, generated test matrix (5.6). L
2. **S2** Navigation model: 6 groups, sub-headings, regroup without removing routes (5.2). M
3. **S3** Sidebar v2: Lucide icons, collapse persisted, ARIA, tooltips, `--sidebar-w`. M
4. **S4** TopBar: real breadcrumb, disabled or removed search and bell, language, theme, user menu. M
5. **S5** Responsive rules: rail at 768 to 1023, overlay below 768 with notice, no clipping. M
6. **S6** Family-level `loading.tsx` and `error.tsx`. S
7. **S7** Bulk bar and other fixed elements read `--sidebar-w`. S

### 9.5 Phase 4: patterns
1. **PT-1** DataTable v2 (semantics, sticky header, density, one pagination, visible row menu, built-in states). L
2. **PT-2** Form pattern, `SaveStatus`, unsaved-change guard, autosave contract (8.8). L
3. **PT-3** Moderation Queue refresh. M
4. **PT-4** Review Workspace. L
5. **PT-5** List Manager. M
6. **PT-6** Nested Repeatable (chambers, stable keys). M
7. **PT-7** Detail Sheet. S
8. **PT-8** Dashboard pattern. M
9. **PT-9** `DataState` and `ConfirmImpact`. S

### 9.6 Phase 5: page migration waves (45 routes)
Each wave: 3 to 5 pages per PR, i18n extraction and RTL conversion for those pages in the same PR series, legacy classes deleted as pages move, before and after screenshots.
1. **W1** Overview and Settings: `/`, `/analytics`, `/settings`, plus login, error, not-found (3 pages and system pages).
2. **W2** List managers: `/categories`, `/locations`, `/symptoms`, `/polls` (3), `/qa`, `/test-catalog`, `/ads` (9).
3. **W3** Directory entities: `/doctors` (3), `/hospitals` (3), `/blood-donors`, `/ambulance` (8).
4. **W4** Queues: `/doctor-claims`, `/doctor-listings`, `/doctor-photos`, `/doctor-reviews`, `/moderation/*` (4), `/leads`, `/notifications` (10), plus the new data export queue.
5. **W5** Content editors: `/articles` (3), `/pages` (3) (6).
6. **W6** System and business: `/subscriptions`, `/admins`, `/audit-log`, `/agent`, `/god-mode/*` (5) (9).
   Total 3 + 9 + 8 + 10 + 6 + 9 = 45.

### 9.7 Phase 6: craft and refinement
1. Micro-interaction tuning (menu, dialog, sheet timings).
2. Undo toasts for reversible actions (D21).
3. Command palette (Ctrl/Cmd + K), keyboard shortcuts with a help dialog.
4. Microcopy pass in English first, then Bengali and Urdu review.
5. Chart presentation and accessible alternatives.
6. Indic and Urdu visual tuning from real-text screenshots; optional sidebar translucency if AA holds.

### 9.8 Phase 7: release quality gates (see Part 10)
1. axe on about 25 screens in both themes.
2. Manual keyboard and screen-reader pass on the 10 most used flows.
3. Visual regression at 1440 and 820, light and dark, comfortable and compact, English, Bengali and Urdu.
4. Performance measurement against the targets in 10.5.
5. Production builds of both apps; security regression checklist (8.11).

### 9.9 Track I: i18n work items
1. **Foundation (no visible change):** I-A1 registry (= F9); I-A2 formatting layer with the 12-locale matrix as tests; I-A3 typed messages from `en-IN` and rename folders to full tags; I-A4 fonts per script; I-A5 pseudo-locale and coverage check; I-A6 replace `toBengaliDigits` and `formatRelativeTimeBn` call sites. (6 PRs)
2. **Web routing:** I-B1 `[locale]` plus middleware with `as-needed`; I-B2 navigation wrappers, codemod and lint; I-B3 metadata, hreflang, sitemap, robots; I-B4 shared switcher, cookie, `preferred_language`, suggestion banner; I-B5 static and ISR strategy. (5 PRs)
3. **RTL:** I-C1 logical-utilities codemod (web, then admin); I-C2 `DirIcon` and bidi helpers; I-C3 CI rule; I-C4 Urdu QA pass. (4 PRs)
4. **Content tier:** I-D1 translation-key CHECK, resolver, fallback; I-D2 admin language strip and coverage; I-D3 review status and index gating; I-D4 search per script. (4 PRs)
5. **Admin i18n:** I-E1 cookie locale and switcher; I-E2 extraction tool; I-E3 migrate by wave; I-E4 API error codes. (4+ PRs)
6. **Operations:** I-F1 export and import tooling with prompt and validator; I-F2 glossaries; I-F3 go-live checklist and coverage dashboard. (3 PRs)
7. **Database:** I-DB1 `preferred_language` migration and `user_lang()` rewrite with pgTAP; I-DB2 types regeneration. (2 PRs)

### 9.10 Track B: backend work items
1. **B-1** Error envelope and removal of raw `error.message` (8.1).
2. **B-2** Fail-closed audit RPC for high-risk operations (8.2), after owner confirmation.
3. **B-3** Types regeneration and CI check (8.4).
4. **B-4** Analytics IST migration and chart text summaries (8.5).
5. **B-5** Data export requests: API, capability, migration changes if needed, tests (8.6).
6. **B-6** Conflict detection (`expected_updated_at`) for articles, pages and main managers (8.7).
7. **B-7** Feature-flag safety (8.9).
8. **B-8** Permission matrix tests (with S1).

### 9.11 First-week quick wins (highest value per hour, low risk)
1. F1 real fonts. 2. F2 missing colour shades (repairs 244 classes at once, including earlier Claude PRs). 3. F6 focus ring. 4. F5 reduced-motion rule.
5. Accessible names on icon-only buttons (hospital row menus, reorder buttons).
6. `role="dialog"` and labelling on existing modals that lack it.
7. Real breadcrumb in `TopBar`; disable the inert search and bell.
8. Autosave result check in `ArticleForm` and `PageBuilder`.
9. `ChamberEditor` stable row keys.
10. `--sidebar-w` for the bulk bar.
11. Sidebar collapse `aria-expanded` and persisted state.

### 9.12 Sequencing rules
1. Phase 0 before everything; Phase 1 before Phase 2; Phase 2 before Phase 4; S1 and S2 before waves; Phase 4 before Phase 5.
2. i18n foundation (I-A) can run beside Phase 1; web routing (I-B) is independent of admin design work and can run in parallel by a different agent; admin extraction (I-E3) rides the page waves.
3. One concern per PR, about 400 changed lines at most, before and after screenshots, tests green, decision IDs in the description (D43).
4. Estimated volume: about 110 to 130 PRs in total. This is an estimate, not a commitment.

## Part 10. Quality gates and tooling

### 10.1 Definition of done for every PR
1. One concern; about 400 changed lines at most; cites decision IDs.
2. `npm test`, `npx tsc --noEmit`, `npm run i18n:check` (extended) pass; results are written in the PR.
3. Before and after screenshots from the harness for every changed screen (light and dark where the change affects colour).
4. Lists what was **not** verified (browser, live data, screen reader) explicitly.
5. No behaviour change unless stated; no migration applied to live data.

### 10.2 Accessibility acceptance (WCAG 2.2 AA baseline)
1. Contrast: normal text 4.5:1, large text 3:1, UI boundaries and focus indicators 3:1, in both themes.
2. Keyboard: every control operable; visible focus; logical order (mirrored in RTL); no keyboard traps outside dialogs.
3. Dialogs: labelled, described, focus contained, Escape closes, focus returns to the trigger, background inert, scroll locked.
4. Forms: visible labels, errors as text linked to the field, summary on failed submit, entered data preserved.
5. Colour is never the only signal; status badges carry text.
6. Target size: at least 24x24 CSS px (AA); 44px comfort in Comfortable density and on touch; never below 32px for pointer controls.
7. Reflow: usable at 320 CSS px equivalent (400% zoom of a 1280px window); wide tables scroll inside their own container.
8. Motion: reduced-motion honoured; nothing flashes more than three times per second.
9. Automated axe scan on about 25 screens in both themes (no serious or critical issues); automated scans do not replace the manual keyboard and screen-reader pass on the main flows.

### 10.3 Visual and responsive test matrix
1. Screens: the 25 representative screens (one per pattern and the busiest pages).
2. Widths: 1440 and 820 (plus a 320-equivalent zoom check on key pages).
3. Themes: light and dark. Density: comfortable and compact.
4. Languages: English, Bengali, and Urdu (RTL); pseudo-locale for overflow.
5. Data: zero rows, normal, 500+ rows, long labels, missing images, query failure.
6. Differences must be reviewed and approved, never auto-accepted.

### 10.4 Harness requirements (P0-1)
Fake server (`fake-supabase.js`):
1. Implement real filtering for `eq`, `neq`, `is`, `in`, `or`, `ilike`, ordering and range, and `Prefer: count=exact`, so counts match rows.
2. Unknown table or missing fixture fails loudly instead of returning an empty list.
3. Named fixture sets (empty, normal, large, long text, failure) selectable per run.
4. Can simulate a failing query to test error states.

Screenshot script (`shoot.py`):
1. Create the output directory; exit non-zero if any navigation or screenshot fails.
2. Wait for a page-specific readiness selector, network idle and `document.fonts.ready`.
3. Disable animations and carets; fixed clock for date-dependent output.
4. Record console errors, page errors and failed requests per page.
5. Support viewport, theme, density and locale parameters; optional full-page capture.
6. Works on macOS, Linux and Windows PowerShell; README includes the Chromium install command.
7. Clear statement that it is visual tooling, not a substitute for integration tests against real Supabase.

### 10.5 Performance targets
1. Good thresholds (75th percentile): LCP 2.5 s or less, INP 200 ms or less, CLS 0.1 or less. This project targets CLS below 0.05.
2. The admin has few users, so field data will be thin: measure with Lighthouse and scripted interaction timings in CI, and log web-vitals from real sessions.
3. Watch specifically: filter and search latency in tables, typing lag in search inputs, sidebar collapse smoothness, layout shift on long lists, text movement when fonts load, open time of large dialogs and editors.
4. Budgets: no blur on large areas; no per-row animation; no full icon-set import; fonts only for the active locale.

### 10.6 Craftsmanship checklist (used in every review)
1. Alignment: icon, text and button share the same optical baseline.
2. Spacing follows the 4px grid.
3. Typography: right font, weight, size, line-height and script coverage.
4. Geometry: radius, border, padding and control height are consistent.
5. Surfaces: no glass, gradient or shadow without a reason.
6. States: default, hover, focus, pressed, disabled, loading, success, error.
7. Accessibility: name, keyboard, focus, dialog semantics.
8. Data: empty, loading, error and stale are different states.
9. Responsive: expanded and collapsed sidebar, tablet width, zoom.
10. Internationalisation: long text, Indic glyphs, RTL direction, ₹ and date formats.
11. Performance: unnecessary animation, blur, layout shift.
12. Trust: no false success; destructive actions are hard to do by mistake.

### 10.7 Done-when (release gate for "Apple feel")
1. Zero undefined colour classes; zero raw controls outside primitives; zero physical direction utilities in new or migrated code; zero hard-coded user-facing strings in migrated pages.
2. Every page uses `PageHeader`, the shared states and the shared dialog and menu primitives.
3. AA contrast in both themes; axe clean on the 25 screens; manual keyboard pass signed off.
4. Every control has all required states; all transitions 100-320 ms with reduced-motion support.
5. 768 px and the 320-equivalent zoom state have no clipped content and no page-level horizontal scroll.
6. Visual baselines approved for light and dark, comfortable and compact, English, Bengali and Urdu.
7. Capability matrix test green; API guard tests green.
8. i18n acceptance tests (7.14) green; coverage report shows each `live` locale at 100% of UI namespaces.
9. Performance targets met in lab measurements.

## Part 11. Risks, owner confirmations, limits, source map, change log

### 11.1 Risks and mitigations
1. **Scope size** (about 110 to 130 PRs): strict phases, small PRs, waves, and the guards in 3.9 stop regression while migrating.
2. **Mixed old and new UI during migration**: tokens and primitives land first; each wave replaces whole pages; legacy classes are deleted per wave.
3. **Medical translation errors**: human review gate for health, emergency, legal and consent text; `noindex` for unreviewed machine translation (D33).
4. **Build time and cache size from 12 locales on the web**: on-demand ISR, sharded sitemaps (7.2.5).
5. **Routing migration touching about 114 files** (54 + 60): wrappers, codemod, lint, explicit middleware and auth tests.
6. **RTL regressions** in third-party widgets and icons: dedicated QA pass (I-C4).
7. **Radix as a new dependency**: small, behaviour-only; styling stays ours; one foundation only (D15).
8. **Framework age** (Next 14 two majors behind): the i18n work avoids APIs deprecated in `next-intl` 4; upgrade is a separate project (D34).
9. **Role and permission change** can lock someone out: capability model ships with a generated matrix test and a fallback super-admin path.
10. **Fail-closed audit** can block an operation when logging fails: only for the high-risk list, with a clear error and retry.

### 11.2 Not decided here (deliberately)
1. Final font choice for each script is confirmed only after real-text rendering tests (3.4.3).
2. Final colour values are frozen only after computed-colour checks in rendered pages (3.2).
3. Sidebar translucency is optional and decided late.
4. The framework upgrade (Next 15 or 16, `next-intl` 4) is a separate decision.

### 11.3 Owner confirmations needed (small list)
1. **Editor role:** implement "editors draft, admins publish" for articles (recommended), or remove the claim from docs (5.6.8).
2. **Fail-closed audit list** in 8.2.2: confirm or amend.
3. **Data export requests:** confirm retention period and who may fulfil.
4. **Feature-flag classes** in 8.9 (which flags are safety-relevant).
5. **Closing earlier PRs:** PR #229 and PR #231 are inputs to this file; close them in favour of this one, or merge them as history.

### 11.4 Limits of the evidence
1. [V] items were checked in the repository (`main` at the time of writing), by running code, or by rendering in Chromium with a fake backend and mock data.
2. Only 7 of 45 pages were rendered; the rest are judged from code.
3. Contrast values come from token hex values (Part 3 pairs were computed); real rendered pairs (opacity, overlays) still need a check.
4. No screen reader, real device, other browser, production data or build-time measurement was used.
5. [C] items (2.11) come from the ChatGPT reports and must be re-checked when the related file is touched.

### 11.5 Corrections to the earlier Claude documents (apply when merging or close those PRs)
1. PR #229, Phase 6 lists dark mode as optional: **wrong**, it is required (D5).
2. PR #229 says "43 flat items": the sidebar has **35 items in 7 groups** (5.1).
3. PR #229 says "10 real screens": ten were rendered, **seven** committed (2.12).
4. PR #229 Done-when says "no horizontal scroll at 390px": replaced by 5.5 (768px and 320-equivalent zoom; phones not a design target).
5. PR #229 type scale "17/15/13": replaced by 24/18/15/14/13 (D10).
6. PR #229 "press scale .98": replaced by no press-scale in data views (D13).
7. PR #229 harness limitations: the fake server ignores filters and the script does not create the output folder or fail on errors (10.4).
8. PR #231 uses short URL codes (`/hi`): replaced by full tags (`/hi-IN`) (D26).
9. PR #231 sentence "Admin: cookie only" stays; the ChatGPT proposal to prefix admin URLs is rejected (D27).
10. PR #231 "fallback `locale -> en`" for content stays; DB content keys stay language-only (D28).

### 11.6 Source map (where each idea came from)
1. Apple-feel principles, motion, accessibility baselines, performance thresholds, phone vs reflow nuance: ChatGPT report A, adjusted by Claude (D2, D4, D13).
2. Full-tag locale identifiers, `user_lang()` finding, cookie plus profile persistence, PWA and notification scope: ChatGPT report B (D26, D29, 7.11); `user_lang()` verified by Claude.
3. Permission, dialog, autosave, export queue, type drift, analytics timezone, documentation drift findings: ChatGPT report C, **verified by Claude** where tagged [V] in Part 2.
4. Measured formatting matrix, lakh/crore pinning, compact formatter, plural zero rule, font availability, `noindex` for machine translation, harness: Claude (PR #229, #231).
5. Colour values, density and responsive reconciliation, 6-group navigation, work-item breakdown, Radix recommendation reconciliation: Claude, in this file.

### 11.7 Change log
1. 2026-12-10: first complete version (Parts 0 to 11), merging the sources above. Implementation not started.
