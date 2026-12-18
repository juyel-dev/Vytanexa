# Admin API Route / Method Inventory — 18 December 2026

**Baseline:** main @ 0d7638418c97a442a2ce74d27a238769450e6e18  
**Scope:** apps/admin/src/app/api/admin/**/route.ts  
**Method:** GitHub repository tree + source search against the exact main HEAD. This is a static source inventory, not a runtime penetration test.

## 1. Inventory summary

| Measure | Result |
|---|---:|
| Route-handler files | 68 |
| Exported HTTP-method declarations found | 105 |
| GET | 2 |
| POST | 43 |
| PATCH | 26 |
| PUT | 8 |
| DELETE | 22 |
| OPTIONS | 4 |
| Files containing requireRoleApi | 66 |
| Files with explicit requireRoleApi('admin') | 52 |
| Files with explicit requireRoleApi('super_admin') | 14 |
| Session lifecycle exceptions | 2 |
| Files containing writeAudit | 64 |
| Files with a Zod safeParse marker | 55 |
| Files with an isSameOrigin marker | 4 |

A route file can export more than one HTTP method. The 105 method declarations must not be confused with the 68 route files. The authorization, audit and validation counts are route-file marker counts; they are not a claim that every method has identical policy.

## 2. Exported methods by route file

### GET — 2

- apps/admin/src/app/api/admin/chamber-photos/route.ts
- apps/admin/src/app/api/admin/entity-search/route.ts

### POST — 43

- apps/admin/src/app/api/admin/admins/route.ts
- apps/admin/src/app/api/admin/ads/route.ts
- apps/admin/src/app/api/admin/agent/actions/[id]/decide/route.ts
- apps/admin/src/app/api/admin/agent/grants/preset/route.ts
- apps/admin/src/app/api/admin/agent/tokens/route.ts
- apps/admin/src/app/api/admin/ambulance/route.ts
- apps/admin/src/app/api/admin/answers/bulk/route.ts
- apps/admin/src/app/api/admin/app-settings/flags/route.ts
- apps/admin/src/app/api/admin/app-settings/footer/route.ts
- apps/admin/src/app/api/admin/app-settings/general/route.ts
- apps/admin/src/app/api/admin/app-settings/homepage/route.ts
- apps/admin/src/app/api/admin/app-settings/theme/route.ts
- apps/admin/src/app/api/admin/articles/route.ts
- apps/admin/src/app/api/admin/blood-donors/route.ts
- apps/admin/src/app/api/admin/blood-inventory/route.ts
- apps/admin/src/app/api/admin/categories/reorder/route.ts
- apps/admin/src/app/api/admin/categories/route.ts
- apps/admin/src/app/api/admin/chamber-photos/route.ts
- apps/admin/src/app/api/admin/custom-pages/menu/route.ts
- apps/admin/src/app/api/admin/custom-pages/route.ts
- apps/admin/src/app/api/admin/doctor-claims/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-invites/route.ts
- apps/admin/src/app/api/admin/doctor-listings/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-photos/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-reviews/[id]/route.ts
- apps/admin/src/app/api/admin/doctors/bulk/route.ts
- apps/admin/src/app/api/admin/doctors/route.ts
- apps/admin/src/app/api/admin/hospitals/route.ts
- apps/admin/src/app/api/admin/locations/import/route.ts
- apps/admin/src/app/api/admin/locations/route.ts
- apps/admin/src/app/api/admin/login/route.ts
- apps/admin/src/app/api/admin/notifications/[id]/retry/route.ts
- apps/admin/src/app/api/admin/notifications/dispatch/route.ts
- apps/admin/src/app/api/admin/notifications/route.ts
- apps/admin/src/app/api/admin/polls/[id]/close/route.ts
- apps/admin/src/app/api/admin/polls/route.ts
- apps/admin/src/app/api/admin/qa/answer/route.ts
- apps/admin/src/app/api/admin/questions/bulk/route.ts
- apps/admin/src/app/api/admin/reports/bulk/route.ts
- apps/admin/src/app/api/admin/reviews/bulk/route.ts
- apps/admin/src/app/api/admin/sign-out/route.ts
- apps/admin/src/app/api/admin/subscriptions/route.ts
- apps/admin/src/app/api/admin/symptoms/route.ts

### PATCH — 26

- apps/admin/src/app/api/admin/admins/[id]/route.ts
- apps/admin/src/app/api/admin/ads/[id]/route.ts
- apps/admin/src/app/api/admin/agent/tokens/route.ts
- apps/admin/src/app/api/admin/ambulance/[id]/route.ts
- apps/admin/src/app/api/admin/articles/[id]/route.ts
- apps/admin/src/app/api/admin/blood-donors/[id]/route.ts
- apps/admin/src/app/api/admin/categories/[id]/route.ts
- apps/admin/src/app/api/admin/custom-pages/[id]/route.ts
- apps/admin/src/app/api/admin/custom-pages/menu/route.ts
- apps/admin/src/app/api/admin/doctors/[id]/route.ts
- apps/admin/src/app/api/admin/hospitals/[id]/route.ts
- apps/admin/src/app/api/admin/leads/[id]/route.ts
- apps/admin/src/app/api/admin/locations/[id]/route.ts
- apps/admin/src/app/api/admin/notifications/[id]/retry/route.ts
- apps/admin/src/app/api/admin/notifications/[id]/route.ts
- apps/admin/src/app/api/admin/notifications/dispatch/route.ts
- apps/admin/src/app/api/admin/notifications/route.ts
- apps/admin/src/app/api/admin/page-submissions/[id]/route.ts
- apps/admin/src/app/api/admin/polls/[id]/route.ts
- apps/admin/src/app/api/admin/questions/[id]/route.ts
- apps/admin/src/app/api/admin/reports/[id]/route.ts
- apps/admin/src/app/api/admin/reviews/[id]/route.ts
- apps/admin/src/app/api/admin/subscription-plans/[id]/route.ts
- apps/admin/src/app/api/admin/subscriptions/[id]/route.ts
- apps/admin/src/app/api/admin/symptoms/[id]/route.ts
- apps/admin/src/app/api/admin/test-catalog/[id]/route.ts

### PUT — 8

- apps/admin/src/app/api/admin/agent/grants/route.ts
- apps/admin/src/app/api/admin/agent/tokens/route.ts
- apps/admin/src/app/api/admin/doctor-claims/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-listings/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-photos/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-reviews/[id]/route.ts
- apps/admin/src/app/api/admin/notifications/[id]/route.ts
- apps/admin/src/app/api/admin/reviews/[id]/route.ts

### DELETE — 22

- apps/admin/src/app/api/admin/ads/[id]/route.ts
- apps/admin/src/app/api/admin/agent/grants/preset/route.ts
- apps/admin/src/app/api/admin/agent/grants/route.ts
- apps/admin/src/app/api/admin/ambulance/[id]/route.ts
- apps/admin/src/app/api/admin/articles/[id]/route.ts
- apps/admin/src/app/api/admin/blood-donors/[id]/route.ts
- apps/admin/src/app/api/admin/categories/[id]/route.ts
- apps/admin/src/app/api/admin/categories/reorder/route.ts
- apps/admin/src/app/api/admin/chamber-photos/[id]/route.ts
- apps/admin/src/app/api/admin/custom-pages/[id]/route.ts
- apps/admin/src/app/api/admin/doctor-invites/route.ts
- apps/admin/src/app/api/admin/doctors/[id]/route.ts
- apps/admin/src/app/api/admin/doctors/route.ts
- apps/admin/src/app/api/admin/hospitals/[id]/route.ts
- apps/admin/src/app/api/admin/hospitals/route.ts
- apps/admin/src/app/api/admin/locations/[id]/route.ts
- apps/admin/src/app/api/admin/notifications/[id]/route.ts
- apps/admin/src/app/api/admin/page-submissions/[id]/route.ts
- apps/admin/src/app/api/admin/polls/[id]/route.ts
- apps/admin/src/app/api/admin/polls/route.ts
- apps/admin/src/app/api/admin/subscriptions/[id]/route.ts
- apps/admin/src/app/api/admin/symptoms/[id]/route.ts

### OPTIONS — 4

- apps/admin/src/app/api/admin/login/route.ts
- apps/admin/src/app/api/admin/polls/[id]/route.ts
- apps/admin/src/app/api/admin/polls/route.ts
- apps/admin/src/app/api/admin/sign-out/route.ts

## 3. Authorization review

The 66 regular admin route files use the API-safe requireRoleApi guard rather than the redirect-only requireRole helper.

### Explicit super_admin gate — 14 files

- admins/[id], admins
- agent/grants/preset, agent/grants, agent/tokens
- app-settings/flags, footer, general, homepage, theme
- custom-pages/menu
- subscription-plans/[id], subscriptions/[id], subscriptions

### Explicit admin gate — 52 files

- ads/[id], ads
- agent/actions/[id]/decide
- ambulance/[id], ambulance
- answers/bulk
- articles/[id], articles
- blood-donors/[id], blood-donors, blood-inventory
- categories/[id], categories/reorder, categories
- chamber-photos/[id], chamber-photos
- custom-pages/[id], custom-pages
- doctor-claims/[id], doctor-invites, doctor-listings/[id], doctor-photos/[id], doctor-reviews/[id]
- doctors/[id], doctors/bulk, doctors
- entity-search
- hospitals/[id], hospitals
- leads/[id]
- locations/[id], locations/import, locations
- notifications/[id]/retry, notifications/[id], notifications/dispatch, notifications
- page-submissions/[id]
- polls/[id]/close, polls/[id], polls
- qa/answer
- questions/[id], questions/bulk
- reports/[id], reports/bulk
- reviews/[id], reviews/bulk
- symptoms/[id], symptoms
- test-catalog/[id], test-catalog

The remaining two files are login and sign-out. They own the authentication lifecycle and do not use requireRoleApi. Login checks active admin membership after Supabase authentication; sign-out clears the session.

### Permission-model discrepancy — follow-up required

nav-config.ts ROLE_DEFAULTS declares moderator.canModerate=true, but the current moderation Server Components use requireRole('admin'). Therefore a moderator account does not currently satisfy the page-level gate for reviews, question, answer or report queues. The new navigation does not grant this role access or weaken server gates. The intended Moderator capability and actual route policy must be reconciled in a separate explicit permissions decision.

## 4. Validation review

A search marker for Zod safeParse was found in 55 route files. The other 13 do not all lack validation; the source shows several purpose-built validators:

| Route file | Observed validation / input handling |
|---|---|
| chamber-photos/[id] | UUID validation with isUuid |
| chamber-photos | chamber UUID validation; FormData parsing; photo-specific file and storage checks |
| doctor-claims/[id] | UUID validation and parseDecision |
| doctor-invites | doctor UUID validation and parseInviteDays range parsing |
| doctor-listings/[id] | UUID validation and parseListingDecision |
| doctor-photos/[id] | UUID validation and parsePhotoDecision |
| doctor-reviews/[id] | parseRevisionId and parseReviewDecision |
| entity-search | type allow-list and minimum query length |
| notifications/[id]/retry | UUID format validation |
| notifications/dispatch | no request body; role gate plus idempotent dispatcher |
| polls/[id]/close | no explicit UUID validation for the route parameter observed; add a targeted validation follow-up |
| login | JSON body is manually read and email is normalised; add a schema/type check before calling trim on untrusted input |
| sign-out | no request body |

This table distinguishes Zod usage from custom validation. It does not certify all validation rules or all query parameters; malformed, oversized and adversarial input tests are still required for high-impact routes.

## 5. Audit trail coverage

The 64 route files containing writeAudit include the representative data mutations and governance operations inspected.

The four file exceptions are:

1. entity-search — read-only lookup.
2. login — authentication lifecycle.
3. sign-out — authentication lifecycle.
4. notifications/dispatch — the dispatcher records push outcome and idempotency state on the notification row (push_dispatched_at / push_result), but does not separately record the human admin who manually triggered dispatch in audit_logs.

The notification dispatch exception is not an untracked send. A separate actor-level audit event may be useful for governance, but this redesign does not change dispatch or retry semantics.

## 6. Same-origin / CSRF marker

isSameOrigin is used by four agent routes:

- agent/actions/[id]/decide
- agent/grants/preset
- agent/grants
- agent/tokens

This is a source marker inventory, not a conclusion that the other cookie-authenticated mutations are exploitable. A complete CSRF assessment must inspect cookie SameSite settings, origin/referer behaviour and each mutation's request path. Keep that review separate from shell UI changes.

## 7. Phase 0 follow-ups to close before production merge

- Add UUID validation to polls/[id]/close.
- Add type-safe schema validation to login request JSON.
- Decide whether manual scheduled-notification dispatch should emit a separate actor audit event.
- Reconcile moderator/editor capability declarations with the actual Server Component route gates.
- Complete same-origin/CSRF review for cookie-authenticated state-changing handlers.
- Add integration tests for representative 401/403/400/404/409/500 outcomes; source marker presence alone does not prove correct response behaviour.
- Verify all role-specific routes in a real authenticated browser session.
