-- EXAM-001: server-verifiable anti-cheat signals, append-only audit events,
-- scheduled quiz access, join-code usage limits, and refresh-rotation grace.
-- MySQL 8 + mysql2 compatible; safe to run more than once.

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'quiz_settings'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'quiz_settings'
              AND column_name = 'violation_action'
        ),
        'ALTER TABLE quiz_settings ADD COLUMN violation_action ENUM(''log'',''warn'',''auto_submit'',''lock'') NOT NULL DEFAULT ''warn'' AFTER fullscreen_mode',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'attempt_config_snapshots'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'attempt_config_snapshots'
              AND column_name = 'violation_action'
        ),
        'ALTER TABLE attempt_config_snapshots ADD COLUMN violation_action ENUM(''log'',''warn'',''auto_submit'',''lock'') NOT NULL DEFAULT ''warn'' AFTER fullscreen_mode',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'exam_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'exam_sessions'
              AND column_name = 'last_heartbeat_at'
        ),
        'ALTER TABLE exam_sessions ADD COLUMN last_heartbeat_at DATETIME(3) DEFAULT NULL AFTER student_id',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'exam_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'exam_sessions'
              AND column_name = 'presence_gap_seconds'
        ),
        'ALTER TABLE exam_sessions ADD COLUMN presence_gap_seconds INT UNSIGNED NOT NULL DEFAULT 0 AFTER last_heartbeat_at',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'exam_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'exam_sessions'
              AND column_name = 'concurrent_session_count'
        ),
        'ALTER TABLE exam_sessions ADD COLUMN concurrent_session_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER presence_gap_seconds',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'exam_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'exam_sessions'
              AND column_name = 'device_token'
        ),
        'ALTER TABLE exam_sessions ADD COLUMN device_token CHAR(36) DEFAULT NULL AFTER concurrent_session_count',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE exam_sessions
SET last_heartbeat_at = COALESCE(last_heartbeat_at, updated_at, created_at, NOW(3)),
    device_token = COALESCE(device_token, UUID())
WHERE last_heartbeat_at IS NULL OR device_token IS NULL;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'exam_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.statistics
            WHERE table_schema = @schema_name
              AND table_name = 'exam_sessions'
              AND index_name = 'uq_exam_sessions_device_token'
        ),
        'ALTER TABLE exam_sessions ADD UNIQUE KEY uq_exam_sessions_device_token (device_token)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS exam_session_events (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    attempt_id  INT NOT NULL,
    event_type  VARCHAR(40) NOT NULL,
    event_time  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    metadata    JSON DEFAULT NULL,
    counted     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX idx_exam_events_attempt_time (attempt_id, event_time, id),
    INDEX idx_exam_events_type (event_type, event_time),
    CONSTRAINT fk_exam_events_attempt
        FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'quizzes'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'quizzes'
              AND column_name = 'join_max_uses'
        ),
        'ALTER TABLE quizzes ADD COLUMN join_max_uses INT UNSIGNED NOT NULL DEFAULT 0 AFTER join_expires_at',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'auth_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'auth_sessions'
              AND column_name = 'previous_token_hash'
        ),
        'ALTER TABLE auth_sessions ADD COLUMN previous_token_hash CHAR(64) DEFAULT NULL AFTER refresh_token_hash',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = @schema_name AND table_name = 'auth_sessions'
        )
        AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'auth_sessions'
              AND column_name = 'previous_token_valid_until'
        ),
        'ALTER TABLE auth_sessions ADD COLUMN previous_token_valid_until DATETIME(3) DEFAULT NULL AFTER previous_token_hash',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
