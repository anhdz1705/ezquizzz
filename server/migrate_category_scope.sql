-- ============================================================
-- Migration: add category scope support
-- Purpose:
--   - Keep existing categories as system categories.
--   - Allow teachers to create personal categories.
--   - Align an existing DB with database_schema.sql v2.1.
--
-- Safe to run more than once.
-- Recommended command:
--   mysql -u root -p ezquizz < server/migrate_category_scope.sql
-- ============================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS migrate_category_scope $$

CREATE PROCEDURE migrate_category_scope()
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'quiz_categories'
          AND COLUMN_NAME = 'scope'
    ) THEN
        ALTER TABLE quiz_categories
            ADD COLUMN scope ENUM('system','teacher') NOT NULL DEFAULT 'system' AFTER color;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'quiz_categories'
          AND COLUMN_NAME = 'created_by'
    ) THEN
        ALTER TABLE quiz_categories
            ADD COLUMN created_by INT DEFAULT NULL AFTER scope;
    END IF;

    UPDATE quiz_categories
    SET scope = 'system'
    WHERE scope IS NULL;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'quiz_categories'
          AND INDEX_NAME = 'idx_cat_scope'
    ) THEN
        ALTER TABLE quiz_categories
            ADD INDEX idx_cat_scope (scope, created_by);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'quiz_categories'
          AND COLUMN_NAME = 'created_by'
          AND REFERENCED_TABLE_NAME = 'users'
          AND REFERENCED_COLUMN_NAME = 'id'
    ) THEN
        ALTER TABLE quiz_categories
            ADD CONSTRAINT fk_quiz_categories_created_by
            FOREIGN KEY (created_by) REFERENCES users(id)
            ON DELETE SET NULL;
    END IF;
END $$

CALL migrate_category_scope() $$

DROP PROCEDURE IF EXISTS migrate_category_scope $$

DELIMITER ;
