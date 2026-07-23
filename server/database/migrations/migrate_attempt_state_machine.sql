-- Standardize quiz-attempt lifecycle metadata without renaming legacy states.
-- Allowed application transitions are enforced by attemptStateService; this
-- migration adds the invalidated terminal state and auditable transition data.

SET @schema_name = DATABASE();

ALTER TABLE quiz_attempts
    MODIFY status ENUM('in_progress','submitted','expired','invalidated')
        NOT NULL DEFAULT 'in_progress';

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND column_name = 'submission_reason'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD COLUMN submission_reason VARCHAR(40) NULL AFTER result'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND column_name = 'expired_at'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD COLUMN expired_at DATETIME NULL AFTER submission_reason'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND column_name = 'expiration_reason'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD COLUMN expiration_reason VARCHAR(255) NULL AFTER expired_at'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND column_name = 'invalidated_at'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD COLUMN invalidated_at DATETIME NULL AFTER expiration_reason'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND column_name = 'invalidated_by'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD COLUMN invalidated_by INT NULL AFTER invalidated_at'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND column_name = 'invalidation_reason'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD COLUMN invalidation_reason VARCHAR(500) NULL AFTER invalidated_by'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

UPDATE quiz_attempts
SET submitted_at = COALESCE(submitted_at, started_at),
    submission_reason = COALESCE(submission_reason, 'legacy_submit')
WHERE status = 'submitted';

UPDATE quiz_attempts
SET expired_at = COALESCE(expired_at, submitted_at, started_at),
    expiration_reason = COALESCE(expiration_reason, 'legacy_expired')
WHERE status = 'expired';

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'quiz_attempts' AND index_name = 'idx_qa_invalidated_by'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD INDEX idx_qa_invalidated_by (invalidated_by)'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.key_column_usage
        WHERE table_schema = @schema_name
          AND table_name = 'quiz_attempts'
          AND column_name = 'invalidated_by'
          AND referenced_table_name = 'users'
    ),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD CONSTRAINT fk_qa_invalidated_by FOREIGN KEY (invalidated_by) REFERENCES users(id) ON DELETE SET NULL'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = @schema_name AND table_name = 'quiz_attempts' AND constraint_name = 'chk_qa_submitted_at'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD CONSTRAINT chk_qa_submitted_at CHECK (status <> ''submitted'' OR submitted_at IS NOT NULL)'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = @schema_name AND table_name = 'quiz_attempts' AND constraint_name = 'chk_qa_invalidation_metadata'),
    'DO 0',
    'ALTER TABLE quiz_attempts ADD CONSTRAINT chk_qa_invalidation_metadata CHECK (status <> ''invalidated'' OR (invalidated_at IS NOT NULL AND CHAR_LENGTH(TRIM(COALESCE(invalidation_reason, ''''))) > 0))'
);
PREPARE attempt_state_stmt FROM @sql; EXECUTE attempt_state_stmt; DEALLOCATE PREPARE attempt_state_stmt;

-- Rollback guidance:
-- 1. Resolve or archive invalidated rows before removing the invalidated enum value.
-- 2. Drop chk_qa_invalidation_metadata, chk_qa_submitted_at, fk_qa_invalidated_by,
--    and idx_qa_invalidated_by.
-- 3. Drop the six metadata columns only after exporting their audit values.
-- 4. Modify status back to ENUM('in_progress','submitted','expired').
