-- Normalize persisted display order for legacy attempt snapshots.
-- Safe to run multiple times on MySQL 8. Existing unique order is preserved;
-- duplicate/default order values are made deterministic by snapshot id.

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS tmp_attempt_question_display_order;
CREATE TEMPORARY TABLE tmp_attempt_question_display_order (
    id            INT PRIMARY KEY,
    display_order INT NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_attempt_question_display_order (id, display_order)
SELECT id,
       ROW_NUMBER() OVER (
           PARTITION BY attempt_id
           ORDER BY question_order ASC, id ASC
       ) AS display_order
FROM attempt_question_snapshots;

UPDATE attempt_question_snapshots snapshot
JOIN tmp_attempt_question_display_order normalized ON normalized.id = snapshot.id
SET snapshot.question_order = normalized.display_order;

DROP TEMPORARY TABLE IF EXISTS tmp_attempt_option_display_order;
CREATE TEMPORARY TABLE tmp_attempt_option_display_order (
    id            INT PRIMARY KEY,
    display_order INT NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_attempt_option_display_order (id, display_order)
SELECT id,
       ROW_NUMBER() OVER (
           PARTITION BY attempt_id, question_id
           ORDER BY option_order ASC, id ASC
       ) AS display_order
FROM attempt_option_snapshots;

UPDATE attempt_option_snapshots snapshot
JOIN tmp_attempt_option_display_order normalized ON normalized.id = snapshot.id
SET snapshot.option_order = normalized.display_order;

DROP TEMPORARY TABLE IF EXISTS tmp_attempt_question_display_order;
DROP TEMPORARY TABLE IF EXISTS tmp_attempt_option_display_order;

COMMIT;

SET @option_order_index_exists = (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'attempt_option_snapshots'
      AND index_name = 'idx_attempt_option_snapshot_order'
);
SET @add_option_order_index_sql = IF(
    @option_order_index_exists = 0,
    'ALTER TABLE attempt_option_snapshots ADD INDEX idx_attempt_option_snapshot_order (attempt_id, question_id, option_order)',
    'SELECT 1'
);
PREPARE add_option_order_index_statement FROM @add_option_order_index_sql;
EXECUTE add_option_order_index_statement;
DEALLOCATE PREPARE add_option_order_index_statement;

-- Rollback: DROP INDEX idx_attempt_option_snapshot_order ON attempt_option_snapshots;
-- The normalized legacy order cannot be reconstructed without a pre-migration backup.
