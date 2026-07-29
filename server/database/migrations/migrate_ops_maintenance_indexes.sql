-- OPS-001: indexes used by bounded operational-maintenance jobs.
-- MySQL 8 + mysql2 compatible; safe to run more than once.

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.statistics
            WHERE table_schema = @schema_name
              AND table_name = 'quiz_attempts'
              AND index_name = 'idx_qa_status_started'
        ),
        'ALTER TABLE quiz_attempts ADD INDEX idx_qa_status_started (status, started_at)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.statistics
            WHERE table_schema = @schema_name
              AND table_name = 'notifications'
              AND index_name = 'idx_notif_read_created'
        ),
        'ALTER TABLE notifications ADD INDEX idx_notif_read_created (is_read, created_at)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.statistics
            WHERE table_schema = @schema_name
              AND table_name = 'payment_transactions'
              AND index_name = 'idx_payment_status_created'
        ),
        'ALTER TABLE payment_transactions ADD INDEX idx_payment_status_created (status, created_at)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
