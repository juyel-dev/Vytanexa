# Vytanexa Admin — Reconciled Master Plan (18 December 2026)

**Status:** Approved by owner on 18 December 2026, including the incremental-fallback directive (A14). PR disposition and implementation wait for a separate explicit instruction.
**Canonical base:** `docs/design/FINAL-PLAN-ADMIN-APPLE-FEEL-AND-I18N.md` (PR #243, decisions D1–D43, Parts 2–11).
**Amendment source:** `VYTANEXA-ADMIN-IMPLEMENTATION-PLAN-2026-12-18.md` (workspace-shell direction), owner answers and directives of 18 December 2026.
**Rule:** Where this document conflicts with #243, this document wins (it amends specific decisions only). Everything else in #243 stands unchanged. Where it conflicts with the 18 Dec workspace-shell document, this document wins. No application code, branch, PR, DB row or deployment is changed until the owner gives a separate explicit instruction.

---

## 1. Owner decisions recorded 18 December 2026

1. **Canonical basis:** #243's D1–D43 remain the foundation (tokens, dark mode, density, i18n architecture, accessibility, trust/backend rules, page-family plans). The 18 Dec **two-panel healthcare operations workspace shell** is adopted as a formal amendment to #243 (Parts A1–A14 below). Write the reconciled plan first, get sign-off, then code.
2. **Admin default language:** English (`en-IN`) default for both apps, with a cookie-based 12-locale switcher (full BCP 47 tags). This supersedes the "Bengali-first" wording in the 18 Dec plan. `#243` `D26`/`D27` stand. **Translation is not a gate for shipping:** the fallback system ships first; while English is incomplete, every missing English key/file keeps showing Bengali, the build never fails for missing translations, and migration to English proceeds gradually (A14, §5.4, §5.6).
3. **First batch of work:** quick wins **#250–#257** first, one small PR each; then foundations and the shell. Harness reliability (P0-1) runs alongside because every visual checkpoint needs it.
4. **PR / merge / deploy policy:** the agent opens PRs; **nothing is merged or deployed without an explicit owner instruction**. One concern per PR (D43). Each PR reports typecheck, i18n check, unit tests, and local verification.
5. **QA data:** use `tools/admin-visual-harness/` (fake Supabase fixtures) + the current authenticated `super_admin` session. Do **not** write test rows to production Supabase. Role-specific real-DB QA waits for owner-provided test accounts or a staging DB.
6. **Carried forward unchanged from #243 / prior owner decisions:** desktop + tablet are the design target, but nothing may be blocked or clipped below 768px (400% zoom = 320 CSS px); dark mode is required; Comfortable density default with a Compact switch; editors draft / admins publish; the fail-closed audit list; data-export roles and retention; safety-relevant feature flags; the owner translates with ChatGPT while engineering builds tooling.
7. **Incremental-by-design for any large effort (18 Dec 2026):** anything requiring extensive manual completion (translations, 45-page migration, 244 colour-utility fixes, 13 overlays, 50-row queues) is delivered as a system: a fallback/adapter keeps the working path alive, automation/codemods/shared primitives do the repetitive work, coverage is measured, and migration proceeds per key/namespace/file/route. No big-bang completion gate, except security/validation rules.

---

## 2. Summary of amendments to #243

| # | Topic | Effect on #243 |
|---|---|---|
| A1 | Two-panel shell (Primary rail + Context nav) | Replaces D22 single 6-group sidebar; amends D25 |
| A2 | TopBar, breadcrumb, inert controls | Amends D23 |
| A3 | Command palette (route-first, entity later) | Amends D23 timing; adds S8 |
| A4 | Attention panel + nullable count contract | Extends D20 |
| A5 | Single account menu; `/settings` clarity | Reconciles #310 with D27/D32 |
| A6 | Tokens — no parallel `admin-*` palette; dark parity | Amends F2/D8/D9, rejects 18 Dec hex palette |
| A7 | Typography and fonts | Confirms D7, applies F1/#251 |
| A8 | Density and table rows | Confirms D4, adopts 44–48px comfortable spec |
| A9 | Inspector = shared Detail Sheet | Merges 18 Dec inspector with PT-7 |
| A10 | Responsive matrix and zoom | Amends D2 / 5.5 |
| A11 | Route/API inventory and counting | Fixes 47 vs 45 and 82 vs 68 drift |
| A12 | Shell rollout flag, checkpoint screens, PR size | Extends D43 and Phase 0 |
| A13 | Capability model + known permission defects | Confirms D24; attaches #258/#250 gates |
| A14 | Incremental fallback (i18n + large efforts) | Amends owner decision 2 / Track I; adds §5.6 |

---

## 3. Amendments (normative)

### A1 — Two-panel shell navigation (amends D22; amends D25)

Replace the single 240px sidebar (and the three-mode sidebar control from PR #310) with a **64px Primary rail + 248px Context panel**:

- **Primary rail (64px):** one Lucide icon + tooltip per work area, quiet tinted active indicator. Six areas: Overview, Directory, Moderation, Content, Business, Control. The rail is always icon-only on desktop/tablet; no hover-expand mode is needed. The logo sits at the rail top; no repeated "Vytanexa workspace" labels elsewhere in the chrome.
- **Context panel (248px):** lists the destinations of the selected area in labelled groups. It is independently collapsible (persisted per user); at ≥1280px default expanded, at 1024–1279px default collapsible; it always re-opens the group that contains the current route on every route change (active route wins over saved last group).
- **Navigation map (all 45 dashboard routes stay reachable; no route removed or merged):**
  - Overview — Overview: `/`
  - Directory — Doctors & profiles: `/doctors`, `/doctor-claims`, `/doctor-reviews`, `/doctor-photos`, `/doctor-listings` · Facilities & locations: `/hospitals`, `/locations`, `/categories` · Health services: `/blood-donors`, `/ambulance`
  - Moderation — Community review: `/moderation/reviews` · Question & answer: `/moderation/qa`, `/moderation/answers` · Reports: `/moderation/reports`
  - Content — Editorial: `/articles`, `/pages`, `/pages/[id]/submissions` · Health reference: `/symptoms`, `/test-catalog`, `/qa` · Community content: `/polls` · Publishing: `/notifications`
  - Business — Enquiries: `/leads` · Revenue & promotion: `/subscriptions`, `/ads`
  - Control — Platform: `/analytics`, `/audit-log`, `/settings` · Access & automation: `/admins`, `/agent` · Protected controls: five `/god-mode/*` screens (super_admin; visually set apart inside Control, per #243 §5.2)
- **Do not confuse routes:** `/doctor-reviews` (profile changes) stays separate from `/moderation/reviews`; `/qa` (official doctor answers) stays separate from `/moderation/qa` (question moderation). Labels must make the distinction obvious in every live locale.
- **Interaction and a11y:** one click opens a destination; group disclosure buttons only expand/collapse (`aria-expanded`, `aria-controls`). Current route uses `aria-current="page"` on a real link. Use plain navigation lists + disclosure buttons — do **not** use `role="tree"` unless the complete APG tree keyboard model is implemented. Rail tooltips + accessible names for icon-only controls. No fake workspace/project/environment/tenant/branch selector. God Mode stays permission-gated. Focus is visually distinct from selection.
- **Bulk/sticky bars:** no literal offsets. Shell width is exposed as CSS variables (e.g. `--rail-w`, `--context-nav-w`) set by the layout; fixed elements/bulk bars read them or sit inside the workspace. Replaces `--sidebar-w` from D25.
- **Account identity is not duplicated in the shell footer.** Sidebar footer shows only context-panel collapse / shell controls (see A5).

### A2 — TopBar (amends D23)

- Height 60px. Left: route-aware breadcrumb/title derived from the nav model (e.g. Control › Audit log), plus the context-panel drawer trigger on tablet/mobile. No "Vytanexa" eyebrow/brand repetition in breadcrumbs or page headings.
- Right: global search trigger (Ctrl/Cmd+K) **when the palette ships**; attention bell **only when real role-scoped counts are wired**; one avatar trigger for the account menu.
- Controls that are not implemented are **removed or disabled with an explaining tooltip** — never rendered as live-looking placeholders. During the interim before the shell PRs, #255 fixes the current TopBar the same way.

### A3 — Command palette (amends D23 timing)

- Opens with Ctrl/Cmd+K (and from the TopBar search trigger); combobox/listbox semantics; focus moves into the input, Escape closes and returns focus to the invoking control; options are not in sequential Tab order in a way that traps keyboard users; no options when closed.
- **Stage 1 (ships with shell discovery PR): route search only** across all destination routes, filtered by the capability model (S1). No actions in the palette until actions can be capability-checked.
- **Stage 2:** entity lookup (doctors, hospitals, etc.) only after a role-enforced server search API exists; never filter an unfiltered payload client-side; results must not expose records the active role cannot open.
- Recent destinations only if a reliable local mechanism exists. No fake voice/workspace/action entries.

### A4 — Attention panel and count contract (extends D20)

- Bell/attention surface ships only with real, role-scoped data. Counts must be typed **`number | null`** (or equivalent result union): `null` renders a neutral "count unavailable" state; a failed read is logged and never displayed as `0`. Applies to `getModerationBadgeCounts()` and every new attention query.
- Initial sources: pending moderation queues (reviews, questions, answers, reports), doctor claims/profile changes/photo submissions/listing requests, new leads, pending agent approvals — each added only when its query is role-authorised and validated. Define freshness per source (request-time total, revalidated after mutations / `router.refresh()`, manual retry); label request-time totals honestly.
- The existing `count ?? 0` pattern (#243 verified; see `lib/moderation-counts.ts`) is replaced, not wrapped.

### A5 — Single account menu; `/settings` clarity

- **One account menu** anchored to the TopBar avatar (header: name + email + role): role-switch section (current role checked; other roles stay Coming Soon until a server-side active-role/multi-role model exists), Theme (System / Light / Dark — functional once F7 lands), Language (only offered/live locales; English can go live progressively with the A14 fallback, others when `live`; Track I), Account / Feature previews / Changelog (Coming Soon tags), Settings / Help (Coming Soon), Sign out via the existing POST route. Deliberately no Timezone or Upgrade rows.
- The sidebar footer is **not** a second account menu. From PR #310, port: Lucide icon keys/resolver, `useMenuDismiss` + Coming Soon primitives, sign-out POST handling, focus-visible patterns, accessible names. Drop the three-mode sidebar control and duplicated footer identity.
- **`/settings` edits public/user-app settings (`app_settings`)**, not admin-app preferences. Label it unambiguously ("App settings") inside Control › Platform. A separate admin-account settings page does not exist; do not link to `/settings` from account items.

### A6 — Tokens (amends F2/D8/D9; rejects the 18 Dec hex palette)

- Reuse the shared scales: `brand` 50/500/600/700 (and complete missing steps additively, per #252), `life`, `accent`, `emergency`, `neutral`, `tier`. Do **not** introduce a parallel `admin-brand` / `admin-canvas` palette of near-duplicates; components use Tailwind semantic tokens, not raw hex.
- Add only what contrast and semantics genuinely require: darker semantic **foreground** tokens for success/warning/danger/muted text on white/tinted surfaces (WCAG 2.2 AA: 4.5:1 normal text, 3:1 large text and UI boundaries/focus). Verify a machine-checked fg/bg pair matrix, in light and dark.
- Dark mode is required (D5): every semantic token and shell surface gets light + dark values; `data-theme`, `color-scheme`, no-flash script, System/Light/Dark saved per user. The theme editor's runtime `theme_colors` (web) and Admin tokens must be documented as separate scopes (F2-b).
- No uppercase-transformed table headers; Bengali/Indic line-heights must not use Latin values.

### A7 — Typography and fonts (confirms D7; applies #251)

- Load fonts via `next/font` (self-hosted): **Plus Jakarta Sans** for Latin, **Noto Sans Bengali** for Bengali now; CSS variables wired into `font-sans` / role-aware stacks; only the default font preloaded; subsequent scripts (Track I) add their own Noto families. The current `globals.css` declares 'Plus Jakarta Sans' but nothing loads it; the shared `bengali-*` tokens reference undefined `--font-bengali-*` variables — both are fixed by F1/#251.
- Explicit roles: display, section/card title, body/table, label, helper/metadata, numeric KPI (tabular numerals), monospace IDs. Body/table 14/22px; helper 12/18px; page title 24/32px; Card 14–15/22; no 12px body content (per #243 D10).

### A8 — Density and table rows (confirms D4)

- **Comfortable (default):** table rows 48px (media-rich 56–64px), standard controls 40px desktop / 44px touch-first, sections 24px apart, card padding 16–20px, outer padding 24px desktop / 16px tablet / 12–16px mobile.
- **Compact (switch):** uses existing `row-compact` 40px and reduced cell padding; persisted per user, available only after F8. No hover-only actions; row controls reachable by keyboard and touch.

### A9 — Inspector / Detail Sheet (merges 18 Dec inspector with PT-7)

- One shared right-side pattern: 340–380px at ≥1280px, overlay drawer below 1280px. It shows identity/status, triage-needed fields, source + last update time, related entity, safe role-authorised actions, and always an "Open full record" link. It is not a second inconsistent edit form.
- Explicit preview trigger; inspector selection must not conflict with checkbox/bulk selection. Prove it first on Doctors and one moderation queue; opt out of pages where it merely duplicates the detail screen.

### A10 — Responsive matrix and zoom (amends D2 / 5.5)

- ≥1440px: rail + context panel + workspace; inspector optional panel/drawer.
- 1280–1439px (previously unspecified): rail + context panel (collapsible, default expanded); inspector overlay; content must preserve comfortable table width.
- 1024–1279px: rail + context panel (collapsible, default collapsed or drawer per measurement); inspector overlay drawer.
- 768–1023px: 64px rail stays; context panel becomes an off-canvas drawer opened from TopBar; inspector overlay.
- <768px: compact TopBar + navigation drawer (rail areas + context destinations); no "desktop only" block, no clipping; at 400% zoom (320 CSS px) every workflow remains operable. Tables become labelled record cards or horizontally scrollable only where beneficial; forms stack. Phones are not a primary design target but must not be a dead end.
- Design and verify at 1440, **1366×768**, 1280, 1024, 768, 390, plus **125% and 150% browser zoom** (common on 1366 laptops). Motion 120–220ms, ease-out, no spring overshoot on controls; `prefers-reduced-motion` collapses motion to immediate/minimal.

### A11 — Route/API inventory and counting (fixes document drift)

Canonical counts as of `origin/main` `0d76384`:

- **47 admin app pages** = 45 `(dashboard)` pages + `(auth)/login` + `(auth)/oauth/consent`. "#243: 47 pages" and "18 Dec: 45 pages" are different scopes; dashboard page waves cover the 45.
- **83 route handlers** = 68 under `/api/admin/**` + 15 other admin app routes (agent/auth/oauth helpers). "#243: 82" was re-measured at 83; use the route/method matrix (`docs/admin-audit/ADMIN_ROUTE_METHOD_MATRIX_2026-12-18.md` from PR #317) as the working artefact and keep it current.
- The route/method matrix must list, per exported method: authentication, role/capability, same-origin/CSRF where cookie-auth writes need it, Zod/schema validation, audit coverage, response statuses, idempotency/double-submit protection for side effects, and sensitive-data exposure. UI visibility is never the security boundary.

### A12 — Shell rollout, checkpoint and PR size (extends D43)

- The new shell ships behind a feature flag / preview route (existing pages usable until approved). No broad CSS-override stacking, no `!important` patches. Rollback is immediate; old shell removed when adopted.
- **Visual checkpoint before page migration:** Dashboard, Doctors, one Moderation queue, **and the widest table screen** (e.g. Leads/Test Catalog) at 1440, 1366×768, 1280, 1024, 768, 390; light and dark; keyboard-only pass; reduced-motion; contrast pair report; no dead controls; no console errors/failed requests.
- PR #317 is 17 files / ~2,859 added lines; D43 asks one concern and ~400 lines. Split it after sign-off into: (a) docs + route/method matrix; (b) two-panel shell base + nav model + layout + a11y (replacing old Sidebar cleanly, not leaving a dead module); (c) TopBar + account menu; (d) command palette + attention counts; (e) Doctors inspector + dashboard composition. Each with before/after screenshots and tests.
- The shell PR must carry the fixes whose premise it breaks: ModerationShell/bulk bars width variable (#256 → `--rail-w`/`--context-nav-w`), accessible names (#253), valid focus rings (#252), font (#251), tokens/dark mode. Do not defer them to Phase 2.

### A13 — Capability model and known permission defects (confirms D24; attaches #258)

- Before capability-driven nav visibility ships, fix the verified disagreement: UI `roleAllows()` ignores `admin_users.permissions` overrides while API routes honour them; `ArticleForm` hard-codes `isEditor = false`. One capability model (`can()`) drives nav visibility, page guard, button visibility, mutation API guard, and per-user overrides. Editors draft, admins publish.
- Role switching in the account menu stays Coming Soon (single role per `admin_users` row today; real switching needs a server-side active-role model). No fake switching.
- Server-side gates stay explicit per route handler; never inferred from navigation metadata.

### A14 — Incremental fallback and progressive migration (owner directive, 18 Dec 2026)

- **i18n resolution is per key at runtime, never a build-time completeness gate.** Fallback chain: requested locale → `en-IN` → `bn-IN` → safe developer-visible fallback (never a crash and never a raw key in production UI). A file/namespace/locale may contain only translated keys; missing keys resolve from the next language in the chain.
- **English migration is progressive:** any file not yet converted to message keys keeps its Bengali text unchanged; any converted key without an English translation keeps showing Bengali via `bn-IN`/fallback. A mixed English/Bengali Admin is an accepted interim state. The English default may be enabled once the resolver + core extraction are in place, not only after 100% coverage.
- **Other locales use the same system:** any locale X resolves X → `en-IN` → `bn-IN`; a locale appears in the switcher only when it is marked live (`live` gate and human review for patient-facing medical/emergency/legal content still apply per D33). No placeholder locales; build never fails because a translation is missing.
- **Build/CI rule:** missing translations are never build errors. `i18n:check` validates structure (JSON parse, key shape, ICU/placeholder parity, no key collisions) and produces a **coverage report** (translated/total per namespace, per locale, plus untranslated key list for ChatGPT export). Coverage is advisory/progress-tracking, not a failing gate. Structural errors, type errors, tests and security checks still fail hard.
- **Generalisation — incremental-by-design framework (§5.6):** for any large-effort work, ship the mechanism first (fallback/flag/adapter + automation + coverage metric + rollback), keep the old path working until the new one is verified, and migrate in small slices. Fallbacks apply to *migration completeness only*, never to security, authorisation, validation, audit, failed reads or write results (those stay fail-closed per #243).
- **No false progress:** coverage comes from real catalogue/file scans; an unavailable/unextracted string is counted as Bengali/untranslated, never as 100%.

---

## 4. What remains unchanged from #243

- D1–D21 principles, data-state model (loading/empty/no-results/error/stale/conflict/offline; failed reads never become 0/all-clear; optimistic updates only for reversible actions), D24 capability model, D26–D34 i18n architecture (with the 18 Dec confirmation of English default and A14 fallback), D35–D40 trust/backend rules, D42 harness reliability, D43 PR rules.
- Parts 2–11: verified current state, design system specification (as amended), component/pattern plans, page-family plans for all 45 dashboard routes, i18n final architecture, backend/security/trust, quality gates, risks.
- All existing routes, URLs, role restrictions, business rules and audit trails remain; no DB migration for visual changes.
- 18 Dec non-negotiables: no fake controls; no false success or false zero; real operators first; standalone demo is a visual direction only; do not merge PR #311.

---

## 5. Reconciled roadmap

### 5.1 Immediate — docs and disposition (owner go-ahead needed for merge/close)

1. Merge PR #243 (docs-only, CI green, mergeable) as the base; close #229 and #231 as previously stated by the owner.
2. Add this document as the amendment/bridge in docs; update epic #267 to reference it; apply "superseded by" banners / stale-comment fixes (#266).
3. Close PR #311 as rejected (never merged).
4. PR #317: keep Draft; remove "accepted blueprint" wording; split per A12 and rebase on merged docs.
5. PR #310: supersede and close after porting its reusable pieces (A5) into the shell work; if the owner prefers, merge nothing from it separately.
6. Keep #250–#266 open; map each into the phases below.

### 5.2 Track Q — Quick wins (first coding batch, one PR each)

Each is a separate small PR against `main`, with typecheck + i18n check + tests + local verification; no merge until owner instruction. New/changed copy uses message keys, not hard-coded strings.

| Issue | Fix | Acceptance |
|---|---|---|
| #250 | Autosave checks the HTTP result (`ArticleForm`, `PageBuilder`) and uses the same save path as manual save | States Saved (time) / Saving / Failed (Retry) / Unsaved changes; local edits never cleared on failure |
| #251 | Load Plus Jakarta Sans + Noto Sans Bengali via `next/font`, wire CSS variables/role stacks | Fonts actually loaded (`document.fonts`), only default preloaded, structure ready for other scripts |
| #252 | Fix undefined colour utilities (244 of 1,999, 65 files; `ring-brand-100` ×121): complete missing scale steps additively and/or migrate to valid tokens; add a guard test | No undefined Tailwind colour class; focus rings visible; guard catches new ones (warning first, error after F2) |
| #253 | Accessible names for every icon-only control (row menus, reorder, collapse); hit area ≥32px; collapse exposes `aria-expanded`/`aria-controls` | Names come from messages; keyboard/screen-reader usable |
| #254 | Minimal shared dialog a11y now: focus trap, focus return, `aria-describedby` in `ConfirmDialog`; next step Radix Dialog (PR-7) | Tab stays inside dialog; focus returns to trigger; Escape closes |
| #255 | Route-aware breadcrumb from nav model; Search/Bell disabled with explanatory tooltip or removed until real | Breadcrumb matches current route; no live-looking dead buttons |
| #256 | Replace `sm:left-[240px]` with shared width variable (interim `--sidebar-w`; shell phase uses `--rail-w`/`--context-nav-w`) | Bulk bar aligns in expanded/collapsed/rail states |
| #257 | Stable client-side id keys for chamber rows (not array index) | Add/remove/reorder keeps values attached to the right chamber |

Harness reliability (P0-1/D42) runs alongside Track Q so baseline screenshots exist before shell work.

### 5.3 Design track (phases from #243, updated)

- **Phase 0 — Baseline and decision freeze:** reliable visual harness, baseline screenshots (~25 screens at 1440 and 820), colour-class guard, raw-control/direction/hard-coded-string warnings, superseded banners, doc reconciliation (#266), this plan signed off.
- **Phase 1 — Foundations:** F1 fonts (#251), F2 complete colour scales + semantic CSS variables + fix every AA failure (F2-b theme scope check), F3 type scale + Indic line-heights, F4 spacing/radius/elevation tokens, F5 motion tokens + reduced-motion, F6 global `:focus-visible` ring, F7 dark mode, F8 density switch, F9 locale registry/facade types + per-key fallback resolver (A14).
- **Phase 2 — Primitives:** Radix dependency + gallery; Button/IconButton, Field/Input, Select, Checkbox/Radio/Switch, Badge, Card/Surface, Dialog/AlertDialog (migrate 13 overlays after ConfirmDialog), Sheet, DropdownMenu/Popover/Tooltip, Tabs/Segmented, Toast v2, Skeleton/Spinner/EmptyState, PageHeader/Toolbar, Pagination merge. Each one concern, gallery entry + a11y test.
- **Phase 3 — Shell (amended by A1–A5, A10–A14):**
  - S1 capability model (`can()`, overrides, editor draft/publish; #258)
  - S2 navigation model (six areas + context groups; all 45 routes; labels from messages; #258)
  - S3 two-panel shell base (PrimaryRail + ContextNav + layout; state persistence; ARIA; CSS variables; replace old Sidebar; shell flag)
  - S4 TopBar (route-aware breadcrumb/title, drawer trigger, no inert controls)
  - S5 single account menu (profile, role section, Theme, Language when offered/live, Coming Soon items, Sign out)
  - S6 responsive shell (drawer below 1024/768, zoom, touch targets, no clipping)
  - S7 family-level `loading.tsx` / `error.tsx`
  - S8 command palette stage 1 (route-only, role-filtered) + attention panel with nullable counts (A3/A4)
  - S9 bulk bars / fixed elements consume shell width variables (#256 final form) + shell checkpoint & rollout flag
- **Phase 4 — Patterns:** DataTable v2 (semantics, sticky header, density, one pagination, visible row menu, built-in states), Form pattern / SaveStatus / unsaved guard / autosave contract (#250 final form), Moderation Queue refresh, Review Workspace, List Manager, Nested Repeatable (#257 final form), Detail Sheet/Inspector (A9), Dashboard pattern, DataState + ConfirmImpact. Fix 50-row queue caps with stable server pagination and exact status counts as part of the queue/directory work (Phase 4/5; do not leave hidden caps).
- **Phase 5 — Page migration waves (45 routes):** W1 overview + settings + system pages; W2 list managers; W3 directory entities; W4 queues (+ new data export queue, #260); W5 content editors; W6 system/business. Each wave uses the new shell/primitives and adds URL-preserved filters/pagination where missing.
- **Phase 6 — Craft:** micro-interaction timer pass, undo toasts for reversible actions only, command palette stage 2 (entity lookup once role-enforced API exists), microcopy English first then Bengali/Urdu review, charts + accessible alternatives, Indic/Urdu visual tuning.
- **Phase 7 — Release gates:** axe on ~25 screens light + dark; manual keyboard + screen-reader pass on 10 key flows; visual regression at agreed widths/themes/densities/locales; performance measurement against budget; production builds; security regression checklist; shell flag removed only after sign-off.

### 5.4 Track I — i18n (D26–D34 as confirmed; A14 applies)

- Foundation: locale registry (12 full tags), **per-key runtime fallback resolver** in `@vytanexa/i18n` (requested locale → `en-IN` → `bn-IN`), formatting layer (en-IN grouping, Latin digits default, K/L/Cr formatter, Asia/Kolkata display), typed messages, per-script fonts, structural validation + advisory coverage report, replace `toBengaliDigits` / `formatRelativeTimeBn` call sites, fix `user_lang()` (#259) and DB content-language mapping.
- **Admin extraction (progressive, not big-bang):** extract ~1,290 hard-coded Bengali strings / 186 files into message keys **file by file / namespace by namespace**; files not yet extracted simply continue rendering their Bengali text. English catalogue accepts partial files; missing English keys fall back to `bn-IN` at runtime. `i18n:check` reports per-namespace/locale coverage and never fails the build for missing translations.
- **Translation workflow:** export untranslated keys (with Bengali source + context) → owner translates with ChatGPT → validated import (JSON + ICU placeholder parity) → coverage update. No manual code edits for translation.
- **Switcher / default:** Admin cookie-based switcher in the account menu (only locales actually being offered; English becomes available with the fallback resolver; other locales appear when `live`). Default can move to `en-IN` as soon as resolver + core namespaces/extraction seam are in place; the remaining files stay Bengali until migrated. Patient-facing medical/emergency/legal content keeps human review (`live` gate, `noindex` until reviewed, D33).
- **DB content:** `*_translations` keeps language-only keys; resolution falls back locale → en → bn per field; existing `user_lang()` bug (#259) fixed before new locales go live.
- Web: URL-prefixed `localePrefix: 'as-needed'` full tags, switcher with endonyms + suggestion banner (never forced redirect); RTL for Urdu; content tier and review gates; same fallback chain locale → English → Bengali.

### 5.5 Track B — Backend / trust (verified issues #258–#265)

- #258 capability/permission model; #259 user_lang; #260 data export queue; #261 stop returning raw DB error.message (63 API places) and rendering it (13 UI places); #262 fail-closed audit for the high-risk list; #263 Asia/Kolkata analytics buckets + chart text alternatives; #264 regenerate DB types (remove `as never` workarounds); #265 confirmation + rollback for high-impact feature flags; #250 autosave contract; #266 docs/comment reconciliation. Each is its own PR; do not mix with visual-only PRs.

### 5.6 Incremental-by-design framework (applies to every large-effort item)

Owner directive (18 Dec 2026): any work that would take a long time to finish completely is handled by building the system/mechanism first and migrating gradually, never by a big-bang completion gate.

**General pattern**
1. **Ship the mechanism first:** runtime fallback/adapter/flag, extraction/codemod/generator, shared primitive, coverage report, rollback path.
2. **Keep the old path alive:** new-over-old precedence per key / file / route / component; incomplete areas keep their current working rendering/behaviour.
3. **Automate repetition:** codemods and guard scripts instead of hand-editing dozens of files; templates + shared primitives instead of per-screen rewrites; generators for the route/method matrix and permission tests.
4. **Measure real coverage:** per key/namespace/file/route counts from actual scans; report as CI artifact/dashboard; an unextracted/missing item is never counted as done.
5. **Migrate in slices:** pilot one namespace/screen/queue; prove; then scale by wave. One concern per PR (D43).
6. **Fallback scopes only migration completeness:** never use fallback for auth, permissions, validation, audit, failed reads, or failed writes; those stay fail-closed (#243 D20/D36).

**Where this applies now**
- **i18n (A14):** message fallback chain + per-file extraction + coverage report; mixed English/Bengali interim accepted; other locales use English fallback then Bengali.
- **Colour utilities (#252):** codemod undefined shades to valid tokens + additive scale steps + guard script (warn → error after F2) rather than hand-editing 65 files; pages unaffected until touched.
- **Overlays/dialogs (#254):** minimal accessibility fix in `ConfirmDialog` now; shared Radix Dialog/Sheet primitive later; migrate the 13 overlays family by family — un-migrated overlays keep working.
- **Queues (#250–#257, 50-row caps):** one reusable pagination + nullable-count helper; pilot on one queue, then roll out; old queue stays functional until switched.
- **Page waves (45 routes):** new shell behind flag/layout; un-migrated pages remain complete and usable in the new shell; migrate by wave with a coverage list.
- **Permissions/audit/security (#258–#265):** route/method matrix as the coverage map; fix by handler family behind tests; never fall back to a less-safe path to hide an incomplete migration.
- **Web 12 locales:** registry + fallback + `live` gating; content translated incrementally per field/row; unreviewed medical/emergency text never goes live on machine translation alone (D33).

---

## 6. PR disposition (proposal for owner approval)

| PR | Proposal |
|---|---|
| #243 (FINAL Apple-feel + i18n plan, docs-only) | Merge first (after owner instruction); then close #229 and #231 as previously stated |
| #229, #231 | Close after #243 merges (content already included in #243) |
| #311 (rejected prototype, Draft) | Close as rejected; do not merge |
| #310 (sidebar polish, open, CI green) | Supersede: port Lucide icon resolver, Coming Soon/menu primitives, sign-out POST + dismiss hook, focus/aria patterns into shell PRs; close after porting. Its separate account footer menu and three-mode sidebar control are dropped (A1/A5) |
| #317 (workspace shell foundation, Draft) | Keep Draft; remove "accepted" wording; split per A12; rebase on merged docs; keep as Phase 1 shell base only after the amendments above |
| Epic #267 + #250–#266 | Keep open; #267 links this master plan; child issues map to Track Q / foundations / shell / Track I / Track B |

---

## 7. Risks and dependencies

1. **Admin English default is large:** ~1,290 hard-coded Bengali strings / 186 files plus current `bn` namespaces. Mitigation: A14 fallback resolver + per-file extraction + advisory coverage report; missing English shows Bengali at runtime, build never fails for missing translations, migration proceeds gradually; mixed English/Bengali interim is accepted.
2. **Two-panel shell costs width:** 312px of chrome at 1440; preserve comfortable tables at 1366/1280 by collapsing the context panel / moving it to a drawer; inspect the widest table in the first checkpoint.
3. **Permission drift (#258) blocks truthful nav/attention/palette:** capability model lands before those surfaces expose role-filtered counts/routes.
4. **Nullable counts and freshness:** attention/bell only with typed `number | null`, role scoping, mutation refresh, and no `count ?? 0` fallback.
5. **Role QA needs accounts:** mock harness + super_admin only; real role-by-role checks wait for owner-provided test accounts/staging.
6. **PR #317/310 conflict:** touching the same three files (`nav.json`, `Sidebar.tsx`, `nav-config.ts`) — port/split before both land; never merge both as-is.
7. **Harness limits:** the existing Playwright/fake-Supabase harness has known defects (D42/P0-1); fix before relying on visual gates.
8. **Framework age:** Next 14 / next-intl 3.26 stay; upgrade is a separate project (#181/#209).
9. **Partial-translation UX:** a mixed English/Bengali Admin is accepted during migration; keep message coverage reports visible so remaining Bengali files are tracked and migrated, and never hide missing translation as "done" or raw keys.

---

## 8. Owner sign-off checklist

- [x] Approve this reconciled plan as the bridge between #243 (canonical base) and the 18 Dec workspace-shell direction (amendments A1–A14).
- [ ] Approve PR disposition: merge #243 → close #229/#231; close #311; close #310 after porting listed pieces; keep #317 Draft and split/rework it.
- [x] Approve A14 incremental fallback: requested locale → `en-IN` → `bn-IN` per-key runtime fallback; missing translations never fail the build; English default ships progressively with Bengali fallback; other locales fall back through English then Bengali; partial files stay Bengali.
- [x] Approve incremental-by-design framework (§5.6) for all large-effort items.
- [ ] Confirm the single TopBar account menu (no duplicated sidebar-footer account menu).
- [ ] Approve first coding batch = Track Q (#250–#257) + harness P0-1, one small PR each, no merge until instructed.
- [ ] Confirm QA data policy: mock harness + current super_admin session only; no production test rows.

---

## 9. Reference map

- Base plan: PR #243 `docs/design/FINAL-PLAN-ADMIN-APPLE-FEEL-AND-I18N.md` (D1–D43; Parts 2–11); companion docs from #229 (`ADMIN-APPLE-FEEL-AUDIT-AND-PLAN.md`) and #231 (`I18N-12-INDIAN-LOCALES-PLAN.md`) included in #243.
- Workspace-shell amendment source: `VYTANEXA-ADMIN-IMPLEMENTATION-PLAN-2026-12-18.md` (attached, 18 Dec 2026); route/method matrix: `docs/admin-audit/ADMIN_ROUTE_METHOD_MATRIX_2026-12-18.md` (in PR #317); notes: `docs/admin-audit/ADMIN_WORKSPACE_FOUNDATION_2026-12.md` (in PR #317).
- Incremental fallback directive: owner message 18 Dec 2026 (A14/§5.6): translate incrementally with Bengali fallback until English is complete; other languages use English fallback; build must not fail on missing translations; apply the same smart incremental approach to other large efforts.
- Tracking: epic #267; verified issues #250–#266; rejected prototype #311; shell PR #317; sidebar-polish PR #310; production baseline `origin/main` `0d76384` (18 Dec 2026).
- Verified on 18 Dec 2026: 47 admin app pages (45 dashboard + 2 auth), 83 route handlers (68 `/api/admin` + 15 other); admin loads no web font; `ring-brand-100` ×121; `ModerationShell` literal `sm:left-[240px]`; `count ?? 0` in `moderation-counts.ts`; `ArticleForm.tsx` `isEditor = false`; `ConfirmDialog` no trap/restore; PR #243 CI green, mergeable; #229/#231/#243 all still open.

*Prepared and approved 18 Dec 2026 as the reconciled plan. No application code, branch, PR, database or deployment was changed.*
