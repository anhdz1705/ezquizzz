-- Community quiz contribution workflow.
-- Safe/idempotent for local XAMPP MariaDB: preserves existing quizzes and public practice content.

ALTER TABLE quizzes
    ADD COLUMN IF NOT EXISTS community_status ENUM('none','pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'none' AFTER quiz_type,
    ADD COLUMN IF NOT EXISTS community_submission_note TEXT NULL AFTER community_status,
    ADD COLUMN IF NOT EXISTS community_admin_note TEXT NULL AFTER community_submission_note,
    ADD COLUMN IF NOT EXISTS community_submitted_at DATETIME NULL AFTER community_admin_note,
    ADD COLUMN IF NOT EXISTS community_reviewed_at DATETIME NULL AFTER community_submitted_at,
    ADD COLUMN IF NOT EXISTS community_reviewed_by INT NULL AFTER community_reviewed_at;

ALTER TABLE quizzes
    MODIFY COLUMN community_status ENUM('none','pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'none';

ALTER TABLE quizzes
    ADD INDEX IF NOT EXISTS idx_quizzes_community_status (community_status, community_submitted_at);

SET @community_reviewer_fk_exists = (
    SELECT COUNT(*)
    FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'quizzes'
      AND CONSTRAINT_NAME = 'fk_quizzes_community_reviewer'
);
SET @community_reviewer_fk_sql = IF(
    @community_reviewer_fk_exists = 0,
    'ALTER TABLE quizzes ADD CONSTRAINT fk_quizzes_community_reviewer FOREIGN KEY (community_reviewed_by) REFERENCES users(id) ON DELETE SET NULL',
    'DO 0'
);
PREPARE community_reviewer_fk_stmt FROM @community_reviewer_fk_sql;
EXECUTE community_reviewer_fk_stmt;
DEALLOCATE PREPARE community_reviewer_fk_stmt;

UPDATE quizzes
SET community_status = 'approved',
    community_submitted_at = COALESCE(community_submitted_at, created_at),
    community_reviewed_at = COALESCE(community_reviewed_at, updated_at)
WHERE quiz_type = 'practice'
  AND access_type = 'public'
  AND status = 'published'
  AND community_status = 'none';
