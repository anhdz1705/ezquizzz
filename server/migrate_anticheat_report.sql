-- Safe migration for Basic Anti-cheat Monitoring / Teacher Anti-cheat Report.
-- This keeps existing exam_sessions data and can be run multiple times.

SET @schema_name = DATABASE();

CREATE TABLE IF NOT EXISTS exam_sessions (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id        INT NOT NULL UNIQUE,
    quiz_id           INT NULL,
    student_id        INT NULL,
    tab_switch_count  INT NOT NULL DEFAULT 0,
    copy_count        INT NOT NULL DEFAULT 0,
    right_click_count INT NOT NULL DEFAULT 0,
    fullscreen_exits  INT NOT NULL DEFAULT 0,
    violation_level   ENUM('none','low','medium','high') NOT NULL DEFAULT 'none',
    is_auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
    log_data          JSON DEFAULT NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN quiz_id INT NULL AFTER attempt_id',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'quiz_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN student_id INT NULL AFTER quiz_id',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'student_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN tab_switch_count INT NOT NULL DEFAULT 0',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'tab_switch_count'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN copy_count INT NOT NULL DEFAULT 0',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'copy_count'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN right_click_count INT NOT NULL DEFAULT 0',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'right_click_count'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN fullscreen_exits INT NOT NULL DEFAULT 0',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'fullscreen_exits'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN violation_level ENUM(''none'',''low'',''medium'',''high'') NOT NULL DEFAULT ''none''',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'violation_level'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN is_auto_submitted BOOLEAN NOT NULL DEFAULT FALSE',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'is_auto_submitted'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN log_data JSON DEFAULT NULL',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'log_data'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'created_at'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE exam_sessions ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND COLUMN_NAME = 'updated_at'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE exam_sessions es
JOIN quiz_attempts qa ON qa.id = es.attempt_id
SET es.quiz_id = COALESCE(es.quiz_id, qa.quiz_id),
    es.student_id = COALESCE(es.student_id, qa.user_id);

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'CREATE INDEX idx_exam_sessions_quiz ON exam_sessions (quiz_id)',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND INDEX_NAME = 'idx_exam_sessions_quiz'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'CREATE INDEX idx_exam_sessions_student ON exam_sessions (student_id)',
        'DO 0'
    )
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'exam_sessions'
      AND INDEX_NAME = 'idx_exam_sessions_student'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
