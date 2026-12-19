# Owner to-do list (things only the owner can do)

Kept by Claude. Ask "what do I still have to do?" and this list is the answer.
Last updated: 18 Dec 2026. Tick items off or tell Claude, and it will update this file.

Nothing here is an engineering task. Each line is a decision, an account action, or a check on a real device that Claude cannot do from its sandbox.

## A. Account and security actions

| # | What | Why | Where |
|---|---|---|---|
| A1 | Turn on **leaked password protection** in Supabase (issue #214) | Admin and user passwords found in public breaches are then refused. This is a Supabase setting, not code. I believe it needs a paid Supabase plan; check what the dashboard offers. | Supabase dashboard, Auth, password settings |
| A2 | **Revoke the temporary GitHub token** that was shared for repo access | A shared token should not outlive the work. Claude must not do this for you. | GitHub, Settings, Developer settings, Personal access tokens |
| A3 | Create the **Google Apps Script scheduler** for doctor nudges (issue #297). The endpoint is built; follow the steps and paste the script from `docs/operations/doctor-nudges-apps-script.md` | Vercel's free plan runs cron at most once a day; Apps Script can run every minute (needed so bell notifications such as a new patient request also arrive as push). Needs `CRON_SECRET` in the admin Vercel project and a time-driven trigger. | script.google.com and the admin project in Vercel |
| A4 | **QA doctor clean-up**: remove the QA doctor and its pending photo through the admin flow, not by deleting rows | Keeps the audit trail intact. Do it before real doctors are listed. | Admin app |

## B. Decisions only you can make

| # | Decision | What Claude does after you decide |
|---|---|---|
| B1 | **Will someone really check registration numbers by hand** on the WBMC / NMC council websites? (issue #204 part C, and the ABDM research #302) | Yes: Claude builds the admin record (who checked, which council, number, result, date). No: the public wording stays at "listing reviewed", which is what the app says now. |
| B2 | **Go for the Next.js 15 upgrade?** (issue #209) You wanted to wait for the OpenCode report. | Claude does the upgrade in small steps. It touches next-intl, the PWA setup and the OAuth consent page, so it needs a calm day. |
| B3 | **Privacy promise "we respond within 30 days"**: can you keep it? There is one data-download request waiting and no admin screen to see it yet. | If yes, Claude adds the admin screen. If no, the policy wording changes to a longer time. |
| B4 | **How long to keep contact requests** (suggestion: 1 year) | Claude adds automatic deletion after that time. |
| B5 | **Privacy v1.2 and the consent line on the request form** | Claude drafts both once you confirm the retention time and the 30-day promise. |
| B6 | **Staff (receptionist) access**: answer the 18 open decisions in `docs/doctor-staff-access.md` | Claude builds the first slice (requests only). Nothing is built until you decide. |
| B7 | **Doctor reviews and replies**: answer the 16 open decisions in `docs/doctor-reviews-rules.md` | Claude builds the first, smallest change (show reviews read-only to the doctor). |
| B8 | **ABDM / HPR**: decide whether to pursue ABDM integration (research is in `docs/abdm-hpr-feasibility.md`; there is no confirmed API a directory app can use) | Likely next step is an enquiry to ABDM, which only you or your organisation can make. |

## C. Lawyer

| # | What |
|---|---|
| C1 | Have a lawyer read the **Privacy Policy and Terms**. |
| C2 | Give the lawyer the **12 questions in `docs/doctor-reviews-rules.md`** (reviews, replies, takedowns). |

## D. Check on a real phone (Claude can only test in a desktop browser)

Open the app on your phone, signed in as the QA doctor, and look at each. Tell Claude anything that looks wrong or feels odd, with a screenshot.

1. Doctor Home: the waiting-requests card, the **This week** card, the attention list.
2. Requests: the list, Call and WhatsApp buttons (the WhatsApp message should already be written), the detail page, and the **How did it go?** card after marking a request contacted.
3. Chambers tab: Schedule day pager (swipe between days), **Running late** and **Not sitting today** on today's card, Planner tab, Change and Add extra session.
4. Public side: a doctor card and profile of a doctor who is running late today.
5. Bengali and Hindi: every screen above in both languages. Ask a native speaker to read the wording.
6. Vercel preview builds often show "rate limited" on the free plan. That is not a code failure, but it means previews are not reliable. Upgrading the plan or building less often would fix it.

## E. Things Claude owns (listed so you know they are not forgotten)

- The public review page labels admin-written replies as **"Doctor's response"**. That is a wrong claim; fix is a small PR.
- Planner leftovers: native date input in "Repeat until", no early 31-date limit when picking dates, tab indicator colour.
- Check whether the planner migration lost the seasonal-window check on cancel and change.
- #297 nudges: built and merged (PR #314). What is left is your step A3. Real push delivery to a phone is not tested yet.
