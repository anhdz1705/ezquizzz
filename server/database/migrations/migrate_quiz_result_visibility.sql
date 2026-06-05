-- Add result visibility settings for existing local databases.
-- Safe to run more than once on MySQL/MariaDB.

SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN open_at DATETIME DEFAULT NULL AFTER quiz_id',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'open_at'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN close_at DATETIME DEFAULT NULL AFTER open_at',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'close_at'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN show_result_after ENUM(''immediately'',''after_close'',''never'') NOT NULL DEFAULT ''immediately'' AFTER shuffle_options',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'show_result_after'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE quiz_settings ADD COLUMN show_explanation BOOLEAN NOT NULL DEFAULT TRUE AFTER show_result_after',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @schema_name
      AND TABLE_NAME = 'quiz_settings'
      AND COLUMN_NAME = 'show_explanation'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE quiz_settings
SET show_result_after = 'never'
WHERE show_explanation = FALSE;
