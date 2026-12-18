# Doctor reviews and replies: audit and rules

Status: **audit and spec only** (issue #301). No migration, no UI and no code change comes with this document.
Checked against `main` at the time of writing. Anything I could not check is marked **(unverified)**.
Vocabulary: patients write to doctors through **contact requests** (`public.leads`), never "appointments".

## 0. Summary and two corrections to the issue

- Reviews already work end to end for patients and for the public profile; **doctors have no role at all** today (no view in Doctor Mode, no reply, no way to ask for a review to be looked at).
- The biggest risks today are not about doctors: (a) the public page labels **admin-written text (and AI-agent-written text) as "Doctor's response"**, (b) there is **no "one review per patient per doctor"** rule, only a rate limit, (c) **nobody can report a review**, and (d) after **account deletion the review text stays public** with only the name replaced.
- Correction 1: **`doctor_reviews` does not exist.** Doctor and hospital reviews share one table, `public.reviews` (`entity_type IN ('doctor','hospital')`). Every rule below applies to doctors; hospitals use the same table and will inherit schema changes, so decide separately whether the rules apply to them too.
- Correction 2: a naming trap. The admin route `/api/admin/doctor-reviews/[id]` and the function `admin_review_doctor_revision` are about **doctor profile revisions**, not reviews. The review moderation route is `/api/admin/reviews/[id]`.
- Recommended first change is tiny and needs no database work: show approved reviews **read-only** in the doctor's own profile view (section 4, PR 1).
- 16 open decisions for the owner are listed in section 5, and 12 questions for a lawyer in section 3.

## 1. Audit of what exists today

### 1.1 The four questions in the issue

| Question | Answer today | Where |
|---|---|---|
| **What can a patient write?** | A signed-in user can submit a rating (1 to 5) and text (20 to 500 characters) for any **verified, non-deleted doctor** or hospital. No guest reviews any more. A doctor cannot review their own profile (`own_profile`). The name is not typed: it is derived from the account as first name plus last initial (`private.viewer_public_name`). | `private.submit_review_impl` (`20261206170000_no_self_review`), `20261130010000_require_signin_for_submissions`, `apps/web/src/app/api/reviews/route.ts` |
| **Who can read it?** | **Approved and not deleted: everyone, including anonymous visitors**, only the columns `id, entity_type, entity_id, reviewer_name, rating, review_text, admin_reply, status, created_at`. Authors can also read their own pending or rejected reviews (`get_my_reviews`, `/account/reviews`). `user_id`, `reviewer_phone` and moderation columns are not granted to `anon` or `authenticated`. The doctor is a normal reader: no extra access. | `reviews_select` policy, column grants in `20261114170000_secure_review_submission_and_reads` |
| **Can it be edited or deleted?** | **By the patient: no.** There is no update or delete function, policy or grant. By Admin: approve or reject, set or clear `admin_reply` (up to 1000 characters), bulk approve or reject. `deleted_at` exists on the table but I found no code path that sets it. Admin cannot move a review back to `pending`. | `reviewPatchSchema`, `/api/admin/reviews/[id]`, `/api/admin/reviews/bulk` |
| **Is there abuse reporting?** | **No.** `data_reports` only reports wrong *listing data* (reasons `wrong_phone`, `wrong_address`, `wrong_hours`, `closed`, `other`, for a doctor or hospital); it cannot point at a review. There is no flag, report or takedown path for a review, and no doctor-initiated path either. | `0005_system` (`data_reports`) |

### 1.2 Mechanics worth knowing

- **Moderation states**: the shared enum `moderation_status` is only `pending | approved | rejected` (it also serves questions and answers, so adding a value touches those too). A reject reason is **internal only**: it is not stored on the review, only in the admin audit log; the patient is not told why.
- **Audit**: every admin change writes before/after to the admin audit log (`writeAudit`). Patient submissions are not audited beyond the row itself.
- **Rating**: approved reviews drive `doctors.rating_avg` and `rating_count` through triggers, so approving or rejecting recalculates immediately. The doctor page also publishes the average and count as `AggregateRating` structured data (only when the count is above zero).
- **Rate limit**: 3 submissions per user per doctor per 24 hours (`rate_limit_events`). That is **not** a uniqueness rule: nothing stops the same person adding many approved reviews to the same doctor over several days. I found no unique index on `(user_id, entity_type, entity_id)`.
- **Who can write**: any signed-in account. **No check that the person ever contacted the doctor** (`leads.user_id` exists and could be used as evidence).
- **Public page**: the 20 newest approved reviews, newest first, no pagination, no sort. A review with `admin_reply` shows a box titled **"Doctor's response"** (`reviews.responseFrom.doctor`), although the text can only have been written by Admin.
- **AI agent**: the admin agent has a `reviews.reply` capability that can set that same public reply (restricted to approved reviews), so a machine-written reply can appear under the "Doctor's response" label. A human reviews agent actions in an approval queue **(unverified: I did not trace the approval flow end to end)**.
- **Doctor Mode today**: the doctor sees only `rating_count` as a number (`overview-ui.tsx`). The doctor cannot read review text anywhere in Doctor Mode.
- **No patient notification**: I found no notification when a review is approved or rejected (searched the notification triggers and RPCs; **unverified** for code outside `supabase/migrations`).
- **Erasure**: `delete_my_account()` replaces `reviewer_name` with a fixed placeholder, clears `reviewer_phone` and unlinks `user_id`, but **keeps `rating` and `review_text` public**. A patient cannot withdraw a single review while keeping their account.
- **Tests**: pgTAP covers `no_self_review` only. There is no pgTAP file for submission rules, RLS reads or moderation.
- **Staff**: if staff access (#300) ships, staff can read what any visitor can read and nothing more; see section 2.9.

### 1.3 Findings ranked by risk

| # | Finding | Why it matters |
|---|---|---|
| F1 | Admin and agent text is presented as **"Doctor's response"** (**relabelled on 2026-12-18** to "Response from the Vytanexa team" in all three languages, for doctors and hospitals; the AI agent's `reviews.reply` capability is unchanged, see decision 2) | Misattribution: words are put in a doctor's mouth. This exists today, independent of any new feature. |
| F2 | No report or takedown path for a review | A doctor or patient who sees abuse, a false claim or personal data has no remedy except contacting Admin out of band. |
| F3 | No one-review-per-patient rule, no "had contact" requirement | Rating can be inflated or pushed down by one account or by people who never used the doctor. |
| F4 | Review text survives account deletion | Interaction with erasure promises in the privacy policy (question L7). |
| F5 | Patient cannot edit or withdraw | Mistakes and later regrets are permanent. |
| F6 | No reason shown for rejection, no patient notification | The patient does not know what happened; invites repeat submissions. |
| F7 | `AggregateRating` markup published for self-hosted reviews | Search engines may show stars; questions L9. |
| F8 | No pgTAP for submission, RLS or moderation | Rules below need tests before relying on them. |
| F9 | Shared enum and table for doctors, hospitals, Q&A statuses | A "hidden" state is harder to add than it looks (section 2.5). |
| F10 | Public page shows only the 20 newest reviews | Not a risk, but a doctor viewing "my reviews" would see a truncated list. |

## 2. Proposed rules

### 2.1 Who may review

- Signed-in account (unchanged), verified doctor only (unchanged), not the doctor's own account (unchanged), **and not a staff member of that doctor** (when #300 ships).
- **Proposal: a verified contact is required**: the account must have sent at least one contact request to that doctor through the app (a `leads` row with `user_id` and that `doctor_id`, status not `spam`), at least 24 hours before reviewing. This is evidence of contact, **not** proof of a consultation; the UI must not say "verified patient". Doctors cannot confirm or deny it, so they cannot gate reviews.
- Existing reviews stay as they are. The new rule applies to new submissions only.
- Alternative (decision 1): keep "any signed-in account" and rely on moderation.

### 2.2 One review per patient per doctor

- Exactly **one active review** per `(user, doctor)`: a partial unique index over rows that are `pending` or `approved` and not deleted. A `rejected` review does not block a new one.
- The existing 3-per-day limit stays as an abuse brake.
- **Before adding the index, count existing duplicates in production** (I cannot see production data **(unverified)**). Duplicates must be resolved by Admin (keep the newest approved one, reject the rest) or the migration will fail.

### 2.3 Edit and withdraw

- **Withdraw** (v1, recommended): the patient can withdraw their own review at any time. It is soft-deleted, disappears from the profile, and the rating recalculates. They may then submit a new one.
- **Edit window** (decision 3): either no edit (withdraw and resubmit), or one edit within 24 hours of submission that returns the review to `pending`. Editing an approved review is not allowed because it would silently change what was approved. My recommendation is "withdraw only" for v1; it is simpler to audit and to reason about.
- Doctors never edit or delete a patient's review.

### 2.4 Report flow

One table for reports from anyone with a reason, used by patients, visitors and doctors (illustrative shape, not a migration):

```text
review_reports
  id, review_id, reporter_user_id (signed-in only),
  reporter_role  ('visitor' | 'author' | 'doctor_owner'),
  reason         ('abusive' | 'false_or_defamatory' | 'contains_personal_info'
                  | 'medical_claim' | 'spam' | 'not_a_patient' | 'other'),
  detail text (20 to 300 chars; required for doctor_owner and 'other'),
  status         ('open' | 'upheld' | 'dismissed'),
  resolved_by, resolved_at, internal_note text (never shown),
  created_at
  UNIQUE (review_id, reporter_user_id) WHERE status = 'open'
```

- **Signed-in only**, per-user daily limit, one open report per user per review, no auto-hide on count (coordinated reporting is itself an abuse vector). Exception to decide: `contains_personal_info` may hide a review immediately pending a human look (decision 6).
- Reporter is never told the identity of the author, and the author is never told who reported them.
- The doctor sees only the outcome of their own request (section 2.7), never other people's reports.

### 2.5 Admin moderation states

| Object | States | Notes |
|---|---|---|
| Review | `pending`, `approved`, `rejected` (existing) | Add **`withdrawn`** semantics through `deleted_at` (already on the table), not a new enum value (the enum is shared with Q&A). |
| Report | `open`, `upheld`, `dismissed` | Upheld means the review is rejected with a reason; dismissed keeps it live. Both require an internal note. |
| Doctor reply | `pending`, `approved`, `rejected`, plus `withdrawn` via `deleted_at` | Own table (2.6), own queue. |

- Admin queue: the existing reviews queue gets a **reports** tab (open reports first) and a **replies** tab. Reject reasons become a short **coded reason** (for example `abusive`, `personal_info`, `not_a_patient`) that is stored on the review and **shown to the author** (decision 8), instead of living only in the audit log.
- **Target response time** for an open report: proposal 7 days (decision 9). The IT Rules 2021 grievance timelines may impose shorter ones (question L2).
- Admin actions stay in the audit log with before and after. Add actor, reason code and the report id.
- Admin must not write replies in a doctor's name (see 2.6). Keep `admin_reply` only as an internal moderator note, or retire it.

### 2.6 Doctor replies

- **One public reply per review**, written by the doctor owner (not staff, not Admin, not an agent), from Doctor Mode.
- Length: **max 300 characters**, plain text only.
- **No patient personal data**: the form blocks phone numbers, email addresses, URLs and the patient's name (case-insensitive match on the displayed first name and last initial); Admin also checks it. The reply must not mention treatment, diagnosis, medicines, dates of visit or any clinical detail about the patient. A doctor confirming that someone was their patient is itself a disclosure (question L5), so the UI text says "Reply to the review in general terms."
- **Pre-moderation in v1**: a reply is `pending` until Admin approves; the review stays visible meanwhile. The doctor can edit while it is pending, not after approval.
- After approval the doctor **cannot delete or edit** the reply; they can ask Admin to remove it with a reason (same request path as 2.7).
- Public label: **"Reply from Dr. {name}"**, shown only for approved replies in the `doctor_reply` field. The current "Doctor's response" box for `admin_reply` is relabelled to something neutral or removed (decision 2).
- Illustrative: `review_replies(id, review_id UNIQUE, doctor_id, body, status, moderated_by, moderated_at, created_at, deleted_at)`, with an `private.*_impl` plus public wrapper pair, owner-only through `doctor_accounts`, and an audit row on every write.
- Rate limit: 10 reply submissions per doctor per day. A reply can be written only to an **approved** review.

### 2.7 What the doctor can and cannot do

| Can | Cannot |
|---|---|
| See approved reviews of themselves (the same ones the public sees) in Doctor Mode, read-only | Delete, edit or hide a review |
| Reply once per approved review (2.6) | Reply to pending, rejected or withdrawn reviews |
| **Request a review's removal** with a reason of at least 20 characters (a `review_reports` row with `reporter_role = 'doctor_owner'`), once per review, up to 5 open at a time | See who wrote it beyond the public name, or see the author's account, phone or contact requests |
| Be told the outcome (upheld or dismissed, with the coded reason) | See pending or rejected reviews, other people's reports, or Admin's internal notes |
| Ask for their reply to be removed | Contact the reviewer through the app because of a review |

- Requests from a doctor go to the same admin queue and never auto-hide the review. A dismissed request can be re-opened only with new information (decision 10).
- A doctor who also appears as a patient of another doctor reviews normally there.

### 2.8 Data minimisation and visibility

- Public fields stay the current set; the author's real name, phone, account id and IP are never exposed. The displayed name is first name plus last initial, which is identifying in a small town; offer an "initials only" option later if lawyers prefer (question L7).
- Reports store the reporter's account id (for abuse control), never exposed to anyone but Admin.
- Reviews and reports retention: see decision 14 and question L8.

### 2.9 Relation to staff access (#300)

Staff (receptionists) cannot reply, cannot request removal and cannot see more than any visitor sees; reply and request RPCs stay **owner-only** through `doctor_accounts`. `submit_review_impl` must also refuse reviews from a doctor's own staff (already listed in the staff spec).

## 3. Questions for a lawyer (not legal advice)

I am not a lawyer; none of this is a statement of law. These are the points to put to counsel.

1. **Intermediary status.** Does Vytanexa remain an intermediary for patients' review text once it moderates, pre-approves and publishes it, and for doctor replies it approves? What does moderation change?
2. **Notice and takedown.** What grievance officer, acknowledgment and removal timelines apply under the IT Act and the IT Rules, 2021 to a complaint from a doctor about a review? Our proposed 7-day target must not conflict with them.
3. **Defamation.** Who is exposed when a review is false and damaging: the patient, the platform, both? Is a "false_or_defamatory" report plus Admin's decision enough process, and what must the reject reason say?
4. **Medical claims.** Reviews that promise cures or outcomes ("cured my cancer"): do they create advertising or consumer-protection exposure for the doctor or the platform, and should they be rejected by rule?
5. **Medical confidentiality.** Does a public reply that acknowledges a reviewer was a patient breach confidentiality duties of the doctor? Should replies be restricted to a fixed set of general sentences instead of free text?
6. **Doctors and testimonials.** Medical-practitioner professional conduct rules restrict advertising and solicitation. Does showing patient reviews on a doctor's profile, or the doctor replying publicly, count as advertising by the doctor? Does the answer differ if the doctor never asks for reviews?
7. **Erasure and the privacy policy.** What does the privacy policy promise about deleting a patient's data? Today account deletion keeps the review text public with the name replaced. Is text that can identify the author (small town, rare condition) personal data that must also go, and how does the Digital Personal Data Protection Act, 2023 treat withdrawal of consent for already-published content? Must a single review be deletable without deleting the account?
8. **Retention.** How long may rejected reviews, reports and internal notes be kept, and how long must they be kept for dispute purposes?
9. **Structured data.** Is publishing `AggregateRating` markup for on-site reviews of a medical practitioner appropriate, and should it be removed until rules are settled?
10. **"Verified contact".** Using a patient's contact request as evidence to allow a review: is a notice to the patient needed, and what exactly may the UI claim about it?
11. **Minors and guardians.** If a parent writes about a child's care, who is the data principal and can the child demand removal?
12. **Hospitals.** The same table serves hospital reviews: do the same answers hold for institutions?

## 4. Staged rollout

Every PR below is small and independent, with en/bn/hi strings and `npm run i18n:check`. Any PR touching migrations needs the **"Local migration replay and pgTAP"** check green. None touches `/more` or the bottom navigation.

| Stage | Content | DB? |
|---|---|---|
| **0** | This document, the owner's decisions and a lawyer's answers to the questions that block each stage. | no |
| **PR 1 (smallest)** | **Doctor Mode, read-only**: a "Reviews" section on the doctor's Profile showing the doctor's own approved reviews (the same data the public page already reads through `reviews_select`; no migration, no new permissions). Empty state tells the doctor how reviews arrive. No replies, no actions, so no dead buttons. | **no** |
| PR 2 | Fix the misattribution (F1): relabel or remove the "Doctor's response" box for `admin_reply` on the public page and in admin; keep the column. Decision 2 first. | no |
| PR 3 | Database rules for patients: one active review per `(user, doctor)` (after counting duplicates), patient **withdraw** RPC, optional "had contact" requirement, pgTAP for submission and RLS (closes F3, F5, F8). | **yes** |
| PR 4 | Report flow: `review_reports`, report button for signed-in users, admin reports tab with coded reasons, rejection reason shown to the author, pgTAP. | **yes** |
| PR 5 | Doctor **request for removal** with a reason (owner-only) and outcome shown to the doctor. Reuses PR 4 tables. | **yes** (small) |
| PR 6 | **Doctor replies**: `review_replies`, doctor form (owner-only), admin pre-moderation tab, public "Reply from Dr. ..." display, validation rules, pgTAP. | **yes** |
| PR 7 | Patient notifications for approval and rejection, erasure alignment from the lawyer's answer to L7, `AggregateRating` decision from L9. | maybe |

Dependencies: PR 5 and 6 need PR 4's admin queue; PR 6 needs the lawyer's answers to L5 and L6 first. PR 1 and PR 2 can ship immediately.

## 5. Open decisions for the owner

Each has my recommendation; PR 1 depends on none of them.

1. **Verified contact required to review** (2.1)? *Recommend yes, via an existing contact request at least 24 hours old, with careful wording that it is not proof of a visit.*
2. **The "Doctor's response" label on `admin_reply`** (F1): remove the public box, relabel it neutrally ("Response"), or keep? *Recommend relabel now, then replace with real doctor replies.* Should the AI agent's `reviews.reply` capability be turned off for public replies? *Recommend yes.*
3. **Patient edit window**: withdraw only, or one 24-hour edit that re-queues? *Recommend withdraw only.*
4. **One active review per patient per doctor**, with Admin cleaning existing duplicates first. *Recommend yes.*
5. **Do the rules apply to hospital reviews too** (same table)? *Recommend yes for patient rules, replies later.*
6. **Auto-hide for `contains_personal_info` reports** pending Admin? *Recommend yes for that one reason only.*
7. **Reports from visitors**: require sign-in? *Recommend yes.*
8. **Show the author a coded reason** when their review is rejected? *Recommend yes (and notify them).*
9. **Admin response-time target** for reports and doctor requests. *Recommend 7 days, subject to L2.*
10. **Can a dismissed doctor request be re-opened?** *Recommend once, with new information.*
11. **Replies**: pre-moderated, 300 characters, plain text, owner-only, no edit after approval. Confirm. Also whether replies must use fixed template sentences (L5).
12. **Should doctors see reviews that are pending or rejected?** *Recommend no.*
13. **Public page limit**: keep 20 newest, or paginate and add a sort? *Recommend paginate in a later PR.*
14. **Retention** of rejected reviews, reports and internal notes (L8). *Recommend 12 months after resolution unless counsel says otherwise.*
15. **Erasure**: when an account is deleted, also delete or anonymise review text? *Wait for L7; recommend an option to withdraw reviews individually first.*
16. **`AggregateRating` structured data**: keep or remove until L9 is answered? *Recommend keep only if counsel agrees; otherwise remove.*

## 6. What I could not verify

- Production data: how many reviews, duplicates per user and doctor, legacy guest reviews with `user_id` NULL, or how many carry an `admin_reply`.
- Anything outside `supabase/migrations`, `apps/web/src` and `apps/admin/src` (for example, notifications sent from other services).
- The admin agent approval flow for `reviews.reply` beyond the route code.
- The current privacy policy text (an admin-managed page, not in the repo) and any patient-facing terms on the review form beyond the strings in `reviews.json`.
- How any of this renders in a browser; no UI was built or run.
