-- Google-only accounts must not have a local password.
-- Safe to run more than once on an existing MySQL/MariaDB database.

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1
            FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'users'
        )
        AND NOT EXISTS (
            SELECT 1
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = @schema_name
              AND TABLE_NAME = 'users'
              AND COLUMN_NAME = 'provider'
        ),
        'ALTER TABLE users ADD COLUMN provider ENUM(''local'',''google'') NOT NULL DEFAULT ''local'' AFTER avatar',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        EXISTS (
            SELECT 1
            FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'users'
        )
        AND NOT EXISTS (
            SELECT 1
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = @schema_name
              AND TABLE_NAME = 'users'
              AND COLUMN_NAME = 'google_id'
        ),
        'ALTER TABLE users ADD COLUMN google_id VARCHAR(100) DEFAULT NULL AFTER provider',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE users MODIFY COLUMN password VARCHAR(255) DEFAULT NULL;

UPDATE users
SET password = NULL
WHERE provider = 'google';

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1
            FROM INFORMATION_SCHEMA.STATISTICS
            WHERE TABLE_SCHEMA = @schema_name
              AND TABLE_NAME = 'users'
              AND INDEX_NAME = 'uq_users_google_id'
        ),
        'ALTER TABLE users ADD UNIQUE KEY uq_users_google_id (google_id)',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
