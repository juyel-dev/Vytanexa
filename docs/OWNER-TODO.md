# Owner to-do list (things only the owner can do)

Kept by Claude. Ask "what do I still have to do?" and this list is the answer.
Last updated: 22 Dec 2026. Tick items off or tell Claude, and it will update this file.

Nothing here is an engineering task. Each line is a decision, an account action, or a check on a real device that Claude cannot do from its sandbox.

## A. Account and security actions

| # | What | Why | Where |
|---|---|---|---|
| A1 | Turn on **leaked password protection** in Supabase (issue #214) | Admin and user passwords found in public breaches are then refused. This is a Supabase setting, not code. I believe it needs a paid Supabase plan; check what the dashboard offers. | Supabase dashboard, Auth, password settings |
| A2 | **Revoke the temporary GitHub token** that was shared for repo access | A shared token should not outlive the work. Claude must not do this for you. | GitHub, Settings, Developer settings, Personal access tokens |
| A4 | **QA doctor clean-up**: remove the QA doctor and its pending photo through the admin flow, not by deleting rows | Keeps the audit trail intact. Do it before real doctors are listed. | Admin app |

(A3, the Google Apps Script scheduler, is done as of 20 Dec 2026.)

## B. Decisions only you can make

| # | Decision | Status and what Claude does next |
|---|---|---|
| B1 | **Manual registration-number checks** on the WBMC / NMC council websites (issue #204 part C) | You said YES (21 Dec). Claude builds the admin record (who checked, which council, number, result, date). The admin screen is in OpenCode's area, so Claude will coordinate. Public wording stays "listing reviewed" until it exists. |
| B3 | **Privacy promise "we respond within 30 days"** | You said YES, to be discussed. One data-download request is waiting and there is no admin screen for it yet. Claude waits for the discussion. |
| B4 | **How long to keep patient contact requests.** These are the name, phone and message a patient sends to a doctor. Claude suggests **1 year**, then automatic deletion. | **Open.** Reply "1 year" or another time. Shorter limits the damage if data leaks; longer helps if a patient or doctor disputes something later. |
| B5 | **Privacy v1.2 and the consent line on the request form** | Claude drafts both once B3 and B4 are settled. |
| B6 | **Staff (receptionist) access**: answer the 18 open decisions in `docs/doctor-staff-access.md` | Claude builds the first slice (requests only). Nothing is built until you decide. |
| B7 | **Doctor reviews and replies**: answer the 16 open decisions in `docs/doctor-reviews-rules.md` | Claude builds the first, smallest change (show reviews read-only to the doctor). |
| B8 | **ABDM / HPR**: decide whether to pursue ABDM integration (research is in `docs/abdm-hpr-feasibility.md`; there is no confirmed API a directory app can use) | Likely next step is an enquiry to ABDM, which only you or your organisation can make. |
| B9 | **Apply the language-tag database change (#259) to the live database?** It is merged and tested but not applied, because the issue asked not to. | Yes: Claude applies it. It converts stored `bn` / `en` / `hi` to `bn-IN` / `en-IN` / `hi-IN`. Nothing visible changes today; it matters when more languages are added. |

(B2, the Next.js 15 upgrade, is done: PR #348, merged 22 Dec 2026.)

## C. Lawyer

| # | What |
|---|---|
| C2 | Give the lawyer the **12 questions in `docs/doctor-reviews-rules.md`** (reviews, replies, takedowns). |

(C1, the lawyer reading the Privacy Policy and Terms, is done.)

## D. Real-phone checks

You checked the doctor screens on a phone on 21 Dec 2026 and said all good. Still worth a look when convenient:

1. After the Next.js 15 upgrade, click through the doctor console and the user app once on production and tell Claude if anything feels slower or odd.
2. Push: leave a request unanswered for 2 hours between 8am and 9pm to see the nudge arrive, and watch for the 7-8am digest.
3. Vercel preview builds often show "rate limited" on the free plan. That is not a code failure, but it means previews are not reliable. Upgrading the plan or building less often would fix it.

## E. Things Claude owns (listed so you know they are not forgotten)

- #281 Chambers tab: still open are a warning before browser Back discards chamber edits, and a searchable location picker.
- #346 (make `cookies()` fully async before Next 16) and #347 (upgrade next-intl to 4.x).
- #293 doctor tab speed: skeletons and parallel reads merged (#339); real timings still to be measured. A per-request dedupe of the auth user read is a follow-up.
- B1 admin record of manual registration checks, once the OpenCode admin work is coordinated.
