-- DATA-001: lifecycle integrity, immutable content versions, and safe AI-credit reservations.
-- MySQL 8 + mysql2 compatible; safe to run more than once.

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'quizzes'
              AND column_name = 'content_version'
        ),
        'ALTER TABLE quizzes ADD COLUMN content_version INT NOT NULL DEFAULT 1 AFTER community_version',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'quizzes'
              AND column_name = 'community_submission_version'
        ),
        'ALTER TABLE quizzes ADD COLUMN community_submission_version INT DEFAULT NULL AFTER content_version',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE quizzes
SET content_version = GREATEST(COALESCE(content_version, community_version, 1), 1)
WHERE content_version IS NULL
   OR content_version < 1
   OR content_version < COALESCE(community_version, 1);

UPDATE quizzes
SET community_submission_version = community_version
WHERE community_status = 'pending'
  AND community_submission_version IS NULL
  AND EXISTS (
      SELECT 1
      FROM quiz_versions qv
      WHERE qv.quiz_id = quizzes.id
        AND qv.version_number = quizzes.community_version
  );

-- Legacy pending rows without a snapshot cannot be reviewed safely. Return them
-- to the teacher instead of leaving an unapprovable contribution stuck pending.
UPDATE quizzes
SET community_status = 'rejected',
    access_type = 'private',
    join_enabled = FALSE,
    community_admin_note = 'Bản gửi duyệt cũ chưa có snapshot. Vui lòng gửi lại quiz.',
    community_reviewed_at = NULL,
    community_reviewed_by = NULL
WHERE community_status = 'pending'
  AND community_submission_version IS NULL;

-- Existing orphan attempts predate the missing FK. Remove them before enforcing RESTRICT.
DELETE qa
FROM quiz_attempts qa
LEFT JOIN quizzes q ON q.id = qa.quiz_id
WHERE q.id IS NULL;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.referential_constraints
            WHERE constraint_schema = @schema_name
              AND table_name = 'quiz_attempts'
              AND referenced_table_name = 'quizzes'
        ),
        'ALTER TABLE quiz_attempts ADD CONSTRAINT fk_quiz_attempts_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE RESTRICT',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'ai_credit_balances'
              AND column_name = 'monthly_remaining_credits'
        ),
        'ALTER TABLE ai_credit_balances ADD COLUMN monthly_remaining_credits INT NOT NULL DEFAULT 0 AFTER monthly_quota',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE ai_credit_balances
SET remaining_credits = GREATEST(COALESCE(remaining_credits, 0), 0),
    bonus_credits = LEAST(
        GREATEST(COALESCE(bonus_credits, 0), 0),
        GREATEST(COALESCE(remaining_credits, 0), 0)
    );

UPDATE ai_credit_balances
SET monthly_remaining_credits = GREATEST(remaining_credits - bonus_credits, 0),
    remaining_credits = GREATEST(remaining_credits - bonus_credits, 0) + bonus_credits;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_schema = @schema_name
              AND table_name = 'ai_credit_balances'
              AND constraint_name = 'chk_ai_credit_remaining_nonnegative'
        ),
        'ALTER TABLE ai_credit_balances ADD CONSTRAINT chk_ai_credit_remaining_nonnegative CHECK (remaining_credits >= 0)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_schema = @schema_name
              AND table_name = 'ai_credit_balances'
              AND constraint_name = 'chk_ai_credit_bonus_nonnegative'
        ),
        'ALTER TABLE ai_credit_balances ADD CONSTRAINT chk_ai_credit_bonus_nonnegative CHECK (bonus_credits >= 0)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_schema = @schema_name
              AND table_name = 'ai_credit_balances'
              AND constraint_name = 'chk_ai_credit_monthly_remaining_nonnegative'
        ),
        'ALTER TABLE ai_credit_balances ADD CONSTRAINT chk_ai_credit_monthly_remaining_nonnegative CHECK (monthly_remaining_credits >= 0)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS ai_credit_reservations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reservation_token CHAR(36) NOT NULL,
    user_id INT NOT NULL,
    amount INT NOT NULL,
    monthly_reserved INT NOT NULL DEFAULT 0,
    bonus_reserved INT NOT NULL DEFAULT 0,
    status ENUM('reserved','settled','refunded') NOT NULL DEFAULT 'reserved',
    reference_type VARCHAR(100) DEFAULT NULL,
    reference_id INT DEFAULT NULL,
    metadata JSON DEFAULT NULL,
    expires_at DATETIME NOT NULL,
    settled_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ai_credit_reservation_token (reservation_token),
    INDEX idx_ai_credit_reservation_user_status (user_id, status, expires_at),
    CONSTRAINT chk_ai_credit_reservation_amount CHECK (
        amount > 0
        AND monthly_reserved >= 0
        AND bonus_reserved >= 0
        AND monthly_reserved + bonus_reserved = amount
    ),
    CONSTRAINT fk_ai_credit_reservation_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
