# Backend Authorization Matrix

This document inventories the routes mounted by `server/index.js`. Authorization is
enforced by the backend. Frontend route guards are not part of the security boundary.

## Enforcement Rules

| Situation | Response |
| --- | --- |
| Missing, malformed, expired, or revoked session token | `401` |
| Authenticated user with the wrong database role | `403` |
| Locked or inactive authenticated account | `403` |
| Owned resource is absent or belongs to another user | `404` where hiding existence is appropriate |
| Request explicitly supplies another user's identity | `403` |

`protect` reloads the user, role, status, token version, and session from MySQL on
every protected request. The JWT role claim is not trusted for authorization.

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
| POST | `/api/auth/login` | Public | Requested role must match the user's database role |
| POST | `/api/auth/google-login` | Public | Verified Google email; Google login is student-only |
| POST | `/api/auth/register` | Public | Only `student` or `teacher`; `admin` is rejected |
| POST | `/api/auth/forgot-password` | Public | One-time reset token flow |
| POST | `/api/auth/reset-password` | Public | Valid, unexpired reset token required |
| POST | `/api/auth/refresh` | Public | Rotates a valid refresh session cookie |
| POST | `/api/auth/logout` | Public | Revokes the supplied refresh session; idempotent |
| GET | `/api/join/:code` | Public | Join code is the capability; only limited quiz metadata |
| POST | `/api/contact` | Public | Creates a contact message only |
| POST | `/api/payments/zalopay/callback` | Public | ZaloPay MAC must verify before any payment mutation |

## Teacher Request And Institution Routes

| Method | Route | Access | Resource rule |
| --- | --- | --- | --- |
| POST | `/api/teacher-requests/send-verification-code` | Public | Starts email OTP verification |
| POST | `/api/teacher-requests/verify-email` | Public | Valid OTP for the submitted email |
| POST | `/api/teacher-requests/submit` | Public | Requires the strict verified-email submission flow |
| POST | `/api/teacher-requests` | Public, legacy | Creates only a teacher request; cannot create a user or role |
| GET | `/api/teacher-requests/status` | Teacher | Session email must own the request; foreign email is `403` |
| PUT | `/api/teacher-requests/:id/supplement` | Teacher | Request ID and session email must match in the locked query |
| GET | `/api/institutions/search` | Public | Active institutions; public fields only |
| POST | `/api/institutions/verify-email-domain` | Public | Active institution lookup; no mutation |
| POST | `/api/institutions/suggest` | Public | Always `pending`; client cannot set source or admin note |
| GET | `/api/institutions/:id` | Public | Active institution; public fields only |

## Shared Authenticated Routes

These routes are available to student, teacher, and admin accounts. Every query is
scoped to the authenticated user's `user_id`.

| Method | Route | Access | Resource rule |
| --- | --- | --- | --- |
| GET | `/api/notifications` | Authenticated | Only current user's notifications |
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
| POST | `/api/student-dashboard/quiz/security-event` | Attempt must belong to current student and be `in_progress` |
| GET | `/api/student-dashboard/quiz/review/:attemptId` | Submitted attempt must belong to current student |

## Teacher Routes

Every route below first runs `protect` and `restrictTo('teacher')`.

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
| GET | `/api/teacher/reports/:id/attempts` | Owned quiz checked before student result data is read |
| POST | `/api/teacher/reports/:quizId/attempts/:attemptId/invalidate` | Owned quiz plus matching locked attempt |
| GET | `/api/teacher/reports/:id/question-stats` | Owned quiz checked before answer statistics load |
| GET | `/api/teacher/profile` | Current teacher only |
| POST | `/api/teacher/profile/avatar` | Avatar path is written only to current teacher |
| PATCH | `/api/teacher/profile` | Current teacher only |

## Admin Routes

Every route below first runs `protect` and `restrictTo('admin')`. Admin scope is
global by design.

| Method | Route |
| --- | --- |
| GET | `/api/admin/dashboard` |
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
| GET | `/api/admin/institutions` |
| POST | `/api/admin/institutions` |
| PUT | `/api/admin/institutions/:id` |
| PUT | `/api/admin/institutions/:id/approve` |
| PUT | `/api/admin/institutions/:id/reject` |
| PUT | `/api/admin/institutions/:id/deactivate` |
| GET | `/api/admin/teacher-requests` |
| GET | `/api/admin/teacher-requests/stream` |
| GET | `/api/admin/teacher-requests/:id` |
| PUT | `/api/admin/teacher-requests/:id/approve` |
| PUT | `/api/admin/teacher-requests/:id/reject` |
| PUT | `/api/admin/teacher-requests/:id/request-more-info` |
| POST | `/api/admin/teacher-requests/:id/approve` |
| POST | `/api/admin/teacher-requests/:id/reject` |

The admin SSE route uses the same authenticated admin middleware as the other admin
routes. It does not accept JWTs in the query string.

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
| Teacher evidence upload | Public strict submission or teacher-owned supplement request |
| Import | No backend import endpoint is currently mounted |
| Export | Teacher-only, owned quiz, then export entitlement check |

## Findings Closed By This Review

1. `GET /api/teacher-requests/status` was public and allowed personal-data lookup by
   arbitrary email. It now requires a teacher session and uses the session email.
2. `PUT /api/teacher-requests/:id/supplement` was public and accepted a request ID
   without authenticated ownership. It now requires a teacher session and locks only
   a row whose ID and email both match the session.
3. Public institution search/detail responses exposed suggester identity and admin
   notes. Public queries now select a dedicated public projection.
4. Public institution suggestions could set `source` and `admin_note`. The backend
   now forces `source = public_suggestion`, `status = pending`, and a null admin note.

## Remaining Risks

- `/uploads` is a public static mount. Avatar files are intended to be public, but
  teacher evidence files also use unguessable static URLs rather than authenticated,
  expiring downloads. Moving evidence to a private download endpoint requires a
  coordinated frontend download flow.
- The backward-compatible `POST /api/teacher-requests` route does not use the strict
  OTP submission path. It cannot create an account or assign a role, but it should be
  removed once legacy callers are formally retired.
- Public OTP, contact, institution suggestion, login, and password-reset endpoints
  should be protected by deployment-level and/or application rate limiting.
