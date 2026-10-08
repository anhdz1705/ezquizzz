# Backend Authorization Matrix

This document inventories the routes mounted by `server/src/app.js` (ordered mount
list in `server/src/http/api.routes.js`, routers in `server/src/http/portals/`).
Authorization is enforced by the backend. Frontend route guards are not part of the
security boundary.

## Enforcement Rules

| Situation | Response |
| --- | --- |
| Missing, malformed, expired, or revoked session token | `401` |
| Authenticated user with the wrong database role | `403` |
| Locked or inactive authenticated account | `403` |
| Teacher whose email is not verified | `403` with `EMAIL_VERIFICATION_REQUIRED` |
| Owned resource is absent or belongs to another user | `404` where hiding existence is appropriate |
| Request explicitly supplies another user's identity | `403` |

`protect` reloads the user, role, status, email-verification state, token version,
and session from MySQL on every protected request. The JWT role claim is not trusted
for authorization.

Ownership always comes from `req.user`:

- Student attempt, answer, result, review, profile, and notification access uses
  `user_id = req.user.id`.
- Teacher question, quiz, contribution, report, participant result, security event,
  join code, and export access uses `created_by = req.user.id`.
- Teacher payment, subscription, billing, and credit access uses
  `user_id = req.user.id`.
- Admin routes intentionally have global scope after `protect` and
  `restrictTo('admin')`.

## Public And Authentication Routes

| Method | Route | Access | Resource rule |
| --- | --- | --- | --- |
| GET | `/api` | Public | Health response only |
| POST | `/api/auth/login` | Public | Requested role must match the user's database role. Every failure to prove identity — unknown email, wrong role, Google-only account, wrong password — returns one indistinguishable `401`; account status is only revealed after the password verifies |
| POST | `/api/auth/2fa/verify-login` | Public | Requires a short-lived admin login challenge bound to the current token version plus a fresh TOTP code |
| POST | `/api/auth/google-login` | Public | Verified Google email; Google login is student-only |
| POST | `/api/auth/register` | Public | Student-only; any requested non-student role is rejected |
| POST | `/api/auth/register/teacher` | Public | Server always assigns `teacher`; creates no session before email verification |
| POST | `/api/auth/verify-email` | Public | Valid, unexpired, one-time teacher email token; then creates a session |
| POST | `/api/auth/resend-verification` | Public | Rotates the token for an active, unverified teacher; generic response prevents enumeration |
| POST | `/api/auth/forgot-password` | Public | One-time reset token flow; the token is stored SHA-256 hashed and the response is generic whether or not the email exists |
| POST | `/api/auth/reset-password` | Public | Valid, unexpired reset token required |
| POST | `/api/auth/refresh` | Public | Rotates a valid refresh session cookie |
| POST | `/api/auth/logout` | Public | Revokes the supplied refresh session; idempotent |
| GET | `/api/join/:code` | Public | Join code is the capability; only limited quiz metadata |
| POST | `/api/contact` | Public | Creates a contact message only |
| POST | `/api/payments/zalopay/callback` | Public | ZaloPay MAC must verify before any payment mutation |

## Shared Authenticated Routes

These routes are available to student, teacher, and admin accounts. Every query is
scoped to the authenticated user's `user_id`.

| Method | Route | Access | Resource rule |
| --- | --- | --- | --- |
| GET | `/api/auth/sessions` | Authenticated | Lists only current user's active sessions |
| DELETE | `/api/auth/sessions/others` | Authenticated | Revokes current user's sessions except the session making the request |
| DELETE | `/api/auth/sessions/:id` | Authenticated | Session ID and current `user_id` must match |
| GET | `/api/notifications` | Authenticated | Only current user's notifications |
| GET | `/api/notifications/stream` | Authenticated | SSE channel is scoped to current `user_id` |
| GET | `/api/notifications/unread-count` | Authenticated | Only current user's unread count |
| PATCH | `/api/notifications/read-all` | Authenticated | Updates only current user's notifications |
| PATCH | `/api/notifications/:id/read` | Authenticated | Both notification ID and current `user_id` must match |

## Student Routes

Every route below first runs `protect` and `restrictTo('student')`.

| Method | Route | Resource rule |
| --- | --- | --- |
| GET | `/api/student-dashboard/summary` | Aggregates only the current student's attempts/profile |
| GET | `/api/student-dashboard/quizzes` | Published/eligible quiz listing plus current student's state |
| GET | `/api/student-dashboard/history` | Current student's submitted attempts only |
| GET | `/api/student-dashboard/smart-review` | Due cards belong only to current student |
| POST | `/api/student-dashboard/smart-review/:cardId/answer` | Card ID and current student `user_id` must match |
| POST | `/api/student-dashboard/join/lookup` | Current student plus valid join-code eligibility |
| POST | `/api/student-dashboard/join` | Participant row is created for current student |
| GET | `/api/student-dashboard/my-quizzes` | Participant/attempt state for current student |
| GET | `/api/student-dashboard/practice-quizzes` | Approved public practice quizzes |
| GET | `/api/student-dashboard/practice-quizzes/:id` | Approved public practice quiz |
| GET | `/api/student-dashboard/practice-quizzes/:quizId/reviews` | Community review data; own-review fields use current student |
| PUT | `/api/student-dashboard/practice-quizzes/:quizId/review` | Current student must have a submitted attempt |
| DELETE | `/api/student-dashboard/practice-quizzes/:quizId/review` | Deletes only current student's review |
| PATCH | `/api/student-dashboard/profile` | Current student's profile only |
| POST | `/api/student-dashboard/profile/avatar` | Avatar path is written only to current student |
| PATCH | `/api/student-dashboard/profile/password` | Changes current student's password and session state |
| GET | `/api/student-dashboard/quiz/:id` | Published quiz plus participant/access eligibility |
| POST | `/api/student-dashboard/quiz/:id/start` | Current participant, attempt limit, availability, and quiz state |
| POST | `/api/student-dashboard/quiz/:id/submit` | Attempt ID, quiz ID, and current `user_id` must match |
| POST | `/api/student-dashboard/quiz/save-answer` | Attempt must belong to current student and be `in_progress` |
| POST | `/api/student-dashboard/quiz/heartbeat` | Attempt must belong to current student, be `in_progress`, and carry its device token |
| POST | `/api/student-dashboard/quiz/security-event` | Attempt must belong to current student and be `in_progress` |
| GET | `/api/student-dashboard/quiz/review/:attemptId` | Submitted attempt must belong to current student |

## Teacher Routes

Every route below first runs `protect` and `restrictTo('teacher')`.
Teacher authorization depends on the database role and `email_verified_at`; it does
not depend on an admin approval or verification-request status.

| Method | Route | Resource rule |
| --- | --- | --- |
| GET | `/api/teacher/dashboard` | Aggregates quizzes/questions owned by current teacher |
| GET | `/api/teacher/categories` | System categories plus current teacher's categories |
| POST | `/api/teacher/categories` | `created_by` comes from current teacher |
| POST | `/api/teacher/ai/generate-questions` | Current teacher subscription and credit policy |
| GET | `/api/teacher/subscription/me` | Current teacher only |
| GET | `/api/teacher/subscription/plans` | Authenticated teacher plan catalog |
| POST | `/api/teacher/subscription/payments/zalopay/create` | Payment `user_id` comes from current teacher |
| GET | `/api/teacher/subscription/payments/:orderId` | Order ID and current teacher `user_id` must match |
| GET | `/api/teacher/subscription/payments` | Current teacher payment history |
| GET | `/api/teacher/billing/overview` | Current teacher subscription and payment totals |
| GET | `/api/teacher/billing/payments` | Current teacher payment rows |
| GET | `/api/teacher/billing/credits` | Current teacher credit rows |
| GET | `/api/teacher/questions` | `created_by = current teacher` |
| GET | `/api/teacher/questions/:id` | Question ID and `created_by` must match |
| POST | `/api/teacher/questions` | Owner is current teacher; category entitlement checked |
| POST | `/api/teacher/questions/import-csv` | Every row is validated against current teacher's category entitlement and imported atomically |
| POST | `/api/teacher/questions/bulk-create` | Owner is current teacher; category entitlement checked |
| PATCH | `/api/teacher/questions/:id` | Question ID and `created_by` must match |
| DELETE | `/api/teacher/questions/:id` | Question ID and `created_by` must match |
| GET | `/api/teacher/quizzes` | `created_by = current teacher` |
| GET | `/api/teacher/community-contributions` | Current teacher's contributed quizzes |
| GET | `/api/teacher/quizzes/:quizId/join-code` | Quiz ID and `created_by` must match |
| POST | `/api/teacher/quizzes/:quizId/join-code` | Quiz ID and `created_by` must match |
| PUT | `/api/teacher/quizzes/:quizId/join-code/disable` | Quiz ID and `created_by` must match |
| PUT | `/api/teacher/quizzes/:quizId/submit-contribution` | Owned quiz only |
| PUT | `/api/teacher/quizzes/:quizId/withdraw-contribution` | Owned quiz only |
| GET | `/api/teacher/quizzes/:id` | Quiz ID and `created_by` checked before settings/questions load |
| POST | `/api/teacher/quizzes` | `created_by` comes from current teacher |
| PATCH | `/api/teacher/quizzes/:id` | Quiz ID and `created_by` checked before mutation |
| DELETE | `/api/teacher/quizzes/:id` | Quiz ID and `created_by` checked before deletion |
| PUT | `/api/teacher/quizzes/:id/questions` | Quiz and every attached question must be teacher-owned |
| PUT | `/api/teacher/quizzes/:id/release-results` | Owned quiz checked before participant/result update |
| GET | `/api/teacher/reports` | Reports aggregate current teacher's quizzes only |
| GET | `/api/teacher/reports/:id/export` | Owned quiz checked before export entitlement and result load |
| GET | `/api/teacher/reports/:quizId/security` | Owned quiz only |
| GET | `/api/teacher/reports/:quizId/security/:attemptId/events` | Owned quiz plus matching attempt |
| GET | `/api/teacher/reports/:quizId/item-analysis` | Owned quiz only |
| GET | `/api/teacher/reports/:quizId/monitor` | Owned quiz only |
| GET | `/api/teacher/reports/:quizId/monitor/stream` | Owned quiz only; SSE contains active attempts for that quiz |
| GET | `/api/teacher/reports/:id/attempts` | Owned quiz checked before student result data is read |
| POST | `/api/teacher/reports/:quizId/attempts/:attemptId/invalidate` | Owned quiz plus matching locked attempt |
| GET | `/api/teacher/reports/:id/question-stats` | Owned quiz checked before answer statistics load |
| GET | `/api/teacher/profile` | Current teacher only |
| POST | `/api/teacher/profile/avatar` | Avatar path is written only to current teacher |
| PATCH | `/api/teacher/profile` | Current teacher only |
| GET | `/api/teacher/courses` | Current teacher courses only |
| POST | `/api/teacher/courses` | `teacher_id` comes from current teacher |
| GET | `/api/teacher/courses/:id` | Course ID and `teacher_id` must match |
| PATCH | `/api/teacher/courses/:id` | Course ID and `teacher_id` must match |
| DELETE | `/api/teacher/courses/:id` | Course ID and `teacher_id` must match; prevents deletion if referenced |
| GET | `/api/teacher/courses/:courseId/clos` | Course ID and `teacher_id` must match |
| POST | `/api/teacher/courses/:courseId/clos` | Course ID and `teacher_id` must match |
| PATCH | `/api/teacher/clos/:id` | Course ownership verified through CLO record |
| DELETE | `/api/teacher/clos/:id` | Course ownership verified; soft-deactivates if referenced |
| PUT | `/api/teacher/courses/:courseId/clos/order` | Course ID and `teacher_id` must match |
| GET | `/api/teacher/courses/:courseId/components` | Course ID and `teacher_id` must match |
| POST | `/api/teacher/courses/:courseId/components` | Course ID and `teacher_id` must match; validates allocation sum = 100% |
| PATCH | `/api/teacher/components/:id` | Course ownership verified; validates allocation sum = 100% |
| DELETE | `/api/teacher/components/:id` | Course ownership verified; prevents deletion if referenced by quizzes |
| GET | `/api/teacher/courses/:courseId/alignment` | Course ID and `teacher_id` must match; returns matrix, weights, warnings |
| GET | `/api/teacher/courses/:courseId/attainment` | Course ID and `teacher_id` must match; computes OBE attainment, pass rates, radar data, student matrix |
| GET | `/api/teacher/courses/:courseId/attainment/export` | Course ID and `teacher_id` must match; generates AUN-QA accreditation export tables and metadata |
| GET | `/api/teacher/quizzes/:id/clo-report` | Quiz ID and `created_by` must match; returns quiz-level CLO attainment and student breakdown |

## Admin Routes

Every route below first runs `protect` and `restrictTo('admin')`. Admin scope is
global by design.

| Method | Route |
| --- | --- |
| GET | `/api/admin/dashboard` |
| GET | `/api/admin/activity-logs` |
| GET | `/api/admin/users` |
| PATCH | `/api/admin/users/:id/status` |
| GET | `/api/admin/categories` |
| POST | `/api/admin/categories` |
| PATCH | `/api/admin/categories/:id` |
| DELETE | `/api/admin/categories/:id` |
| GET | `/api/admin/community-contributions` |
| GET | `/api/admin/community-contributions/:quizId` |
| PUT | `/api/admin/community-contributions/:quizId/approve` |
| PUT | `/api/admin/community-contributions/:quizId/reject` |
| GET | `/api/admin/payments/summary` |
| GET | `/api/admin/payments` |
| GET | `/api/admin/payments/:id` |
| GET | `/api/auth/2fa/status` |
| POST | `/api/auth/2fa/setup` |
| POST | `/api/auth/2fa/enable` |
| POST | `/api/auth/2fa/disable` |

## Sensitive Capability Coverage

| Group | Enforcement |
| --- | --- |
| Quiz | Teacher ownership by `created_by`; student access by publication/participant rules |
| Attempt | Student ownership by `user_id`; teacher access only through an owned quiz |
| Result | Student can review only own attempt; teacher can read only results for owned quiz |
| Payment | Teacher sees only own `user_id`; callback requires provider MAC; admin is global |
| Subscription | Teacher-only route group and current teacher `user_id` |
| AI generation | Teacher-only route group plus subscription/credit policy |
| Avatar upload | Role-protected; destination user comes from session |
| Import | Teacher-only CSV endpoint; current teacher category scope, row limit, full validation, and one transaction for the whole file |
| Export | Teacher-only, owned quiz, then export entitlement check |

## Retired Route Groups

All `/api/teacher-requests`, `/api/institutions`,
`/api/admin/teacher-requests`, and `/api/admin/institutions` endpoints are unmounted
and return `404`. Teacher evidence upload and teacher-request SSE are also removed.

## Remaining Risks

- `/uploads` remains a public static mount because avatars are intentionally public.
  No teacher-evidence route or directory is part of the application.
- Application rate limiting is in place (SEC-001): login, registration, account
  recovery, join-code lookup, contact, AI generation, and payment polling each
  have a named limiter, plus a global cap on `/api`. Thresholds are overridable
  per environment. Deployment-level limiting is still recommended in front of it.
- `POST /api/auth/google-login` verifies the token audience against
  `GOOGLE_CLIENT_ID` before trusting any identity claim, and fails closed when
  that variable is unset.
- Email delivery failure does not roll back a successfully created teacher account;
  the user must use the resend endpoint after mail service recovery.
