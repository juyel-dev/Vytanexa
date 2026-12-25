# Doctor Management — Current System of Record

> **Purpose:** This is the working reference for Vytanexa's complete Doctor Management workflow. Read this before auditing or changing Doctor onboarding, the Doctor Dashboard, doctor-owned profile data, chambers, verification, or related Admin tools. It records what the code currently does, not an idealised future design.
>
> **Status:** Code-verified snapshot  
> **Last audited:** 2026-12-10  
> **Branch / commit inspected:** main / eebfa8aa6c033b4c3e39b56bb15f373178d5fc58  
> **Owner decision:** A Doctor who has been given ownership of a profile manages their own profile. Admin observes important changes and can intervene; Admin approval must not block ordinary profile edits.

## 1. Product model and ownership

- A Doctor is not a separate authentication/login type. A normal signed-in Vytanexa user becomes a Doctor Dashboard owner when a row in doctor_accounts links that auth user to a doctor profile.
- One user account can own one doctor profile, and one doctor profile has one owner.
- Doctor-owned writes go through owner-scoped database functions and validation. Doctors cannot directly write protected columns or another Doctor's records.
- Ownership/claim approval is not the same as medical verification. Linking an account to a profile does not automatically set verification_status to verified.
- A Doctor can manage their profile while it is unverified or hidden. Public visibility is controlled separately.

Primary database concepts:
- doctors — public Doctor profile and its status.
- doctor_accounts — Doctor profile ownership.
- doctor_claims — requests to claim an existing profile.
- doctor_claim_invites — Admin-issued, single-use invite tokens.
- doctor_listing_requests — requests to create/link a profile when the name is not listed.
- doctor_profile_revisions — audit history of self-service profile, chamber, photo and ownership events.
- doctor_photo_submissions — Doctor-uploaded profile photos awaiting Admin decision.
- chambers and chamber_photos — practice locations and chamber recognition photos.

## 2. How a Doctor gets Dashboard access

There are three supported paths.

### A. Existing Doctor profile — claim it

1. A person opens their existing public Doctor profile and chooses the “Is this your profile?” claim path.
2. They sign in, provide their registration number and an optional note, and accept the Terms and Privacy consent.
3. A doctor_claims row is created with pending status.
4. Admin checks the claim, claimant details, the registration number supplied and the number already on the profile. The comparison shown in the UI is a hint, not an automated council verification.
5. Admin may approve, reject or transfer ownership. A transfer replaces the existing owner and revokes that person's profile access.
6. When approved, the user is linked through doctor_accounts and can use the Doctor Dashboard.

### B. Doctor's name is not listed — request a listing

1. The signed-in user opens the “My name is not listed” request.
2. Full name and registration number are required. Council, specialty, phone, place and note are optional.
3. The request is stored in doctor_listing_requests with pending status.
4. Admin reviews the request, creates or finds the correct Doctor profile in Doctors Manager, then approves the request against that profile. The requester becomes its owner.
5. Admin can reject the request and provide a decision note.

The listing request does not itself create a public Doctor profile. Admin must first create or locate the profile.

### C. Admin invitation

1. Admin creates an invite for an existing Doctor profile.
2. The Doctor opens the single-use invite link, signs in if necessary, accepts Terms and Privacy consent, and redeems the invite.
3. The token is carried in the URL fragment, moved to session storage, and removed from the visible URL. The database stores a token hash, expiry and one-time-use state.
4. Successful redemption creates the ownership link. A previously pending claim by that same user is withdrawn.

A successful invite redemption links the account; it does not by itself verify the Doctor's medical registration or set the profile's verification status.

## 3. Doctor Dashboard

Route: /doctor

The current dashboard provides:
- Profile verification status and a separate indication when registration details are under review.
- Profile completeness percentage and missing profile sections.
- Profile view count and active chamber count.
- Edit Profile and Manage Chambers links.
- Public Profile link only when the Doctor is verified and has not hidden the profile.
- Hide / Show Profile control. This is a Doctor-controlled visibility setting, not an Admin approval.

Doctor ownership and public visibility are separate. The database public-read policies exclude deleted, unverified and Doctor-hidden profiles; inactive/deleted chambers and their photos are also excluded from public reads.

## 4. Doctor Profile editing — field-by-field behaviour

Route: /doctor/profile

The Doctor can save the following profile fields directly. Values are persisted immediately; there is no pre-publication Admin approval step.

| Field | Saved immediately | Added to Admin Review Queue | Public effect |
|---|---:|---:|---|
| Name translations (English, Bengali, Hindi) | Yes | Yes | New name appears immediately on a public profile |
| Degree / qualifications | Yes | Yes | New qualifications appear immediately |
| Specialty / category | Yes | Yes | New specialty appears immediately |
| Registration number | Yes | Yes | New number appears immediately; Verified badge is removed pending review |
| Registration council | Yes | Yes | New council appears immediately; Verified badge is removed when the registration identity changes |
| Bio / About translations | Yes | No | Immediately updated |
| Experience years | Yes | No | Immediately updated |
| Languages | Yes | No | Immediately updated |
| Expertise tags | Yes | No | Immediately updated |
| Treats conditions | Yes | No | Immediately updated |
| Doctor WhatsApp number | Yes | No | Immediately updated where the public UI uses it |

The database validates values and accepts only an explicit field allowlist. It does not let the Doctor set verification_status, photo_url, slug, featured flags, ratings, or delete the whole Doctor profile. The public profile photo has its own approval workflow below.

### Important distinction: review is not approval

Name, Degree, Specialty, Registration Number and Registration Council are written to the live doctors row first. The same save also creates a doctor_profile_revisions record with needs_review = true, preserving before/after values for Admin inspection.

Therefore:
- The update is already live in the User App when the save succeeds.
- The Admin Review Queue is for monitoring and intervention, not a publication gate.
- Admin can Approve the revision (mark it reviewed while keeping the current value) or Revert it (restore the stored before-value).
- The Review Queue is not an inline editor. Admin uses Doctors Manager if a value must be corrected manually.

If Admin manually corrects a value in Doctors Manager, the safe sequence is: make and save the correction there, then return to the related Review Queue item and use Approve to close the review. Do not choose Revert after making the manual correction: Revert restores the revision's recorded before-values and can overwrite the correction.

### Registration-change effect

- A real change to registration number or council sets registration_unverified.
- The profile can remain public if it was already verified and is not hidden, but the green Verified badge is suppressed.
- Admin can review the new registration details and explicitly restore the badge from the Review Queue.
- A review entry being approved does not independently prove that a WBMC/NMC register lookup happened. See the Verification Standard below.

## 5. Profile photo workflow

Route: /doctor/profile — PhotoUploader

Profile photos are the one Doctor profile item that requires Admin approval before the new photo becomes public.

1. Doctor uploads an image; the client converts it to square WebP.
2. The file is stored in the private doctor-photo-submissions bucket and a pending doctor_photo_submissions row is created.
3. Doctor can preview the pending image in their Dashboard. The current public photo remains in place while the new one is pending.
4. Admin reviews the submission in Doctor Photos.
5. Approve copies the image to the public doctor-photos bucket and updates doctors.photo_url. Reject keeps the existing public photo and stores the decision note.
6. Only one pending submission per Doctor is allowed. The database currently limits submissions to ten per Doctor per rolling day.

This approval rule applies to profile identity photos. It is intentionally different from ordinary text/profile edits.

## 6. Chamber management

Route: /doctor/chambers

A Doctor can add, edit and delete their own chambers directly. These writes do not require Admin approval and do not enter the sensitive profile Review Queue.

Editable chamber fields:
- Chamber name, location and full address.
- Latitude / longitude and Google Maps link.
- Phone and WhatsApp numbers.
- Consultation fee.
- Weekly opening-day/time slots.
- Primary chamber and active/inactive state.

Current database constraints include:
- Maximum 10 non-deleted chambers per Doctor.
- Maximum 14 weekly schedule slots per chamber.
- One primary chamber per Doctor.
- Required chamber name, location and address.
- Valid phone formats, map URL, coordinates, fee and time ranges.
- A Doctor can only edit/delete chambers belonging to their own Doctor profile.

Chamber create, update and delete operations are written to doctor_profile_revisions as kind = chamber for traceability. They are not put into the name/qualification/specialty/registration Admin Review Queue.

Public readers see only active, non-deleted chambers belonging to verified, non-hidden Doctors.

### Chamber photos — known gap

- The current User App can display chamber photos (signboard, entrance and inside).
- The current upload/storage workflow is Admin-only through the Chamber Photos manager/API.
- The Doctor Dashboard does not currently provide a chamber-photo upload flow.
- The current schema permits one photo per kind, up to three kinds per chamber.
- **Product gap to implement:** allow a Doctor to upload their own chamber recognition photos from Manage Chambers. Decide and document whether those photos should be immediately public or submitted for Admin review. Do not silently assume the profile-photo approval rule automatically applies to chamber photos.

## 7. Public visibility and public profile

Public Doctor pages and lists require verification_status = verified. Database read policies additionally exclude hidden profiles and deleted records. As a result:
- pending, rejected and suspended profiles are not publicly listed.
- a verified Doctor who chooses Hide Profile disappears from public Doctor reads.
- a verified, visible Doctor's public profile can show name, specialty, qualifications, photo, experience, registration details, languages, bio, expertise, conditions, chambers, schedule, fees and contact actions where the relevant data exists.
- PRO is a featured/promotion state, not a verification state.
- Patient reviews shown on the public Doctor page are approved reviews only.

## 8. Admin Doctor Management surfaces

The Admin Panel currently has separate surfaces for separate responsibilities:

| Admin surface | Current purpose |
|---|---|
| Doctor Claims | Review existing-profile ownership claims; approve, reject or transfer ownership |
| Doctor Listings | Review “name not listed” requests; Admin creates/finds the profile, then approves or rejects the request |
| Doctor Invites | Issue single-use ownership invitation links |
| Doctors Manager | Create, edit, verify, reject, suspend, feature/unfeature and soft-delete Doctor profiles; edit fields and chamber data |
| Doctor Reviews | Inspect sensitive self-edits; Approve, Revert or restore the Verified badge after registration review |
| Doctor Photos | Approve or reject pending Doctor profile photos |
| Chamber Photos | Admin-managed chamber recognition photo upload/maintenance |
| Leads | Admin-only patient enquiry inbox with new/contacted/completed/cancelled statuses |

### Admin can fix information

Admin does not have to remain a read-only observer. Doctors Manager has a separate full edit form and API. Admin can directly correct the Doctor's profile and chamber information there; those writes are audited.

The Doctor Reviews Queue itself offers Approve, Revert and (when relevant) Approve + Restore Badge. It does not provide inline text editing. Use Doctors Manager for a correction, then Approve the related queue item as described above.

## 9. Verification and trust labels

See the dedicated [Doctor Verification Standard](../doctor-verification-standard.md) for the canonical meaning of the green check and PRO label.

Current rules:
- Green Verified check means Vytanexa Admin set verification_status = verified and registration_unverified = false.
- It means the Vytanexa listing was reviewed under the current workflow. It is not proof of an automated or recorded WBMC/NMC registry check.
- No user-facing copy may claim “WBMC/NMC verified” unless a future auditable registration-check system is implemented.
- PRO is is_featured and is unrelated to medical verification.
- Pending, rejected, suspended or registration-unverified profiles do not show the green check.

## 10. Patient enquiries, appointments and Doctor-side tools

Current state:
- The User App has an appointment/enquiry entry point on a Doctor profile.
- Patient enquiries are available to Admin through Leads. Admin can view the patient's submitted details and manage the lead status.
- There is no Doctor-owned Leads/Enquiry Inbox in the Doctor Dashboard today.
- There is no complete Doctor-side appointment request workflow with availability calendar, slot locking, accept/reject, cancellation and confirmation lifecycle.
- Do not describe an enquiry as a confirmed appointment unless a future booking workflow actually confirms a slot.
- The Doctor portal currently has no Doctor reply-to-review workflow.
- No Doctor earnings/payment dashboard is implemented.

These are product gaps, not existing capabilities. Any implementation must ensure a Doctor can access only enquiries/appointments belonging to their own profile and only the patient contact details needed for the stated purpose.

## 11. Permissions and protected fields

Doctor-owned write boundary:
- Profile editing is owner-scoped through doctor_update_profile.
- Chamber editing/deletion is owner-scoped through doctor_save_chamber and doctor_delete_chamber.
- Photo submission is owner-scoped through doctor_submit_photo.
- A Doctor cannot edit another Doctor's profile/chambers or directly change verification status, feature flags, slug, ratings, or the public profile photo URL.
- Admin-only review/photo decisions run through server-side Admin API routes and service-role database functions. Admin mutations write audit-log entries.

When changing these boundaries, update both the database/RLS layer and the application layer. UI hiding alone is not authorization.

## 12. Current source files and tests

### Doctor portal
- apps/web/src/app/(main)/doctor/page.tsx
- apps/web/src/app/(main)/doctor/profile/page.tsx
- apps/web/src/app/(main)/doctor/chambers/page.tsx
- apps/web/src/components/doctor-portal/DashboardHome.tsx
- apps/web/src/components/doctor-portal/ProfileEditor.tsx
- apps/web/src/components/doctor-portal/PhotoUploader.tsx
- apps/web/src/components/doctor-portal/ChambersEditor.tsx
- apps/web/src/components/doctor-portal/ClaimForm.tsx
- apps/web/src/components/doctor-portal/ListingForm.tsx
- apps/web/src/components/doctor-portal/JoinClient.tsx
- apps/web/src/lib/doctor-edit.ts
- apps/web/src/lib/queries/doctor-edit.ts

### Public Doctor experience
- apps/web/src/lib/queries/doctor-detail.ts
- apps/web/src/lib/queries/doctor-list.ts
- apps/web/src/components/doctor-profile/DoctorProfileClient.tsx
- apps/web/src/components/doctor-profile/InfoTab.tsx
- apps/web/src/components/doctor-profile/ChambersTab.tsx
- apps/web/src/components/doctor-profile/ChamberPhotoStrip.tsx
- apps/web/src/lib/doctor-verification.ts

### Admin
- apps/admin/src/app/(dashboard)/doctor-claims/page.tsx
- apps/admin/src/app/(dashboard)/doctor-listings/page.tsx
- apps/admin/src/app/(dashboard)/doctor-photos/page.tsx
- apps/admin/src/app/(dashboard)/doctor-reviews/page.tsx
- apps/admin/src/app/(dashboard)/doctors/page.tsx
- apps/admin/src/app/(dashboard)/doctors/[id]/page.tsx
- apps/admin/src/components/doctor-claims/ClaimsManager.tsx
- apps/admin/src/components/doctor-listings/ListingsManager.tsx
- apps/admin/src/components/doctor-photos/PhotosManager.tsx
- apps/admin/src/components/doctor-reviews/ReviewsManager.tsx
- apps/admin/src/components/doctors/DoctorForm.tsx

### Database migrations
- supabase/migrations/20261204200000_doctor_accounts_claims.sql
- supabase/migrations/20261206100000_doctor_self_edit.sql
- supabase/migrations/20261206130000_admin_review_doctor_revision.sql
- supabase/migrations/20261206150000_doctor_photo_submissions.sql
- supabase/migrations/20261207100000_doctor_listing_requests.sql
- supabase/migrations/20261204100000_chamber_photos.sql

### Regression tests
- supabase/tests/database/doctor_accounts_claims.test.sql
- supabase/tests/database/doctor_listing_requests.test.sql
- supabase/tests/database/doctor_self_edit.test.sql
- supabase/tests/database/admin_review_doctor_revision.test.sql
- supabase/tests/database/doctor_photo_submissions.test.sql
- supabase/tests/database/chamber_photos.test.sql

## 13. Update protocol

This document is a code-derived snapshot, not a substitute for source code or a guarantee that production has the same migration state.

Whenever Doctor Management behaviour changes:
1. Inspect the relevant UI, API, database migration/RLS/function and tests.
2. Update this document in the same feature PR, including any new permission, approval, visibility, validation or audit behaviour.
3. Update docs/doctor-verification-standard.md if the meaning or process behind verification changes.
4. Add a dated entry to Audit history with the inspected main commit SHA and summary.
5. Do not turn a proposal or intended future behaviour into a “current” capability until it exists in code and tests.

### Audit history

- 2026-12-10 — Initial end-to-end Doctor Management reference created from main commit eebfa8aa6c033b4c3e39b56bb15f373178d5fc58.
