-- Add quiz anti-cheat settings and exam session logs for existing local databases.
-- Safe to run more than once on MySQL/MariaDB.

SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN anti_cheat_enabled BOOLEAN NOT NULL DEFAULT FALSE',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'anti_cheat_enabled'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN max_tab_switches INT NOT NULL DEFAULT 5',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'max_tab_switches'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN fullscreen_mode BOOLEAN NOT NULL DEFAULT FALSE',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'fullscreen_mode'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS exam_sessions (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id        INT NOT NULL UNIQUE,
    quiz_id           INT DEFAULT NULL,
    student_id        INT DEFAULT NULL,
    tab_switch_count  INT NOT NULL DEFAULT 0,
    copy_count        INT NOT NULL DEFAULT 0,
    right_click_count INT NOT NULL DEFAULT 0,
    fullscreen_exits  INT NOT NULL DEFAULT 0,
    violation_level   ENUM('none','low','medium','high') NOT NULL DEFAULT 'none',
    is_auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
    log_data          JSON DEFAULT NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_exam_sessions_quiz (quiz_id),
    INDEX idx_exam_sessions_student (student_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;
