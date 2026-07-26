-- Remove the retired teacher-verification and institution modules.
-- Existing teachers are grandfathered as email verified so this migration does
-- not lock accounts that predate the new email-verification policy.

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

SET @external_fk_count = (
    SELECT COUNT(*)
    FROM information_schema.key_column_usage
    WHERE referenced_table_schema = @schema_name
      AND referenced_table_name IN (
          'teacher_requests',
          'teacher_email_verifications',
          'institution_domains',
          'education_institutions'
      )
      AND table_name NOT IN (
          'teacher_requests',
          'teacher_email_verifications',
          'institution_domains',
          'education_institutions'
      )
);
SET @sql = IF(
    @external_fk_count = 0,
    'DO 0',
    'SELECT * FROM migration_blocked_unexpected_teacher_verification_foreign_keys'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'users'
          AND column_name = 'email_verified_at'
    ),
    'DO 0',
    'ALTER TABLE users ADD COLUMN email_verified_at DATETIME NULL AFTER reset_token_expiry'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'users'
          AND column_name = 'email_verification_token_hash'
    ),
    'DO 0',
    'ALTER TABLE users ADD COLUMN email_verification_token_hash CHAR(64) NULL AFTER email_verified_at'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'users'
          AND column_name = 'email_verification_expires_at'
    ),
    'DO 0',
    'ALTER TABLE users ADD COLUMN email_verification_expires_at DATETIME NULL AFTER email_verification_token_hash'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema = @schema_name
          AND table_name = 'users'
          AND index_name = 'uq_users_email_verification_token_hash'
    ),
    'DO 0',
    'ALTER TABLE users ADD UNIQUE KEY uq_users_email_verification_token_hash (email_verification_token_hash)'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

UPDATE users
SET email_verified_at = COALESCE(email_verified_at, last_login_at, created_at, NOW())
WHERE role = 'teacher';

DELETE FROM notifications
WHERE link IN (
    '/admin/dashboard?tab=requests',
    '/teacher/register',
    '/teacher/login',
    '/teacher/dashboard?tab=profile'
);

DELETE FROM activity_logs
WHERE target_type = 'teacher_request'
   OR action LIKE 'teacher_request_%';

DROP TABLE IF EXISTS teacher_requests;
DROP TABLE IF EXISTS teacher_email_verifications;
DROP TABLE IF EXISTS institution_domains;
DROP TABLE IF EXISTS education_institutions;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'teacher_profiles'
          AND column_name = 'institution'
    ),
    'ALTER TABLE teacher_profiles DROP COLUMN institution',
    'DO 0'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'teacher_profiles'
          AND column_name = 'department'
    ),
    'ALTER TABLE teacher_profiles DROP COLUMN department',
    'DO 0'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'teacher_profiles'
          AND column_name = 'title'
    ),
    'ALTER TABLE teacher_profiles DROP COLUMN title',
    'DO 0'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'teacher_profiles'
          AND column_name = 'employee_id'
    ),
    'ALTER TABLE teacher_profiles DROP COLUMN employee_id',
    'DO 0'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = @schema_name
          AND table_name = 'teacher_profiles'
          AND column_name = 'specialization'
    ),
    'ALTER TABLE teacher_profiles DROP COLUMN specialization',
    'DO 0'
);
PREPARE remove_teacher_module_stmt FROM @sql;
EXECUTE remove_teacher_module_stmt;
DEALLOCATE PREPARE remove_teacher_module_stmt;

-- Rollback:
-- 1. Restore the database backup taken before this migration.
-- 2. Revert the application commit.
-- Recreating the dropped schema alone cannot restore evidence or institution
-- data, so a backup is required for a data-preserving rollback.
