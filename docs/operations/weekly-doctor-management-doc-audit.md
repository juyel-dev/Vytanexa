# Weekly Doctor Management Documentation Audit

## Purpose

Keep docs/doctor-management/README.md aligned with the real Vytanexa Doctor Management implementation. The weekly automation creates a GitHub Issue; it does not guess at code changes, edit documentation automatically, or change application code.

## Schedule

- GitHub Actions runs every Monday at 04:30 UTC (10:00 Asia/Kolkata).
- workflow_dispatch allows a maintainer to run the same audit reminder manually.
- One dated issue is created per week. Re-running the workflow on the same UTC date updates/reopens that date's issue instead of creating duplicates.

## Weekly checklist

The assignee should inspect the current main branch and complete these checks:

1. Record the current main commit SHA and review commits merged since the previous audit.
2. Check Doctor onboarding: existing-profile claim, name-not-listed request, Admin invite, consent, ownership and transfer.
3. Check Doctor Dashboard: status, visibility, completeness, views and chamber count.
4. Check Doctor self-edit fields: which values persist immediately, which create a needs_review revision, validation, protected fields and ownership isolation.
5. Check Registration changes: registration_unverified behaviour, public visibility and Verified badge restoration.
6. Check profile-photo flow: private submission, preview, pending limits, Admin approve/reject, and public photo update.
7. Check chamber flow: create/edit/delete, limits, schedule, active/primary state, public read rules and chamber-photo upload ownership.
8. Check Admin surfaces and permissions: Claims, Listings, Invites, Doctors Manager, Doctor Reviews, Doctor Photos, Chamber Photos and Leads.
9. Check patient enquiries, appointment lifecycle, review replies and any Doctor-side tools added since the last audit.
10. Inspect the corresponding SQL migrations/RLS/functions and regression tests. UI-only evidence is not enough for permission claims.
11. Update docs/doctor-management/README.md where behaviour actually changed. Update the verification standard when its meaning or evidence changes.
12. Update the document's Last audited date, inspected commit SHA and Audit history. Record any unresolved gap as a clearly labelled gap, not as an implemented feature.
13. If code and docs disagree, open a focused issue or PR. Do not silently change product behaviour as part of a documentation audit.

## Rules for keeping the document trustworthy

- Separate **Current behaviour**, **Known gap**, **Planned**, and **Proposed**. Never mix these labels.
- Confirm a fact in the relevant UI/API/database code and, where available, its database test.
- Treat RLS and database functions as the source of truth for data access, not just disabled buttons or hidden UI.
- If a workflow cannot be runtime-tested, label the evidence as static/code inspection.
- Avoid storing patient data, credentials, registration evidence, invite tokens or other private records in this documentation.
- Make the documentation update in a PR. Do not commit scheduled automation changes directly to main.
- If nothing changed, record “No implementation change found” and the commit reviewed; do not create a no-op code change.

## Main source locations to inspect

- Doctor portal: apps/web/src/app/(main)/doctor/** and apps/web/src/components/doctor-portal/**
- Public profile: apps/web/src/components/doctor-profile/** and apps/web/src/lib/queries/doctor-*.ts
- Admin UI: apps/admin/src/app/(dashboard)/doctor-*; apps/admin/src/app/(dashboard)/doctors/**; apps/admin/src/components/doctor-claims/**; doctor-listings/**; doctor-photos/**; doctor-reviews/**; doctors/**
- Admin APIs: apps/admin/src/app/api/admin/doctor-*/** and apps/admin/src/app/api/admin/doctors/**
- Database: supabase/migrations/*doctor*; supabase/migrations/*chamber*; relevant RLS policies and RPCs
- Tests: supabase/tests/database/*doctor*; supabase/tests/database/chamber_photos.test.sql
- Related standard: docs/doctor-verification-standard.md

## Completion record

After each weekly audit, add a short dated entry to the Audit history section of docs/doctor-management/README.md:
- date
- main commit SHA inspected
- behaviour/doc sections changed or “no implementation change”
- unresolved issues created/linked

The weekly issue is the reminder and traceable work item. The PR and the updated document are the evidence that the audit was actually completed.
