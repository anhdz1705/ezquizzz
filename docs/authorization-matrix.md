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
and session from PostgreSQL on every protected request. The JWT role claim is not trusted
for authorization.

Ownership always comes from `req.user`:

- Student attempt, answer, result, review, gradebook, profile, and notification access uses
  `user_id = req.user.id`.
- Teacher course, CLO, class section, question, quiz, proctoring, report, participant result,
  security event, join code, and export access verifies teacher ownership or course assignment (`teacher_course_assignments` / `created_by = req.user.id`).
- Admin routes intentionally have global scope after `protect` and
  `restrictTo('admin')`.

## Public And Authentication Routes

| Method | Route | Access | Resource rule |
| --- | --- | --- | --- |
| GET | `/api` | Public | Health response only |
| GET | `/api/health` | Public | Verifies PostgreSQL connectivity (`200` healthy, `503` degraded) |
| POST | `/api/auth/login` | Public | Requested role must match the user's database role; supports student one-time `exam_bypass_code` when `login_mode = 'bypass_code'` |
| POST | `/api/auth/2fa/verify-login` | Public | Requires a short-lived admin login challenge bound to the current token version plus a fresh TOTP code |
| POST | `/api/auth/google-login` | Public | Verified Google email; Google login is student-only |
| POST | `/api/auth/verify-email` | Public | Valid, unexpired, one-time teacher email token; then creates a session |
| POST | `/api/auth/resend-verification` | Public | Rotates the token for an active, unverified teacher; generic response prevents enumeration |
| POST | `/api/auth/forgot-password` | Public | One-time reset token flow; the token is stored SHA-256 hashed and the response is generic whether or not the email exists |
| POST | `/api/auth/reset-password` | Public | Valid, unexpired reset token required |
| POST | `/api/auth/refresh` | Public | Rotates a valid refresh session cookie |
| POST | `/api/auth/logout` | Public | Revokes the supplied refresh session; idempotent |
| POST | `/api/auth/force-change-password` | Authenticated | Allows first-login password change and sets `must_change_password = false` |
| GET | `/api/join/:code` | Public | Join code is the capability; only limited quiz metadata |
| POST | `/api/contact` | Public | Creates a contact message only |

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
| GET | `/api/student-dashboard/exam-timeline` | Current student's scheduled exams across enrolled classes |
| GET | `/api/student-dashboard/gradebook` | Current student's course grades and CLO attainment summary |
| GET | `/api/student-dashboard/smart-review` | Due cards belong only to current student |
| POST | `/api/student-dashboard/smart-review/:cardId/answer` | Card ID and current student `user_id` must match |
| POST | `/api/student-dashboard/join/lookup` | Current student plus valid join-code eligibility |
| POST | `/api/student-dashboard/join` | Participant row is created for current student |
| GET | `/api/student-dashboard/my-quizzes` | Participant/attempt state for current student |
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
| GET | `/api/student-dashboard/courses/:courseId/my-attainment` | Current student's CLO attainment in an enrolled course |

## Teacher Routes

Every route below first runs `protect` and `restrictTo('teacher')`.

| Method | Route | Resource rule |
| --- | --- | --- |
| GET | `/api/teacher/dashboard` | Aggregates quizzes/questions/classes owned by current teacher |
| GET | `/api/teacher/categories` | System categories plus current teacher's categories |
| POST | `/api/teacher/categories` | `created_by` comes from current teacher |
| POST | `/api/teacher/ai/generate-questions` | Current teacher AI question generation via Gemini |
| POST | `/api/teacher/ai/extract-document` | Extracts text from uploaded DOCX/PDF/TXT for AI prompt context |
| GET | `/api/teacher/questions` | Accessible to current teacher (own questions or assigned course bank) |
| GET | `/api/teacher/questions/export` | Exports filtered question bank for current teacher |
| GET | `/api/teacher/questions/:id` | Question ID and teacher access must match |
| POST | `/api/teacher/questions` | Owner is current teacher |
| POST | `/api/teacher/questions/import-csv` | Imported atomically within a single transaction |
| POST | `/api/teacher/questions/import-xlsx` | Parses and imports `.xlsx` question bank atomically |
| POST | `/api/teacher/questions/bulk-create` | Owner is current teacher |
| PATCH | `/api/teacher/questions/:id` | Question ID and teacher access must match |
| DELETE | `/api/teacher/questions/:id` | Question ID and teacher access must match |
| GET | `/api/teacher/quizzes` | Accessible to current teacher |
| GET | `/api/teacher/quizzes/:quizId/join-code` | Quiz ID and teacher access must match |
| POST | `/api/teacher/quizzes/:quizId/join-code` | Quiz ID and teacher access must match |
| PUT | `/api/teacher/quizzes/:quizId/join-code/disable` | Quiz ID and teacher access must match |
| POST | `/api/teacher/quizzes/blueprint/availability` | Checks question bank availability against CLO/Bloom blueprint rules |
| POST | `/api/teacher/quizzes/blueprint/sample-preview` | Samples questions matching blueprint matrix rules |
| GET | `/api/teacher/quizzes/:id` | Quiz ID and teacher access checked before settings/questions load |
| POST | `/api/teacher/quizzes` | `created_by` comes from current teacher |
| PATCH | `/api/teacher/quizzes/:id` | Quiz ID and teacher access checked before mutation |
| DELETE | `/api/teacher/quizzes/:id` | Quiz ID and teacher access checked before deletion |
| PUT | `/api/teacher/quizzes/:id/questions` | Quiz and attached questions must be accessible to current teacher |
| PUT | `/api/teacher/quizzes/:id/release-results` | Owned quiz checked before participant/result update |
| POST | `/api/teacher/quizzes/:id/schedule-class` | Schedules a course quiz for an assigned class section |
| GET | `/api/teacher/reports` | Reports aggregate current teacher's quizzes only |
| GET | `/api/teacher/reports/:id/export` | Owned quiz checked before Excel/CSV export |
| GET | `/api/teacher/reports/:quizId/security` | Owned quiz only |
| GET | `/api/teacher/reports/:quizId/security/:attemptId/events` | Owned quiz plus matching attempt |
| GET | `/api/teacher/reports/:quizId/item-analysis` | Owned quiz only (computes CTT $p$, $D$, KR-20) |
| GET | `/api/teacher/reports/:quizId/monitor` | Owned quiz only |
| GET | `/api/teacher/reports/:quizId/monitor/stream` | Owned quiz only; SSE contains active attempts for that quiz |
| GET | `/api/teacher/reports/:id/attempts` | Owned quiz checked before student result data is read |
| POST | `/api/teacher/reports/:quizId/attempts/:attemptId/invalidate` | Owned quiz plus matching locked attempt |
| POST | `/api/teacher/reports/:quizId/attempts/:attemptId/proctor-action` | Live proctor intervention (`unlock_resume`, `extend_time`, `force_submit`, `issue_bypass_code`) on owned quiz |
| GET | `/api/teacher/reports/:id/question-stats` | Owned quiz checked before answer statistics load |
| GET | `/api/teacher/profile` | Current teacher only |
| POST | `/api/teacher/profile/avatar` | Avatar path is written only to current teacher |
| PATCH | `/api/teacher/profile` | Current teacher only |
| GET | `/api/teacher/semesters` | Lists academic semesters |
| GET | `/api/teacher/classes` | Lists class sections assigned to current teacher |
| POST | `/api/teacher/classes` | Creates a class section for an assigned course |
| GET | `/api/teacher/classes/:classId` | Class section must belong to current teacher |
| PATCH | `/api/teacher/classes/:classId` | Class section must belong to current teacher |
| DELETE | `/api/teacher/classes/:classId` | Class section must belong to current teacher |
| GET | `/api/teacher/classes/:classId/students` | Lists enrolled students in teacher's class section |
| POST | `/api/teacher/classes/:classId/students` | Enrolls a student in teacher's class section |
| POST | `/api/teacher/classes/:classId/students/import-xlsx` | Imports class roster from `.xlsx` |
| PATCH | `/api/teacher/classes/:classId/students/:enrollmentId` | Updates enrollment in teacher's class section |
| DELETE | `/api/teacher/classes/:classId/students/:enrollmentId` | Removes enrollment from teacher's class section |
| POST | `/api/teacher/classes/:classId/students/:studentId/reset-password` | Issues initial password (if unactivated) or 6-digit exam bypass code (if activated) |
| GET | `/api/teacher/classes/:classId/gradebook` | Class gradebook and CLO matrix |
| GET | `/api/teacher/courses` | Courses assigned to or created by current teacher |
| POST | `/api/teacher/courses` | Creates a course |
| GET | `/api/teacher/courses/:id` | Course access verified |
| PATCH | `/api/teacher/courses/:id` | Course access verified |
| DELETE | `/api/teacher/courses/:id` | Course access verified; prevents deletion if referenced |
| GET | `/api/teacher/courses/:courseId/clos` | Course access verified |
| POST | `/api/teacher/courses/:courseId/clos` | Course access verified |
| PATCH | `/api/teacher/clos/:id` | Course access verified through CLO record |
| DELETE | `/api/teacher/clos/:id` | Course access verified; soft-deactivates if referenced |
| PUT | `/api/teacher/courses/:courseId/clos/order` | Course access verified |
| GET | `/api/teacher/courses/:courseId/components` | Course access verified |
| POST | `/api/teacher/courses/:courseId/components` | Course access verified; validates allocation sum = 100% |
| PATCH | `/api/teacher/components/:id` | Course access verified; validates allocation sum = 100% |
| DELETE | `/api/teacher/components/:id` | Course access verified; prevents deletion if referenced by quizzes |
| GET | `/api/teacher/courses/:courseId/alignment` | Course access verified; returns matrix, weights, warnings |
| GET | `/api/teacher/courses/:courseId/attainment` | Course access verified; computes OBE attainment, pass rates, radar data, student matrix |
| GET | `/api/teacher/courses/:courseId/attainment/export` | Course access verified; generates AUN-QA accreditation export tables and metadata |
| GET | `/api/teacher/quizzes/:id/clo-report` | Quiz access verified; returns quiz-level CLO attainment and student breakdown |

## Admin Routes

Every route below first runs `protect` and `restrictTo('admin')`. Admin scope is
global by design.

| Method | Route |
| --- | --- |
| GET | `/api/admin/dashboard` |
| GET | `/api/admin/activity-logs` |
| GET | `/api/admin/users` |
| POST | `/api/admin/users` |
| POST | `/api/admin/users/students/batch-preview` |
| POST | `/api/admin/users/students/batch-execute` |
| POST | `/api/admin/users/students/export-vouchers` |
| PATCH | `/api/admin/users/:id/status` |
| POST | `/api/admin/users/:id/reset-password` |
| GET | `/api/admin/categories` |
| POST | `/api/admin/categories` |
| PATCH | `/api/admin/categories/:id` |
| DELETE | `/api/admin/categories/:id` |
| GET | `/api/admin/academic/semesters` |
| POST | `/api/admin/academic/semesters` |
| PATCH | `/api/admin/academic/semesters/:id` |
| DELETE | `/api/admin/academic/semesters/:id` |
| GET | `/api/admin/academic/courses` |
| POST | `/api/admin/academic/courses` |
| PATCH | `/api/admin/academic/courses/:id` |
| DELETE | `/api/admin/academic/courses/:id` |
| GET | `/api/admin/academic/courses/:courseId/assignments` |
| POST | `/api/admin/academic/courses/:courseId/assignments` |
| DELETE | `/api/admin/academic/assignments/:id` |
| GET | `/api/admin/academic/classes` |
| PATCH | `/api/admin/academic/classes/:classId/reassign-teacher` |
| GET | `/api/auth/2fa/status` |
| POST | `/api/auth/2fa/setup` |
| POST | `/api/auth/2fa/enable` |
| POST | `/api/auth/2fa/disable` |

## Sensitive Capability Coverage

| Group | Enforcement |
| --- | --- |
| Quiz | Teacher access by ownership or course assignment; student access by publication/participant rules |
| Attempt | Student ownership by `user_id`; teacher access only through an owned/assigned quiz |
| Proctor Intervention | Teacher-only on owned/assigned quiz; every action (`unlock_resume`, `extend_time`, `force_submit`, `issue_bypass_code`) is recorded in `attempt_security_events` and `activity_logs` |
| Result | Student can review only own attempt; teacher can read only results for owned/assigned quiz |
| AI generation | Teacher-only route group with per-account rate limiting |
| Avatar upload | Role-protected; destination user comes from session |
| Import | Teacher/Admin CSV & Excel endpoints; row limit, full validation, and atomic transaction |
| Export | Teacher-only, owned/assigned quiz or course |

## Retired Route Groups

All legacy SaaS / billing / community endpoints (`/api/payments/*`, `/api/teacher/subscription/*`, `/api/teacher/billing/*`, `/api/admin/payments/*`, `/api/teacher/community-contributions/*`, `/api/admin/community-contributions/*`, `/api/student-dashboard/practice-quizzes/*`, `/api/teacher-requests/*`, `/api/institutions/*`) and legacy question approval queue endpoints (`/api/teacher/questions/pending-approvals`, `/approve`, `/reject`) are unmounted and return `404`.

## Remaining Risks

- `/uploads` remains a public static mount because avatars are intentionally public.
  No teacher-evidence route or directory is part of the application.
- Application rate limiting is in place (SEC-001): login, registration, account
  recovery, join-code lookup, contact, and AI generation each have a named limiter,
  plus a global cap on `/api`. Thresholds are overridable per environment.
  Deployment-level limiting is still recommended in front of it.
- `POST /api/auth/google-login` verifies the token audience against
  `GOOGLE_CLIENT_ID` before trusting any identity claim, and fails closed when
  that variable is unset.
- Email delivery failure does not roll back a successfully created teacher account;
  the user must use the resend endpoint after mail service recovery.
