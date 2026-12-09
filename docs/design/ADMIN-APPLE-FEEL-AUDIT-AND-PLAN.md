# Admin "Apple feel": audit and plan

Status: proposal for review. **No application code changes in this PR.**
Evidence: 10 real screens rendered locally (screenshots in `docs/design/admin-audit/`, harness in
`tools/admin-visual-harness/`), plus metrics measured in the browser and in source.
Date: 2026-12-09.

## 1. Verdict

The admin is **functional and calm, but not crafted**: a clean white-on-grey layout with a sound
type scale on paper, undermined by (a) tokens that do not resolve, (b) no shared component layer,
(c) almost no motion, depth or feedback, and (d) a shell that does not adapt. "Apple feel" is the sum
of many small, consistent decisions; today every screen makes them again, differently.

| Dimension | Score /5 | Main evidence |
|---|---|---|
| Typography | 1.5 | No web font loads on any page (`document.fonts` empty); Bengali (all admin copy) falls to the OS font |
| Colour and tokens | 2 | 244 of 1,999 colour utilities (12%) reference shades that do not exist, in 65 files |
| Components and consistency | 2 | 5 shared UI components vs 245 raw `<button>`, 225 `<input>`, 46 `<select>`, 15 hand-made overlays; 31 distinct primary-button class strings |
| Motion and feedback | 1.5 | 14 `transition` uses, one duration (200ms), `motion-reduce` 0, `active:` states rare, no press feedback |
| Depth and materials | 1.5 | Flat: at most 1 distinct shadow per page; no translucency; sidebar and top bar are opaque white |
| Iconography | 2 | 35 colour emoji in the sidebar next to Lucide elsewhere (32 files); duplicates and mismatches |
| Accessibility | 2 | Contrast failures, 120 `outline-none` vs 8 `focus-visible`, icon-only buttons without names, 3 of 15 overlays are dialogs |
| Responsive | 1 | At 390px the 240px sidebar leaves ~150px for content; no drawer |
| States (empty, loading, error) | 2.5 | One generic skeleton, one error boundary, plain-text empties |
| Navigation and IA | 2.5 | 43 flat items; breadcrumb always says "ড্যাশবোর্ড"; group and item share one label; 4 Latin-only labels in a Bengali menu |
| **Overall** | **about 2.0** | Good bones, little craft |

## 2. What is already good (keep)

- Calm neutral canvas (`#F4F5F7`) with white cards and a single blue accent: right base for an Apple look.
- A real type scale exists (`admin-h1..small`) and 46 of 50 pages use the same `<h1>` class.
- `ConfirmDialog` (30 users), `StatusBadge`, `DataTable` (9 users) and the category modal are decent seeds for the primitives.
- Server-rendered pages, route-level `loading.tsx`, i18n plumbing, role-aware nav, a documented spec (A01..A07).

## 3. Root causes (in order of leverage)

### R1. Tokens that silently do nothing
- `brand` has 50/500/600/700, `life` 50/600/700, `emergency` 50/500/600. Code asks for `ring-brand-100` (121 uses, so **every focus ring is invisible**), `text-emergency-700` (46), `border-emergency-200` (21), `bg-life-100`/`bg-brand-100`/`bg-emergency-100` (23). Confirmed with a real Tailwind build: no CSS is generated.
- Several of my own recent PRs copied this pattern; the fix below repairs them too.
- Contrast on the colours that do exist: sidebar group labels 2.54:1, helper text (`neutral-400` on canvas) 2.33:1, green text on white 2.84:1, white on green button 2.84:1, amber on white 2.15:1, `neutral-500` on canvas 4.43:1. All below WCAG AA.

### R2. No typography
- `globals.css` names "Plus Jakarta Sans" but nothing loads it (`apps/web` does, via `next/font`). Every admin page renders in the system font; Bengali uses whatever the OS ships (Vrinda/Nirmala on Windows). `uppercase tracking-wide` on group labels is meaningless for Bengali.
- Secondary text is 12px (62 text nodes on `/hospitals`, vs 112 at 14px); `text-[Npx]` hard-codes appear 104 times.

### R3. No component layer
- Control heights are scattered (`h-9` 190, `h-8` 62, `h-10` 60, `h-11` 19). Radii mix 4/12/16/20/pill. Native `<select>` and native checkboxes sit beside custom ones (Settings screenshot). Overlays are re-implemented 15 times in 13 files, 3 with `role="dialog"`.

### R4. Shell and IA
- Emoji icons (colour, platform-dependent) in the sidebar; "Doctor claims / changes / photos / Listing requests" are English in a Bengali menu; breadcrumb is static; the dashboard home shows one lonely card in a large empty page; `👋` in the title.
- Not responsive below ~1024px.

### R5. No motion or feedback language
- Nothing eases in, presses, or settles. Success is a toast; state changes pop. No reduced-motion handling at all.

### R6. States are afterthoughts
- Empty states are a grey sentence, loading is one generic pulse block, errors are red boxes. No optimistic updates or undo.

## 4. Screen findings (rendered, with mock data)

| Screen | What we saw |
|---|---|
| Dashboard `/` | One attention card, two plain stat cards, empty activity. Mixed Bengali/English inside one card ("নতুন লিড / New leads"). No hierarchy between KPI and context. |
| Categories | Stacked up/down arrows, a red trash button on every row, checkbox "হোমপেজে" with tiny label. Dense but busy; delete is the loudest thing on the row. |
| Hospitals | Standard table. Row menus are icon-only "…" buttons without accessible names (12 on the page); 4 unlabeled inputs; every status is a bordered pill; column header text is small and light. |
| Symptoms (mine) | "জরুরি" badge has no background (missing token), text hugs the left edge of the card, two heavy bordered buttons per row. |
| Settings | Native `select` and checkboxes; section titles at two different sizes; Save floats at the far right, detached from the form. |
| Category modal | The most polished surface (clear labels, icon grid, sticky footer). Missing: dialog role, focus trap, entrance motion. Use as the seed of the Dialog primitive. |
| Mobile 390 | Sidebar occupies 60% of the width; content is clipped. |

## 5. "Apple feel" translated into rules for Vytanexa

1. **Clarity**: one primary action per screen; 17/15/13px body scale (not 14/12 everywhere); generous line-height for Bengali (1.6+).
2. **Deference**: chrome recedes. Translucent sidebar and top bar (`backdrop-blur`), content on `surface`, never a border where whitespace works.
3. **Depth**: three elevations only (flat, raised, overlay) with soft, low-opacity shadows; one scrim style.
4. **Consistent geometry**: 4pt grid; radii 8 (controls), 12 (cards), 16 (sheets), pill (tags); control heights 32 / 36 / 44.
5. **Colour**: neutral surfaces, one accent, semantic success/warning/danger, each with 50-700 steps; text roles (primary, secondary, tertiary) that all pass AA.
6. **Motion**: 120ms (hover), 200ms (state), 320ms (sheets); ease-out for entrances, spring-like curve for sheets; interruptible; `prefers-reduced-motion` honoured.
7. **Feedback**: every control has hover, pressed (scale .98), focus-visible (2px accent ring, 2px offset), disabled and loading states.
8. **Icons**: one set (Lucide, 1.75 stroke, 16/20px); no emoji as UI.
9. **Language**: Bengali-first labels with Bengali font stack; English only for proper nouns and technical terms; one label per concept.
10. **Keyboard**: command palette (Cmd/Ctrl-K), visible shortcuts, full tab order, Esc closes, focus returns.

## 6. Plan (micro to macro)

Rules for every PR: one concern, under about 400 lines of change, before/after screenshots from the
harness, `npm test`, `npx tsc --noEmit`, `npm run i18n:check`, no behaviour change unless stated.

**Phase 0: safety net**
- P0.1 Add the visual harness (`tools/admin-visual-harness/`) and a baseline screenshot set. S
- P0.2 Lint/test that fails on undefined colour shades and on raw `<button>/<input>/<select>` outside primitives (starts as a warning). S

**Phase 1: foundations (tokens)**
- F1 Load fonts with `next/font` (Plus Jakarta Sans + a Bengali face) and set `--font-*`. S
- F2 Complete the colour scales (additive only, so `apps/web` is unaffected) and add semantic roles; fix every AA failure. M
- F3 Type scale (large title, title, headline, body, callout, footnote, caption) with Bengali line-heights. S
- F4 Radius, elevation, material and spacing tokens. S
- F5 Motion tokens and a global reduced-motion rule. S
- F6 Global `:focus-visible` ring. S

**Phase 2: primitives** (one PR each, with unit tests and a harness page)
Button/IconButton, Field + Input + Textarea, Select, Checkbox/Radio/Switch, Badge (replaces StatusBadge), Card/Surface, Dialog (focus trap, role, Esc, entrance) replacing the 15 overlays, Sheet, Menu/Popover/Tooltip, Tabs/Segmented control, Skeleton/Spinner, EmptyState, Toast v2 (stack, undo), PageHeader + Toolbar. About 14 PRs.

**Phase 3: shell**
- S1 Sidebar v2: Lucide icons, collapsible groups, translucent, persisted collapse, label fixes.
- S2 TopBar: real breadcrumb and title, user menu, command palette.
- S3 Responsive: drawer below `lg`, tables scroll or collapse to cards.
- S4 Route transitions and scroll restoration.

**Phase 4: patterns**
DataTable v2 (sticky header, hover, density, column menu, bulk bar, built-in loading/empty/error, keyboard), List-manager pattern, Moderation-queue pattern, Form pattern (sections, sticky save bar, dirty state, inline validation), Detail side-sheet, Dashboard v2.

**Phase 5: migrate the 47 pages in waves** (3-5 pages per PR, delete legacy classes as we go)
W1 dashboard + settings, W2 list managers (categories, locations, symptoms, polls, ads, test catalog), W3 entity tables (doctors, hospitals, listings, claims, photos, reviews), W4 queues (reviews, Q&A, answers, reports, leads, notifications), W5 content (articles, pages), W6 system (admins, audit log, god mode, agent, subscriptions, analytics).

**Phase 6: craft and delight**
Optimistic updates with undo toasts, number and list transitions, keyboard shortcuts, shimmer skeletons, empty-state copy, Bengali typographic tuning, optional dark mode.

**Phase 7: quality gates**
axe in Playwright (0 critical/serious on about 25 screens), visual regression at 1440 and 390, INP p75 under 200ms, CLS under 0.05, CI budget.

### Quick wins (first week, highest return per hour)
F1 fonts, F2 missing shades (repairs 244 classes at once), F6 focus ring, real breadcrumb, nav label and icon fixes, accessible names on icon buttons, `role="dialog"` on the existing modals.

## 7. Done-when (measurable)
0 undefined colour classes; 0 raw controls outside primitives; every page uses `PageHeader`; AA contrast everywhere; every control has all 5 states; all transitions 120-320ms with reduced-motion; no horizontal page scroll at 390px; axe clean; visual baseline approved.

## 8. Decisions needed before Phase 1
1. Must the admin work on a phone, or is desktop/tablet enough? (Spec A01 says desktop-first; today it is unusable under about 1024px.)
2. Dark mode: in scope or not?
3. Colour scales: extend the shared preset additively (affects `apps/web` only by adding classes) or keep admin-only tokens?
4. Fonts: Plus Jakarta Sans for Latin, and Hind Siliguri or Noto Sans Bengali for Bengali?
5. Language policy: Bengali-first with English technical terms, or fully bilingual labels?
6. Default density: comfortable (44/56px) or compact (32/40px)?
7. Command palette in v1, or later?

## 9. Limits of this audit
Mock data on a fake backend (no real volumes or edge cases); Chromium only; 10 of 47 pages sampled
across all patterns, others judged from code; contrast computed from token values, not pixels; no
screen-reader or real-device test; the 44px count is a touch guideline and stricter than desktop
pointer guidance (every control on `/hospitals` is under it).
