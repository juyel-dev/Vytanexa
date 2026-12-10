# Multi-language (12 Indian locales): research and plan for review

Status: proposal. **No code changes in this PR.** Date: 2026-12-10.
Scope: `apps/web` (public) and `apps/admin`, shared `packages/i18n`.
Updates the locale/URL parts of `I18N-ARCHITECTURE.md` (decision log in section 12) and absorbs
Track I of the admin audit plan (PR #229, `ADMIN-APPLE-FEEL-AUDIT-AND-PLAN.md`).

Targets: `en-IN` (default), `hi-IN`, `bn-IN`, `mr-IN`, `te-IN`, `ta-IN`, `gu-IN`, `kn-IN`, `ml-IN`,
`pa-IN`, `or-IN`, `ur-IN` (RTL). Language switcher in the navbar, persistent choice, ₹ and Indian
number formatting, RTL for Urdu.

## 1. Recommendation in one page

| Question | Recommendation | Why (evidence in sections 2-3) |
|---|---|---|
| Library | **Keep `next-intl`** behind the existing `@vytanexa/i18n` facade | Server-Component native, ICU messages, typed keys, built-in locale routing and navigation helpers, already installed and wired; nothing else fits the stack better (section 3) |
| Public web routing | **URL-prefixed locales, default unprefixed**: `/` = English, `/hi`, `/bn`, `/ta`, ... (`localePrefix: 'as-needed'`) | Google recommends separate URLs per language, not cookies; a cookie-driven locale also forces dynamic rendering; existing English URLs stay valid |
| Admin routing | Cookie only, no URL prefix | Authenticated, no SEO, keeps every admin URL stable |
| Persistence | URL is the source of truth; cookie remembers the choice; signed-in users also save `preferred_language` (column already exists) | Shareable links, survives reloads and devices |
| First visit | **Suggest, never force**: a dismissible "View in हिन्दी?" banner from `Accept-Language` | Google: do not auto-redirect by language |
| Numbers and ₹ | **Pin all formatting to `en-IN` grouping**, optional native-digit extension, Latin digits by default | Measured: language-tagged formatting groups wrongly in 5 of 12 locales (section 2) |
| Compact numbers | Own formatter (K / L / Cr) with localized unit words | ICU compact says "million" in te/ta/kn/ml/or (section 2) |
| RTL (Urdu) | `dir` on `<html>`, **Tailwind logical utilities**, mirrored icons, bidi isolation | about 150 physical utilities in 92 files and 50 files with arrows to convert (section 5) |
| Fonts | One Noto family per script, loaded only for the active locale | All 12 scripts available in `next/font/google` (section 6) |
| DB content | Keep JSONB `*_translations`; add allowed-key check, per-locale fallback, review status, and an admin UI that does not show 12 fields | 10 tables, about 45 translation columns (section 7) |
| Machine-translated pages | **`noindex` until reviewed** | Google treats unreviewed auto-translation as potential spam |

## 2. Measured facts (Node 22, ICU 78.3, CLDR 48; the same data browsers ship)

| Tag | Currency 1234567.5 | Number 12345678 | Compact 1234567 | Digits | Plural categories | Dir |
|---|---|---|---|---|---|---|
| en-IN | ₹12,34,567.50 | 1,23,45,678 | 12.3L | latn | one, other | ltr |
| hi-IN | ₹12,34,567.50 | 1,23,45,678 | 12.3 लाख | latn | one, other | ltr |
| bn-IN | ₹১২,৩৪,৫৬৭.৫০ | ১,২৩,৪৫,৬৭৮ | ১২.৩ লা | **beng** | one, other | ltr |
| mr-IN | **₹१,२३४,५६७.५०** | १,२३,४५,६७८ | १२.३ लाख | **deva** | one, other | ltr |
| te-IN | ₹12,34,567.50 | 1,23,45,678 | **1.2మి (million)** | latn | one, other | ltr |
| ta-IN | ₹12,34,567.50 | 1,23,45,678 | **1.2மி (million)** | latn | one, other | ltr |
| gu-IN | ₹12,34,567.50 | 1,23,45,678 | 12.3 લાખ | latn | one, other | ltr |
| kn-IN | **₹1,234,567.50** | **12,345,678** | **1.2ಮಿ (million)** | latn | one, other | ltr |
| ml-IN | **₹1,234,567.50** | 1,23,45,678 | **1.2M** | latn | one, other | ltr |
| pa-IN | ₹12,34,567.50 | 1,23,45,678 | 12.3 ਲੱਖ | latn | one, other | ltr |
| or-IN | **₹1,234,567.50** | 1,23,45,678 | **1.2ନି** | latn | one, other | ltr |
| ur-IN | ₹۱٬۲۳۴٬۵۶۷٫۵۰ | ۱۲٬۳۴۵٬۶۷۸ | ۱۲٫۳ لاکھ | **arabext** | one, other | **rtl** |

What this means (bold = problem):
1. **Lakh/crore grouping is not reliable per language tag.** mr, kn, ml, or (currency) and kn, ur (plain numbers) group in millions. The existing ADR assumed "a proper Intl tag gives lakh/crore automatically"; that is true for only some locales.
   **Fix (verified):** format with `en-IN` (always `12,34,567`) and pick digits with the Unicode extension: `en-IN-u-nu-latn` (default) or `en-IN-u-nu-beng|deva|arabext|...` for native digits. Sample: `en-IN-u-nu-deva` gives `₹१२,३४,५६७.५०`.
2. **Digits differ by default** (bn, mr, ur use native digits). For a health product (prices, doses, phone numbers, ages) ambiguity is a risk, so default to **Latin digits everywhere** and offer "Use native digits" in settings.
3. **Compact notation is wrong for five locales** (million instead of lakh/crore). Use our own `formatCompactIndian` (K / L / Cr from `en-IN` compact, unit words from message files).
4. **Plurals:** all 12 resolve to only `one` / `other`. Gotcha: in hi, bn, kn, pa the value `0` selects `one` ("0 doctor"). Messages that need a zero form must use an explicit `=0` branch.
5. **Direction:** only `ur` is RTL (confirmed through `Intl.Locale#getTextInfo`).
6. **Endonyms** come out right from `Intl.DisplayNames` (हिन्दी, বাংলা, मराठी, తెలుగు, தமிழ், ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ, ଓଡ଼ିଆ, اردو). Keep a static list (stable order, tested against `Intl`) for the switcher.
7. Time zone is always `Asia/Kolkata`; dates and relative time from `Intl` are correct in all 12.

## 3. Library choice

| Option | RSC / App Router | ICU + plurals | Typed keys | Locale routing | Verdict |
|---|---|---|---|---|---|
| **next-intl** (have `^3.26.5`) | Native (async and hook APIs) | Yes | Yes (from the default-locale JSON) | `defineRouting`, `localePrefix: 'as-needed'`, `createNavigation`, `setRequestLocale` | **Choose** |
| i18next + react-i18next | Works, more plumbing for RSC | Plugin | Partial | Separate package | Bigger surface, no gain |
| Lingui | Good, compile-time messages | Yes | Yes | None (build our own) | Strong extraction tooling, but we would rebuild routing and the facade |
| FormatJS / react-intl | Client-oriented | Yes | Limited | None | No |
| Paraglide (inlang) | Newer, tree-shaken messages | Own syntax | Yes | Adapter-based | Interesting, higher migration risk |

Basis: official docs and release notes (next-intl `defineRouting`, `createNavigation`, `setRequestLocale`
exist since 3.2x; `localePrefix: 'as-needed'` is a documented mode). Qualitative, not benchmarked.

Versions: the repo is on **Next 14.2** and next-intl 3.26. next-intl 4 is current; Next 16 renames
`middleware.ts` to `proxy.ts` and v4 changes some async APIs. **Build on v3.26 + Next 14 now**, avoid
deprecated APIs, and treat the framework upgrade as a separate project so this work does not depend on it.

## 4. Target architecture

```
request -> middleware (next-intl) -> app/[locale]/layout.tsx
            - as-needed prefix          - <html lang dir> from the locale registry
            - locale cookie             - font class for the script
            - no auto-redirect          - NextIntlClientProvider (active locale messages only)
                                          |
   @vytanexa/i18n (facade) <--------------+  t(), getFormatter(), getLocalizedField()
      - locale registry (code, intl tag, script, dir, fonts, status, fallback)
      - formatting layer (en-IN pinned, digits option, compact Indian)
      - content resolver (chains, review status)
```

- **Locale registry** (single source of truth, replaces scattered `bn/en/hi` unions): per locale `{ code, intlTag, hreflang, endonym, script, dir, digits, fallback, status: 'planned' | 'beta' | 'live' }`. The switcher lists only `live` (and `beta` behind a flag); `app_settings.supported_locales` can narrow the list at runtime.
- **Routing (web):** `app/[locale]/...`; `en` has no prefix, so every existing URL keeps working. Navigation helpers (`Link`, `useRouter`, `usePathname`, `redirect`) come from `createNavigation`; 54 files import `next/link`, 60 import `next/navigation`, 21 call `redirect(`; migrate with a lint rule plus codemod.
- **Static vs dynamic:** a URL locale makes pages static or ISR per locale again (cookie reads forced dynamic). 12x pages is a build-time risk (the SEO routes `[state]/[district]/[specialty]` already use `generateStaticParams`): pre-render `en` and top locales only, use `dynamicParams` plus on-demand ISR for the rest, shard sitemaps.
- **Admin:** same facade, locale from cookie, no `[locale]` segment.
- **Messages:** keep namespace-per-file (29 files per locale on web), load only the active locale and the namespaces a route needs. Never ship all 12.

## 5. RTL (Urdu) and bidi

- `<html lang="ur" dir="rtl">` derived from the registry (not hard-coded). Tailwind 3.4 supports logical utilities (`ms- me- ps- pe- start- end- text-start text-end border-s border-e rounded-s rounded-e`) and the `rtl:` / `ltr:` variants.
- **Scope measured:** web about 59 physical utilities in 52 files, admin about 91 in 40 files; 50 files use chevrons or arrows that must mirror.
- Plan: codemod `ml/mr/pl/pr/left/right/text-left/text-right/border-l/r/rounded-l/r/space-x` to logical equivalents, a CI check that rejects new physical utilities, a `DirIcon` wrapper (`rtl:-scale-x-100`) for direction-implying icons, and **bidi isolation** (`<bdi>` or `dir="ltr"`) for phone numbers, emails, Latin doctor names and prices inside Urdu text. Do not mirror logos, play/pause, media, time axes, or numbers.
- Urdu typography: Nastaliq needs generous line-height (about 1.9 to 2.1) and a larger base size than Latin; Naskh is a safer choice for dense admin tables.
- Third-party widgets (maps, date pickers, charts) need an RTL pass.

## 6. Fonts and typography

All needed families exist in `next/font/google` (checked against Next's font data, all variable): Noto Sans (Latin, Devanagari), Noto Sans Bengali, Telugu, Tamil, Gujarati, Kannada, Malayalam, Gurmukhi, Oriya, and Noto Nastaliq Urdu.
- One font per script, applied through a CSS variable chosen by locale; `preload: false` for everything except the default (otherwise 12 preload links); `display: swap`; Latin glyphs from the primary UI font so mixed text stays consistent.
- Line-height per script (Indic scripts about 1.6 to 1.75, Nastaliq about 2.0), no letter-spacing and no `uppercase` on Indic text.
- Budget: roughly one extra font request on first use of a locale; test on a throttled connection.

## 7. Content translations in the database (tier B)

Today: 10 tables, about 45 `*_translations` JSONB columns shaped `{bn,en,hi}`; search, slugs and the admin editors assume three languages.
- Keep JSONB (flexible, no schema churn). Add a **CHECK** that keys belong to the locale registry and values are strings, so typos cannot create junk keys.
- **Fallback chain per locale** configured in the registry (default `locale -> en`); an optional intermediate (for example `mr -> hi -> en`) only where the owner decides.
- **Review status** per translated record and locale: `machine | reviewed` (+ who and when). Health and emergency content (symptoms, causes, when to see a doctor, advice) must be human-reviewed before `live`.
- **Admin editing:** never 12 inputs per field. A language tab strip per record with coverage ("7/12") and per-field "translated / needs review / missing"; bulk export/import for the ChatGPT hand-off.
- **Search:** Postgres full-text has no Indic dictionaries; use trigram or the `simple` configuration, test per script. Slugs stay English and language-neutral.
- Naming clash to avoid: doctors already have `languages: string[]` (languages a doctor speaks); reuse the same locale codes so the filter stays consistent.

## 8. Switcher, persistence, first visit

- Navbar dropdown (also in the admin user menu): the trigger shows the current endonym; the list uses endonyms with their own `lang` attributes, current item marked, keyboard support (Arrow, Home, End, Esc), focus return, no flags, 44px items, scrollable on short screens. One component for web and admin.
- Switching keeps path, query and hash (`router.replace(pathname, { locale })`), sets the cookie (1 year, `SameSite=Lax`, `Secure`), and for signed-in users updates `preferred_language`.
- Precedence: URL locale > signed-in preference > cookie > (suggestion from `Accept-Language`, banner only) > `en`. Crawlers are never redirected.
- Emails, push notifications and the PWA manifest use the user's saved language, not the request locale.

## 9. SEO

Per Google Search Central (multilingual guidance): a separate URL per language; `hreflang` annotations must be reciprocal and self-referencing, with an `x-default`; do not auto-redirect by language; the visible content decides the language; **block automatically translated pages that were not reviewed**.
- `generateMetadata` emits `alternates.languages` for every `live` and reviewed locale, canonical per locale, `og:locale` (+ alternates), `inLanguage` in JSON-LD.
- `sitemap.ts` with `alternates.languages` (sharded); `robots.ts` unchanged except for gating.
- `noindex` (and no hreflang) for locales or pages whose content is still `machine`.

## 10. Translation operations (owner translates via ChatGPT, we build the plumbing)

1. `npm run i18n:export -- --locale hi` writes one JSON per namespace with only missing or changed keys, plus a ready prompt (keep keys and `{placeholders}`, ICU plural syntax, similar length, medical-safe tone, glossary).
2. Owner pastes it into ChatGPT and saves the answer.
3. `npm run i18n:import` **validates**: same keys, identical placeholders and ICU structure, no empty values, length-ratio warnings (Tamil and Malayalam run 30 to 40% longer), no untranslated English leftovers, URLs untouched. Rejects the file otherwise.
4. Per-locale **glossary** (doctor, hospital, emergency, ambulance, blood groups) so terms stay consistent across batches.
5. Coverage report in CI; a locale becomes `beta` at 100% of UI namespaces and `live` only after the review checklist (emergency, legal and consent text reviewed by a human).
6. QA locales: `en-XA` pseudo-locale (accented, +40% length) to catch hard-coded strings and overflow; Urdu doubles as the RTL test.

## 11. Delivery plan (PR-sized, in order)

| Phase | Items | Size |
|---|---|---|
| **A. Foundation** (no visible change) | A1 locale registry + types; A2 formatting layer (en-IN pinned, digits option, `formatCompactIndian`) with the matrix above as tests; A3 typed messages from `en`; A4 fonts per script; A5 pseudo-locale + coverage check; A6 replace `toBengaliDigits` and `formatRelativeTimeBn` call sites | 6 small PRs |
| **B. Web routing** | B1 `[locale]` + middleware + `as-needed`; B2 navigation wrappers + codemod + lint; B3 metadata, hreflang, sitemap, robots; B4 switcher + cookie + `preferred_language` + suggestion banner; B5 static/ISR strategy for 12 locales | 5 PRs |
| **C. RTL** | C1 logical-utilities codemod (web, admin); C2 `DirIcon` + bidi helpers; C3 CI rule; C4 Urdu QA pass | 4 PRs |
| **D. Content tier** | D1 DB check + generalized resolver + fallback; D2 admin language tabs + coverage; D3 review status + index gating; D4 search per script | 4 PRs |
| **E. Admin i18n** | E1 cookie locale + switcher in the user menu; E2 extraction tool (about 1,290 Bengali literals in 186 files); E3 migrate by feature; E4 API error codes | 4+ PRs |
| **F. Ops** | F1 export/import tooling + prompt; F2 glossaries; F3 go-live checklist and coverage dashboard | 3 PRs |

Verification for every PR: `npm test`, `npx tsc --noEmit`, `npm run i18n:check` (extended), plus a
screenshot matrix (12 locales x 6 key screens x light/dark) from the visual harness, axe on each, and
Playwright: switch language, reload, navigate, sign in/out keeps the choice; `dir` and `lang` correct;
no horizontal overflow at 1280 and 820.

## 12. Decisions taken (no questions asked, per the request) and what each changes

| Decision | Reverses / changes |
|---|---|
| English (`en-IN`) is the default in both apps | Admin was Bengali-only; web already defaulted to `en` |
| Public web moves to URL-prefixed locales (default unprefixed) | ADR section 6 "not a URL-locale architecture" (reasonable then; the goal has changed) |
| Formatting pinned to `en-IN`, Latin digits by default | ADR claim that Intl tags give lakh/crore for every locale (false for 5 of 12) |
| Fallback is `locale -> en` | Previous Bengali-first fallback |
| Unreviewed machine translation is not indexed | New |
| Stay on next-intl 3.26 / Next 14 for this project | Framework upgrade is separate |

## 13. Risks

- **Medical correctness:** a wrong translation of a symptom, dosage or emergency step is a safety issue, not a style issue. Gate on human review; never let a locale go `live` on machine output alone.
- **Build and cache size:** 12x static pages on the SEO routes; mitigated by on-demand ISR and sharded sitemaps.
- **Regression surface:** the routing change touches 54 + 60 files; mitigated by wrappers, codemod and lint.
- **RTL regressions** in third-party widgets and icons.
- **Font weight on slow networks** on first use of a script; mitigated by per-locale loading and `swap`.
- **Framework age:** Next 14 is two majors behind; schedule the upgrade so the v3 APIs we rely on do not become a trap.

## 14. What was verified and what was not

Verified: formatting, plural, direction and endonym behaviour (run in Node 22 / ICU 78.3 / CLDR 48); font availability (Next font data); repo facts (scope counts, existing `preferred_language` and `app_settings.supported_locales`, ADR content); Google's multilingual guidance and Tailwind logical utilities (official docs and the Tailwind PR that introduced them).
Not verified: next-intl 4 behaviour on Next 14; browser rendering of each script and of Urdu Nastaliq in our components; bundle and build-time numbers (no benchmark); search quality per script; actual translation quality.
