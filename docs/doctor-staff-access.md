# Doctor staff (receptionist) access: design spec

Status: **design only** (issue #300). No migration, no UI and no code change comes with this document.
Everything below was checked against `main` at the time of writing; anything I could not check is marked **(unverified)**.

Vocabulary: patient messages to a doctor are **contact requests** (table `public.leads`), never "appointments".

## 0. Summary

- A second kind of person, **staff**, can work inside one doctor's Doctor Mode: see requests, change request status, edit the schedule. They cannot touch the profile, photo, fees, verification data, or invite anyone.
- The doctor owner stays exactly as today (`public.doctor_accounts`). Staff live in a **new table** (`doctor_staff`), because `doctor_accounts` has `doctor_id` as primary key and `user_id UNIQUE`: one owner per doctor, one doctor per user. Overloading it would weaken both guarantees that 25 functions and 9 policies rely on.
- Every function that today joins `doctor_accounts` is classified below as **owner-only (unchanged)** or **owner + staff (switch to one new helper)**. Revocation is instant because the helper reads the `doctor_staff` row live on every call.
- Privacy is the real cost: a second person sees patients' names, phone numbers and messages. Section 3 has the exact policy sentence, the two consent notices, and the audit trail.
- Smallest first slice: **requests only** (invite, accept, revoke, read requests, change status, audit). Schedule editing is a second, much smaller PR once the helper exists.
- 18 open decisions for the owner are listed at the end, each with my recommendation.

## 1. Roles and permissions

| Capability | Doctor (owner) | Staff |
|---|---|---|
| See contact requests (name, phone, message, preferred time, status) | yes | yes |
| Change request status (`new` -> `contacted` -> `completed`) | yes | yes |
| See schedule / planner and chamber sessions | yes | yes |
| Add, change, cancel sessions and one-day exceptions | yes | yes |
| Mark "running late" | **feature does not exist yet** (see decision 10) | yes, once it exists |
| Edit profile, bio, languages, chambers (address, phone, fee) | yes | **no** |
| Photo (upload, delete, frame) | yes | **no** |
| Hide / show the public profile | yes | **no** |
| See verification data (registration number, claim status) | yes | **no** |
| Invite, list or remove staff | yes | **no** (may only *leave*) |
| Claim a profile, request a listing, redeem an owner invite | n/a | no while active staff (decision 2) |

Notes:

- Two roles only, fixed (`owner` is implicit from `doctor_accounts`; `staff` is a row in `doctor_staff`). No custom per-person permissions in v1; they multiply the test matrix.
- "Spam" status is set by Admin only and hidden from doctors today (`leads_doctor_owner_read` excludes it). Unchanged for staff.
- The chamber row carries `consultation_fee`, `address_line` and `phone`, so **chamber editing is owner-only**. Staff edit *sessions* (the planner), not chambers.

## 2. Data model

### 2.1 Why not reuse `doctor_accounts`

`doctor_accounts(doctor_id PK, user_id UNIQUE, consent_version, consented_at, source)` encodes "exactly one owner per doctor and one doctor per user". `get_my_doctor_account`, `redeem_doctor_invite`, the claim flow and More/Doctor-Mode gating all assume it. Staff get their own tables and the owner table is left untouched.

### 2.2 New tables (illustrative shape, not a migration)

```text
doctor_staff
  id              uuid pk
  doctor_id       uuid -> doctors(id) ON DELETE CASCADE
  user_id         uuid -> auth.users(id) ON DELETE CASCADE
  label           text      -- chosen by the doctor, e.g. "Reception"; shown in audit, avoids exposing a personal profile
  role            text CHECK (role = 'staff')   -- column kept so a future role needs no table change
  status          text CHECK (status IN ('active','revoked'))
  consent_version text, accepted_at timestamptz
  invited_by      uuid  (the owner's user id)
  revoked_at, revoked_by, revoked_reason  ('owner' | 'left' | 'owner_changed' | 'admin')
  UNIQUE (doctor_id, user_id) WHERE status = 'active'
  UNIQUE (user_id) WHERE status = 'active'          -- v1: one doctor per staff user (decision 2)

doctor_staff_invites                                -- mirrors doctor_claim_invites
  id, doctor_id, label,
  token_hash text UNIQUE                            -- only SHA-256 stored, token shown once
  invitee_contact_hash text, invitee_contact_hint text   -- optional binding, see 2.3
  expires_at (72 h), used_at, used_by, revoked_at, created_by, created_at

doctor_activity_log                                 -- append-only audit trail, see 3.4
  id bigint identity, doctor_id, actor_user_id, actor_role ('owner'|'staff'),
  actor_label text,                                 -- snapshot so history survives account deletion
  action text, target_type text, target_id uuid, detail jsonb, created_at
```

All three: RLS on, no direct write grants for `anon`/`authenticated`, writes only through `private.*_impl` + `public.*` wrappers (the repo's DB pattern). Direct `SELECT` only where noted.

### 2.3 Invite, accept, revoke

Same shape as the existing admin claim invite (`doctor_claim_invites` + `redeem_doctor_invite_impl`):

1. **Invite** (owner only): the doctor enters a label and the staff member's phone or email. The server creates a single-use invite (72 h) and returns a link **once**; the doctor sends it by WhatsApp or any channel. At most 3 open invites per doctor, and a per-doctor daily limit.
2. **Bind to the invitee (recommended).** The phone/email the doctor typed is normalised and stored only as a hash plus a masked hint ("•••• 1234"). Redeeming requires the signed-in account's verified phone/email to match, so a forwarded or leaked link is useless to anyone else. This depends on how users sign in **(unverified: I did not check whether every account has a verified phone or email; decision 1)**.
3. **Accept** (staff): the staff user signs in, sees who is inviting them and the staff notice (3.3), accepts with `consent_version`. Wrong, expired, used or revoked token, or wrong account: one generic `invite_invalid` error (same as today, no oracle).
4. **Revoke** (owner, instant): sets `status = 'revoked'`. Also `staff_leave()` for the staff member, and automatic revoke when ownership changes (`admin_decide_doctor_claim` with `source = 'transfer'`, decision 17).

New RPCs (each `private.<name>_impl` SECURITY DEFINER + `public.<name>` SECURITY INVOKER, `SET search_path = pg_catalog`, REVOKE then GRANT to `authenticated`): `doctor_create_staff_invite`, `doctor_revoke_staff_invite`, `redeem_doctor_staff_invite`, `doctor_revoke_staff`, `staff_leave`, `get_my_staff` (owner: label, masked contact hint, accepted_at, last activity). None takes a `doctor_id` parameter: the doctor is always derived from `auth.uid()`.

### 2.4 The one helper

Every ownership check today is an inline `JOIN public.doctor_accounts ... user_id = auth.uid()`. Replace the staff-allowed ones with a single helper so the rule lives in one place:

```text
private.my_doctor_id(p_need text)      -- p_need: 'owner' | 'team'
  returns the doctor_id for auth.uid():
    - owner row in doctor_accounts            (always allowed)
    - active row in doctor_staff              (only when p_need = 'team')
  v1 guarantee: a user is never both (checked at accept time and in a constraint-style test)

private.my_doctor_role() -> 'owner' | 'staff' | null     -- for the audit log and the UI
```

Why this makes revocation instant: it reads `doctor_staff.status` on every call. There is no role in the JWT and no cache, so a revoked person's existing session loses access on the next request. This repo's Doctor Mode has no realtime subscription **(unverified beyond a search for `channel(` / `postgres_changes` in `apps/web/src`, which only matched an unrelated emergency route)**, so "next request" is the whole gap.

In RLS, call it as `(SELECT private.my_doctor_id('team'))` so Postgres evaluates it once per statement, not per row.

### 2.5 Exactly what changes

Complete list of everything on `main` that references `doctor_accounts` (25 functions plus 9 policies: 5 on tables and 4 on `storage.objects`), grouped by what must happen. Found by scanning every migration in order, so a later `DROP` or `CREATE OR REPLACE` is honoured. "Latest definition" file is the migration that currently owns it.

**A. Owner + staff: switch to `private.my_doctor_id('team')`**

| Object | Latest definition | Change |
|---|---|---|
| `private.doctor_update_lead_status_impl` | `20261210170000_doctor_leads_inbox` | join via helper; write an audit row (old and new status) |
| `private.doctor_save_session_impl` | `20261214170000_seasonal_session_validity` | helper; audit |
| `private.doctor_save_sessions_bulk_impl` | `20261214170000_seasonal_session_validity` | helper; one audit row per call with the count and date range |
| `private.doctor_delete_session_impl` | `20261213100000_scheduling_foundation` | helper; audit |
| `private.doctor_add_extra_sessions_impl` | `20261215150000_planner_past_time_and_bulk_extras` | helper; audit |
| `private.doctor_set_schedule_exception_impl` | `20261215150000_planner_past_time_and_bulk_extras` | helper; audit |
| `private.doctor_delete_schedule_exception_impl` | `20261213100000_scheduling_foundation` | helper; audit |
| `private.get_my_schedule_exceptions_impl` | `20261214010000_schedule_exception_notes_private` | helper (read) |
| `private.get_my_doctor_home_impl` | `20261206100000_doctor_self_edit` | helper (read); returns only what staff may see (decision 11) |
| `private.get_my_doctor_account_impl` | `20261204200000_doctor_accounts_claims` | helper; **add a `role` column** to the result. Callers: the Doctor layout, `/doctor-mode`, `/api/account/mode` and the `(main)` layout and More page through `getIsDoctor` |
| Policy `leads_doctor_owner_read` on `leads` | `20261210170000_doctor_leads_inbox` | rename to `..._team_read`, `doctor_id = (SELECT private.my_doctor_id('team'))`, keep `status <> 'spam'` |
| Policy `chamber_sessions_owner_read` | `20261213100000_scheduling_foundation` | same pattern |
| Policy `chamber_session_exceptions_owner_read` | `20261213100000_scheduling_foundation` | same pattern |

**B. Owner-only: keep the `doctor_accounts` join exactly as is (add a pgTAP "staff is denied" case for each)**

`private.doctor_update_profile_impl`, `doctor_save_chamber_impl`, `doctor_delete_chamber_impl`, `doctor_set_hidden_impl`, `doctor_submit_photo_impl`, `doctor_delete_photo_impl`, `doctor_set_photo_frame_impl`, `get_my_doctor_profile_impl`; table policies `doctor_photo_submissions_owner_read` and `doctor_profile_revisions_select_own`; and the four photo policies on `storage.objects` (`doctor_photo_submissions_upload`, `doctor_photo_submissions_read`, `doctor_photo_submissions_owner_delete`, `doctor_photos_owner_delete`), so staff can neither upload nor delete photo files directly through Storage.

**C. Other functions that must *learn about* staff**

| Object | Change |
|---|---|
| `private.redeem_doctor_invite_impl`, `private.request_doctor_claim_impl`, `private.request_doctor_listing_impl` | refuse when the caller is active staff (`already_staff`), so the "never both" rule holds |
| `private.submit_review_impl` (no self-review) | also refuse a review of the doctor the caller works for as staff |
| `public.admin_decide_doctor_claim` | on an owner change, revoke that doctor's active staff (`owner_changed`) and log it |
| `private.notify_doctor_new_lead` | today notifies only the `doctor_accounts` owner; staff notifications are deferred (decision 6) |
| `public.admin_decide_doctor_listing` | creates the doctor and the owner row; no change (new doctors start with no staff) |

**D. Not a database change but affected**

- `apps/web/src/lib/queries/doctor-portal.ts`: `getIsDoctor`, `getMyDoctorLeads`, `getMyDoctorLead`, `getDoctorHomeStats`. The leads queries already also pass `doctor_id`; they keep working once the RLS policy accepts staff.
- Doctor layout and `DoctorNav`: staff must only see the tabs they are allowed to use; routes for profile, chambers and photo must not render for staff (server-side redirect, not just a hidden link).
- `apps/admin`: `/api/admin/doctor-invites` and the doctor-claims page read `doctor_accounts` to check "already claimed". They are unaffected; Admin will want a read-only staff list and a revoke button later (decision 18).
- Anything that calls `getIsDoctor` for the More page / Doctor Mode entry also sees staff once `get_my_doctor_account` accepts them. **That touches the `/more` page behaviour** (decision 12) and needs explicit sign-off in the build PR.

## 3. Privacy

### 3.1 What a second person sees

A staff member sees, for exactly one doctor: `patient_name`, `patient_phone`, `message` (up to 200 characters), `preferred_time`, `status` and timestamps of every non-spam request. They do **not** see the patient's account id (`leads.user_id`), reviews moderation, the owner's phone, verification data, or Admin notes. No export. The inbox stays at its current 100-row page.

### 3.2 Privacy policy: the exact sentence to add

The privacy policy is an admin-managed page (`/page/privacy`) and its current text is **not in the repo (unverified, so I cannot quote where this belongs)**. Proposed sentence, English:

> If a doctor authorises a receptionist or other clinic staff to use Vytanexa on their behalf, that person can see the name, phone number and message you send in a contact request to that doctor, and can update the status of your request, but only for that doctor and only for as long as the doctor keeps them authorised. We keep a record of who changed a request's status and when. The doctor is responsible for choosing who they authorise.

Also recommended on the patient-facing contact form (one line, decision 7): "The doctor and the clinic staff they authorise can see this request." I did not find existing sharing wording on that form (**unverified**: I searched `messages/en/*.json` for sharing phrases only). Legal review is needed (India: the Digital Personal Data Protection Act, 2023 is likely relevant; I am not a lawyer and this is not legal advice).

### 3.3 Consent notices (English; bn/hi to be written at build time and marked for native review)

**Shown to the doctor when inviting** (they must tick it; recorded in the audit log with `consent_version`):

> You are giving {label} access to your patients' requests: names, phone numbers and messages, and to your schedule. They can mark requests as contacted or completed and change your session times. They cannot edit your profile, fees or photo, or invite anyone else. You are responsible for who you invite. You can remove their access at any time and it stops immediately. Everything they change is recorded with their label and the time.

**Shown to the staff member before accepting** (also recorded with `consent_version`):

> You will see patients' names, phone numbers and messages sent to Dr. {doctor name}. Use them only to run this clinic's requests. Do not copy, share or save them anywhere else. Your actions are recorded, and Dr. {doctor name} can remove your access at any time.

### 3.4 Audit trail

Append-only `doctor_activity_log`, written **inside the same SECURITY DEFINER function** as the change (same transaction, so a change without a log row cannot commit).

| Action | Logged detail |
|---|---|
| `lead_status_changed` | lead id, old and new status |
| `session_saved` / `session_deleted` | session id, before and after times |
| `sessions_bulk_saved` / `extras_added` | count and date range |
| `schedule_exception_set` / `_deleted` | date, kind, session id |
| `staff_invited` / `invite_revoked` / `staff_accepted` / `staff_revoked` / `staff_left` | label, masked contact hint, consent version |

Each row has the actor (user id, `actor_role`, and an `actor_label` snapshot so history survives account deletion), the doctor id and `created_at`. The log never stores patient names, phones or message text (only ids), so it does not widen exposure.

- Readable by: the owner (their doctor only) and Admin. **Not** by staff in v1.
- Retention: proposal 12 months for the log (decision 8).
- Existing `doctor_profile_revisions` is for profile changes and stays as is; it is a different concern and I would not stretch it.

## 4. Abuse cases

| Case | Behaviour |
|---|---|
| **Staff leaves the clinic** | Owner revokes (one tap) or staff uses "Leave this clinic". Next request fails with `not_authorised`; the UI shows "access removed" and returns to the patient app. Their audit rows stay, with the label snapshot. |
| **Staff invited to two doctors** | v1: the second accept fails with `already_staff_elsewhere`; the second doctor's invite stays pending until it expires or they revoke it. Multi-doctor support needs an explicit "acting for" selection in every call and is deferred (decision 2). |
| **Doctor revokes mid-session** | The helper reads live status on every call, so the very next call is refused. A call that had already passed the check finishes (one RPC window, each RPC is atomic, a bulk save is all or nothing). No JWT or cache to invalidate. |
| **Shared phone** | Two people on one login are one identity; the audit trail cannot tell them apart. The invite screen says: invite each person from their own number. If a receptionist signs in with the **doctor's own** login they are the owner and nothing in the system can prevent it; the doctor sees the staff feature precisely so they never need to share a login. |
| **Recycled SIM / number reassigned** | The invite is bound to a verified phone/email and expires in 72 h, but active staff access does not expire by itself. Mitigation: the owner's staff list shows masked contact and last activity; optional 180-day re-confirmation (decision 4). |
| **Invite link forwarded or leaked** | Unguessable token, stored only as a hash, single-use, 72 h, bound to the invitee contact, at most 3 open invites, revocable. |
| **Staff makes damaging schedule changes** | Every change is logged with before/after. No undo in v1. Deferred: notify the owner on schedule changes. |
| **Ownership transfer** (`admin_decide_doctor_claim`) | Active staff of that doctor are auto-revoked with reason `owner_changed`. |
| **Doctor profile deleted or hidden** | Deleted: `ON DELETE CASCADE` removes staff rows. Hidden by the doctor: staff keep working (a hidden profile still receives nothing new, existing requests remain). |
| **Staff deletes their own account** | `ON DELETE CASCADE` removes the staff row; the audit log keeps `actor_label`. |
| **Staff is also a patient of that doctor** | They can see their own and everyone's requests for that doctor; this is inherent to the role and is covered by the staff notice. |
| **Invite spam / probing** | Per-doctor limits on creation, generic `invite_invalid`, no enumeration of who is staff elsewhere. |
| **A staff member reviews the doctor** | Blocked, same rule as the owner's no-self-review. |

## 5. Smallest shippable slice and deferrals

**PR 1: "requests only" (the real receptionist value).**

- DB: `doctor_staff`, `doctor_staff_invites`, `doctor_activity_log`; `private.my_doctor_id` and `my_doctor_role`; the six staff RPCs of 2.3; `get_my_doctor_account` gains `role`; `leads_doctor_owner_read` becomes the team read; `doctor_update_lead_status_impl` uses the helper and logs; the "never both" guards from section 2.5 C; `admin_decide_doctor_claim` revokes staff on owner change.
- pgTAP: staff can read and update only their doctor's non-spam requests; **every owner-only function in 2.5 B is denied to staff** (one assertion each, including the four Storage photo policies); instant revoke; one-doctor-per-staff rule; wrong-account invite redemption; audit row exists for each status change; no direct table writes.
- Web: owner "Team" card (invite, list, revoke) with the doctor notice; staff accept page (same pattern as `/doctor/join`); staff see **Requests only** in Doctor Mode; profile, chambers and photo routes redirect for staff; en/bn/hi strings.
- Before release: the privacy sentence is live on `/page/privacy`.

**PR 2: schedule and planner for staff.** Swap the helper into the seven scheduling functions and two RLS policies of 2.5 A (small once the helper exists), add the audit calls, show the planner tabs to staff.

**Deferred:** per-person permissions, more than 2 staff, one staff user across several doctors, per-chamber scoping, staff notifications, activity-log UI for the owner ("updated by Rina" on a request card), Admin staff list and force-revoke, access auto-expiry, "undo", and the "running late" feature itself.

## 6. Open decisions for the owner

Each has my recommendation; none is blocking until PR 1 is scheduled.

1. **Invite binding.** Link only, or link plus a verified phone/email match? *Recommend both.* Needs a fact I did not verify: how users sign in and whether phone or email is always verified.
2. **One doctor per staff user in v1?** *Recommend yes* (also keeps "never both owner and staff").
3. **Limits.** Max active staff per doctor and open invites. *Recommend 2 and 3.*
4. **Access lifetime.** Staff access never expires, or asks the owner to re-confirm every 180 days? *Recommend a reminder, not auto-expiry, in v1.*
5. **Scope of PR 1.** Requests only, or requests and schedule together? *Recommend requests only.*
6. **Notifications.** Should staff also be notified of new requests (today only the owner is, via `notify_doctor_new_lead`)? *Recommend defer.*
7. **Patient notice.** Add a one-line notice on the contact form, and is the policy sentence in 3.2 acceptable? *Recommend yes to both; legal review.*
8. **Audit.** Retention (12 months?) and who may read it (owner + Admin, not staff)? *Recommend as written.*
9. **Show "who handled it"** on a request card to the owner? *Recommend yes, later.*
10. **"Running late".** The issue lists it as a staff action but there is no such feature in the repo today (the closest is a `change` exception that moves a session's start or end for one date). Build it as its own small feature, and allow staff? *Recommend: separate feature first, staff allowed.*
11. **What staff see of the profile.** `get_my_doctor_home` returns name, photo, verification flags and view count. *Recommend name and photo only for staff.*
12. **Doctor Mode entry for staff.** `getIsDoctor` also drives the More page and the `(main)` layout. Staff would get a Doctor Mode entry (labelled "Clinic"). That **changes `/more` behaviour** and needs sign-off before the build PR.
13. **Terms and consent versions.** `DOCTOR_TERMS_VERSION` is `2026-12-v1`. Bump it for the staff terms? I found **no re-consent flow** for existing doctors **(unverified beyond the three forms that pass the version)**, so a bump would not re-ask anyone.
14. **bn/hi wording** for the two notices and the policy sentence needs native review, as with all Doctor Mode strings.
15. **"Leave this clinic"** button for staff. *Recommend yes.*
16. **Statuses.** Staff follow the doctor's current transitions only (`new` -> `contacted` -> `completed`); `cancelled` and `spam` stay out of doctor and staff hands. Confirm.
17. **Ownership transfer** auto-revokes staff. *Recommend yes.*
18. **Admin tooling** for staff (read-only list and force-revoke): ship with PR 1, or later with a documented SQL runbook in between? *Recommend later plus a runbook.*
