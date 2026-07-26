# Teacher Verification And Institution Removal

## Decision

Teacher accounts register through a dedicated server endpoint. The server assigns
the `teacher` role, requires one-time email verification, and grants Teacher Portal
access without admin approval. Institution and advanced teacher verification are
outside the current product scope.

## Removed Inventory

| Area | Removed |
| --- | --- |
| Routes | Public teacher-request and institution routes; admin moderation routes; teacher-request SSE |
| Controllers | `teacherRequestController`, `institutionController` |
| Services | Teacher-request realtime helper; frontend teacher-request, institution, and admin API methods |
| Middleware | No dedicated legacy middleware existed; shared auth middleware now enforces teacher email verification |
| UI | Teacher-request status/supplement page; dormant Admin request and institution panels/modals |
| Mail | Approval, rejection, OTP, request-received, and more-info templates |
| Notifications/activity | Teacher-request notification producers, obsolete linked rows, and teacher-request activity rows |
| Uploads | Teacher evidence upload parser, endpoint behavior, and `uploads/teacher-evidence` |
| Database | Four legacy tables and five institution/employment fields on `teacher_profiles` |
| Seed | Institution catalog seed and institution fields in demo teacher profile |
| Tests | Ownership/moderation tests for retired endpoints, replaced by explicit `404` coverage |
| Docs | Retired endpoints, Admin features, SSE flow, and institution seed instructions |

The retired tables are:

- `teacher_requests`
- `teacher_email_verifications`
- `institution_domains`
- `education_institutions`

The retired `teacher_profiles` columns are:

- `institution`
- `department`
- `title`
- `employee_id`
- `specialization`

## Retained Dependencies

The following similarly named fields are unrelated and remain in use:

- `student_profiles.school`
- `contact_messages.organization`
- subscription plan code and entitlements for `organization`
- teacher `phone`, `bio`, and avatar
- public avatar delivery through `/uploads`

No remaining application query imports the removed controllers, reads the retired
tables/columns, or writes teacher evidence.

## Replacement Email Policy

`users` now stores:

- `email_verified_at`
- `email_verification_token_hash`
- `email_verification_expires_at`

Only a SHA-256 token hash is stored. A raw token is sent by email, expires after the
configured TTL, is rotated on resend, and is cleared after first successful use.
Teacher login, protected requests, and refresh-token rotation all reject an
unverified teacher with `403 EMAIL_VERIFICATION_REQUIRED`.

The student registration endpoint remains student-only. Teacher registration uses
`POST /api/auth/register/teacher`, where the role is assigned by the server.

## Migration

Run:

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root -P 3307 ezquizz < server\database\migrations\migrate_remove_teacher_verification_institution.sql"
```

Before destructive DDL, the migration checks for foreign keys from non-retired
tables into any retired table and stops when one is found. It then:

1. Adds the three generic email-verification columns and unique token-hash index.
2. Marks existing teachers as verified using `last_login_at`, `created_at`, or
   migration time. This prevents an unexpected lockout of pre-existing accounts.
3. Deletes notifications and activity rows that belong exclusively to the retired workflow.
4. Drops the four retired tables.
5. Drops the five retired `teacher_profiles` columns.

The migration is idempotent. A development database that contains no data worth
preserving may instead be reset with the updated base schema.

## Rollback

The table and column drops are intentionally destructive. A data-preserving rollback
requires:

1. A database backup taken before migration.
2. Restoring that backup.
3. Reverting the application commit.

Recreating empty legacy tables is not a valid rollback because it cannot recover
teacher requests, evidence metadata, institution rows, or removed profile values.
