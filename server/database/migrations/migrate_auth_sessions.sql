-- Short-lived access tokens + rotating refresh sessions.
-- Safe to run multiple times.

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
              AND COLUMN_NAME = 'token_version'
        ),
        'ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0 AFTER google_id',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS auth_sessions (
    id                 CHAR(36) PRIMARY KEY,
    user_id            INT NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL,
    token_version      INT NOT NULL DEFAULT 0,
    user_agent         VARCHAR(255) DEFAULT NULL,
    ip_address         VARCHAR(64) DEFAULT NULL,
    expires_at         DATETIME NOT NULL,
    revoked_at         DATETIME DEFAULT NULL,
    last_used_at       DATETIME DEFAULT NULL,
    created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_auth_sessions_refresh_hash (refresh_token_hash),
    INDEX idx_auth_sessions_user (user_id),
    INDEX idx_auth_sessions_expires (expires_at),
    INDEX idx_auth_sessions_revoked (revoked_at),
    CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
