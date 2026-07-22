-- Immutable quiz-attempt content and configuration snapshots (MySQL 8+).
--
-- Compatibility and historical-accuracy warning:
-- - Existing snapshot rows keep their stored is_correct value. This migration never
--   overwrites it from question_options.
-- - Attempts that have no option snapshot at all are backfilled from the current
--   question bank so they remain readable. Their config row is marked
--   legacy_current_backfill because historical text/correctness cannot be recovered
--   with certainty after the fact.
-- - Legacy trace columns are retained and their mutable foreign keys are removed.

SET @schema_name = DATABASE();

CREATE TABLE IF NOT EXISTS attempt_config_snapshots (
    attempt_id           INT PRIMARY KEY,
    quiz_title           VARCHAR(255) NOT NULL,
    quiz_type            VARCHAR(20) NOT NULL DEFAULT 'exam',
    access_type          VARCHAR(20) NOT NULL DEFAULT 'private',
    community_status     VARCHAR(20) NOT NULL DEFAULT 'none',
    duration_minutes     INT NOT NULL DEFAULT 0,
    passing_score        INT NOT NULL DEFAULT 60,
    show_result_after    ENUM('immediately','after_close','never') NOT NULL DEFAULT 'immediately',
    show_explanation     BOOLEAN NOT NULL DEFAULT TRUE,
    close_at             DATETIME DEFAULT NULL,
    shuffle_questions    BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_options      BOOLEAN NOT NULL DEFAULT FALSE,
    scoring_policy       VARCHAR(40) NOT NULL DEFAULT 'equal_weight_percent',
    anti_cheat_enabled   BOOLEAN NOT NULL DEFAULT FALSE,
    max_tab_switches     INT NOT NULL DEFAULT 5,
    fullscreen_mode      BOOLEAN NOT NULL DEFAULT FALSE,
    owner_user_id        INT DEFAULT NULL,
    snapshot_source      ENUM('captured_at_start','legacy_current_backfill') NOT NULL DEFAULT 'captured_at_start',
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_attempt_config_snapshot_attempt
        FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Add immutable question fields one at a time so a partially applied migration
-- can be resumed safely.
SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'original_question_id'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN original_question_id INT NULL AFTER question_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'question_text'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN question_text TEXT NULL AFTER original_question_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'question_type'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN question_type VARCHAR(30) NULL DEFAULT ''single_choice'' AFTER question_text'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'difficulty'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN difficulty ENUM(''easy'',''medium'',''hard'') NULL DEFAULT ''medium'' AFTER question_type'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'explanation'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN explanation TEXT NULL AFTER difficulty'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'points'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN points DECIMAL(8,2) NULL DEFAULT 1.00 AFTER explanation'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND column_name = 'display_order'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD COLUMN display_order INT NULL DEFAULT 0 AFTER question_order'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

-- Add immutable option fields and the canonical relation to its question snapshot.
SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND column_name = 'attempt_question_snapshot_id'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD COLUMN attempt_question_snapshot_id INT NULL AFTER option_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND column_name = 'original_question_id'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD COLUMN original_question_id INT NULL AFTER attempt_question_snapshot_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND column_name = 'original_option_id'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD COLUMN original_option_id INT NULL AFTER original_question_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND column_name = 'option_text'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD COLUMN option_text VARCHAR(1000) NULL AFTER original_option_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND column_name = 'display_order'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD COLUMN display_order TINYINT NULL DEFAULT 0 AFTER option_order'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

-- Keep legacy original IDs for trace, but add canonical snapshot IDs for runtime use.
SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_answers' AND column_name = 'attempt_question_snapshot_id'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD COLUMN attempt_question_snapshot_id INT NULL AFTER selected_option_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'attempt_answers' AND column_name = 'selected_option_snapshot_id'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD COLUMN selected_option_snapshot_id INT NULL AFTER attempt_question_snapshot_id'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

-- Snapshot current configuration for attempts created before this migration.
INSERT IGNORE INTO attempt_config_snapshots (
    attempt_id, quiz_title, quiz_type, access_type, community_status,
    duration_minutes, passing_score, show_result_after, show_explanation,
    close_at, shuffle_questions, shuffle_options, scoring_policy,
    anti_cheat_enabled, max_tab_switches, fullscreen_mode,
    owner_user_id, snapshot_source
)
SELECT qa.id,
       q.title,
       COALESCE(q.quiz_type, 'exam'),
       COALESCE(q.access_type, 'private'),
       COALESCE(q.community_status, 'none'),
       COALESCE(q.duration, 0),
       COALESCE(q.passing_score, 60),
       COALESCE(qs.show_result_after, 'immediately'),
       COALESCE(qs.show_explanation, TRUE),
       qs.close_at,
       COALESCE(qs.shuffle_questions, FALSE),
       COALESCE(qs.shuffle_options, FALSE),
       'equal_weight_percent',
       COALESCE(qs.anti_cheat_enabled, FALSE),
       COALESCE(qs.max_tab_switches, 5),
       COALESCE(qs.fullscreen_mode, FALSE),
       q.created_by,
       'legacy_current_backfill'
FROM quiz_attempts qa
JOIN quizzes q ON q.id = qa.quiz_id
LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id;

-- Backfill only attempts that have no question snapshot. Existing snapshots are
-- never expanded with newly added mutable questions.
DROP TEMPORARY TABLE IF EXISTS tmp_attempts_missing_question_snapshot;
CREATE TEMPORARY TABLE tmp_attempts_missing_question_snapshot (
    attempt_id INT PRIMARY KEY
) ENGINE=InnoDB;
INSERT INTO tmp_attempts_missing_question_snapshot (attempt_id)
SELECT qa.id
FROM quiz_attempts qa
LEFT JOIN attempt_question_snapshots aqs ON aqs.attempt_id = qa.id
GROUP BY qa.id
HAVING COUNT(aqs.id) = 0;

INSERT IGNORE INTO attempt_question_snapshots (
    attempt_id, question_id, original_question_id, question_text,
    question_type, difficulty, explanation, points,
    question_order, display_order
)
SELECT qa.id, q.id, q.id, q.content,
       'single_choice', q.difficulty, q.explanation, COALESCE(qq.score, 1.00),
       qq.order_number, qq.order_number
FROM quiz_attempts qa
JOIN tmp_attempts_missing_question_snapshot missing ON missing.attempt_id = qa.id
JOIN quiz_questions qq ON qq.quiz_id = qa.quiz_id
JOIN questions q ON q.id = qq.question_id
;
DROP TEMPORARY TABLE IF EXISTS tmp_attempts_missing_question_snapshot;

-- Repair legacy answer/option rows that reference a question but have no matching
-- question snapshot. This preserves traceability without consulting it at runtime.
INSERT IGNORE INTO attempt_question_snapshots (
    attempt_id, question_id, original_question_id, question_text,
    question_type, difficulty, explanation, points,
    question_order, display_order
)
SELECT legacy.attempt_id, q.id, q.id, q.content,
       'single_choice', q.difficulty, q.explanation, 1.00, 0, 0
FROM (
    SELECT attempt_id, question_id FROM attempt_option_snapshots
    UNION
    SELECT attempt_id, question_id FROM attempt_answers
) legacy
JOIN questions q ON q.id = legacy.question_id
LEFT JOIN attempt_question_snapshots aqs
  ON aqs.attempt_id = legacy.attempt_id
 AND aqs.question_id = legacy.question_id
WHERE aqs.id IS NULL;

UPDATE attempt_question_snapshots aqs
LEFT JOIN questions q ON q.id = aqs.question_id
LEFT JOIN quiz_attempts qa ON qa.id = aqs.attempt_id
LEFT JOIN quiz_questions qq
  ON qq.quiz_id = qa.quiz_id
 AND qq.question_id = aqs.question_id
SET aqs.original_question_id = COALESCE(NULLIF(aqs.original_question_id, 0), aqs.question_id),
    aqs.question_text = COALESCE(NULLIF(aqs.question_text, ''), q.content, CONCAT('[Legacy question #', aqs.question_id, ']')),
    aqs.question_type = COALESCE(NULLIF(aqs.question_type, ''), 'single_choice'),
    aqs.difficulty = COALESCE(aqs.difficulty, q.difficulty, 'medium'),
    aqs.explanation = COALESCE(aqs.explanation, q.explanation),
    aqs.points = COALESCE(NULLIF(aqs.points, 0), qq.score, 1.00),
    aqs.display_order = CASE
        WHEN aqs.display_order IS NULL OR aqs.display_order = 0 THEN aqs.question_order
        ELSE aqs.display_order
    END;

-- Only questions with no option snapshot are backfilled from current options.
-- is_correct is copied here solely for legacy compatibility and may not represent
-- the historical answer key; snapshot_source records that uncertainty.
UPDATE attempt_option_snapshots aos
JOIN attempt_question_snapshots aqs
  ON aqs.attempt_id = aos.attempt_id
 AND aqs.question_id = aos.question_id
SET aos.attempt_question_snapshot_id = COALESCE(NULLIF(aos.attempt_question_snapshot_id, 0), aqs.id);

DROP TEMPORARY TABLE IF EXISTS tmp_questions_missing_option_snapshot;
CREATE TEMPORARY TABLE tmp_questions_missing_option_snapshot (
    attempt_question_snapshot_id INT PRIMARY KEY
) ENGINE=InnoDB;
INSERT INTO tmp_questions_missing_option_snapshot (attempt_question_snapshot_id)
SELECT aqs.id
FROM attempt_question_snapshots aqs
LEFT JOIN attempt_option_snapshots aos
  ON aos.attempt_question_snapshot_id = aqs.id
GROUP BY aqs.id
HAVING COUNT(aos.id) = 0;

INSERT IGNORE INTO attempt_option_snapshots (
    attempt_id, question_id, option_id, attempt_question_snapshot_id,
    original_question_id, original_option_id, option_text,
    is_correct, option_order, display_order
)
SELECT aqs.attempt_id,
       aqs.question_id,
       qo.id,
       aqs.id,
       aqs.original_question_id,
       qo.id,
       qo.option_text,
       qo.is_correct,
       qo.sort_order,
       qo.sort_order
FROM attempt_question_snapshots aqs
JOIN tmp_questions_missing_option_snapshot missing
  ON missing.attempt_question_snapshot_id = aqs.id
JOIN question_options qo ON qo.question_id = aqs.question_id
;
DROP TEMPORARY TABLE IF EXISTS tmp_questions_missing_option_snapshot;

UPDATE attempt_option_snapshots aos
JOIN attempt_question_snapshots aqs
  ON aqs.attempt_id = aos.attempt_id
 AND aqs.question_id = aos.question_id
LEFT JOIN question_options qo ON qo.id = aos.option_id
SET aos.attempt_question_snapshot_id = COALESCE(NULLIF(aos.attempt_question_snapshot_id, 0), aqs.id),
    aos.original_question_id = COALESCE(NULLIF(aos.original_question_id, 0), aqs.original_question_id, aos.question_id),
    aos.original_option_id = COALESCE(NULLIF(aos.original_option_id, 0), aos.option_id),
    aos.option_text = COALESCE(NULLIF(aos.option_text, ''), qo.option_text, CONCAT('[Legacy option #', aos.option_id, ']')),
    aos.display_order = CASE
        WHEN aos.display_order IS NULL OR aos.display_order = 0 THEN aos.option_order
        ELSE aos.display_order
    END;

-- Canonicalize duplicate/default legacy display order while preserving existing
-- persisted shuffle order.
DROP TEMPORARY TABLE IF EXISTS tmp_immutable_question_order;
CREATE TEMPORARY TABLE tmp_immutable_question_order (
    id INT PRIMARY KEY,
    display_order INT NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_immutable_question_order (id, display_order)
SELECT id,
       ROW_NUMBER() OVER (
           PARTITION BY attempt_id
           ORDER BY display_order ASC, id ASC
       )
FROM attempt_question_snapshots;
UPDATE attempt_question_snapshots aqs
JOIN tmp_immutable_question_order normalized ON normalized.id = aqs.id
SET aqs.display_order = normalized.display_order;
DROP TEMPORARY TABLE IF EXISTS tmp_immutable_question_order;

DROP TEMPORARY TABLE IF EXISTS tmp_immutable_option_order;
CREATE TEMPORARY TABLE tmp_immutable_option_order (
    id INT PRIMARY KEY,
    display_order INT NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_immutable_option_order (id, display_order)
SELECT id,
       ROW_NUMBER() OVER (
           PARTITION BY attempt_question_snapshot_id
           ORDER BY display_order ASC, id ASC
       )
FROM attempt_option_snapshots;
UPDATE attempt_option_snapshots aos
JOIN tmp_immutable_option_order normalized ON normalized.id = aos.id
SET aos.display_order = normalized.display_order;
DROP TEMPORARY TABLE IF EXISTS tmp_immutable_option_order;

UPDATE attempt_answers aa
JOIN attempt_question_snapshots aqs
  ON aqs.attempt_id = aa.attempt_id
 AND aqs.question_id = aa.question_id
LEFT JOIN attempt_option_snapshots aos
  ON aos.attempt_question_snapshot_id = aqs.id
 AND aos.option_id = aa.selected_option_id
SET aa.attempt_question_snapshot_id = COALESCE(aa.attempt_question_snapshot_id, aqs.id),
    aa.selected_option_snapshot_id = CASE
        WHEN aa.selected_option_id IS NULL THEN NULL
        ELSE COALESCE(aa.selected_option_snapshot_id, aos.id)
    END;

-- Remove mutable foreign keys. The numeric legacy IDs remain for audit/trace only.
SET @fk_name = NULL;
SELECT constraint_name INTO @fk_name
FROM information_schema.key_column_usage
WHERE table_schema = @schema_name
  AND table_name = 'quiz_attempts'
  AND column_name = 'quiz_id'
  AND referenced_table_name = 'quizzes'
LIMIT 1;
SET @sql = IF(@fk_name IS NULL, 'DO 0', CONCAT('ALTER TABLE quiz_attempts DROP FOREIGN KEY `', @fk_name, '`'));
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @fk_name = NULL;
SELECT constraint_name INTO @fk_name
FROM information_schema.key_column_usage
WHERE table_schema = @schema_name
  AND table_name = 'attempt_question_snapshots'
  AND column_name = 'question_id'
  AND referenced_table_name = 'questions'
LIMIT 1;
SET @sql = IF(@fk_name IS NULL, 'DO 0', CONCAT('ALTER TABLE attempt_question_snapshots DROP FOREIGN KEY `', @fk_name, '`'));
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @fk_name = NULL;
SELECT constraint_name INTO @fk_name
FROM information_schema.key_column_usage
WHERE table_schema = @schema_name
  AND table_name = 'attempt_option_snapshots'
  AND column_name = 'question_id'
  AND referenced_table_name = 'questions'
LIMIT 1;
SET @sql = IF(@fk_name IS NULL, 'DO 0', CONCAT('ALTER TABLE attempt_option_snapshots DROP FOREIGN KEY `', @fk_name, '`'));
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @fk_name = NULL;
SELECT constraint_name INTO @fk_name
FROM information_schema.key_column_usage
WHERE table_schema = @schema_name
  AND table_name = 'attempt_answers'
  AND column_name = 'question_id'
  AND referenced_table_name = 'questions'
LIMIT 1;
SET @sql = IF(@fk_name IS NULL, 'DO 0', CONCAT('ALTER TABLE attempt_answers DROP FOREIGN KEY `', @fk_name, '`'));
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @fk_name = NULL;
SELECT constraint_name INTO @fk_name
FROM information_schema.key_column_usage
WHERE table_schema = @schema_name
  AND table_name = 'attempt_answers'
  AND column_name = 'selected_option_id'
  AND referenced_table_name = 'question_options'
LIMIT 1;
SET @sql = IF(@fk_name IS NULL, 'DO 0', CONCAT('ALTER TABLE attempt_answers DROP FOREIGN KEY `', @fk_name, '`'));
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

-- Enforce completeness for canonical snapshot rows after backfill.
ALTER TABLE attempt_question_snapshots
    MODIFY original_question_id INT NOT NULL,
    MODIFY question_text TEXT NOT NULL,
    MODIFY question_type VARCHAR(30) NOT NULL DEFAULT 'single_choice',
    MODIFY difficulty ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
    MODIFY points DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    MODIFY display_order INT NOT NULL DEFAULT 0;

ALTER TABLE attempt_option_snapshots
    MODIFY attempt_question_snapshot_id INT NOT NULL,
    MODIFY original_question_id INT NOT NULL,
    MODIFY original_option_id INT NOT NULL,
    MODIFY option_text VARCHAR(1000) NOT NULL,
    MODIFY display_order TINYINT NOT NULL DEFAULT 0;

ALTER TABLE attempt_answers
    MODIFY attempt_question_snapshot_id INT NOT NULL;

-- Canonical indexes and foreign keys are added idempotently.
SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND index_name = 'uq_attempt_snapshot_original_question'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD UNIQUE KEY uq_attempt_snapshot_original_question (attempt_id, original_question_id)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_question_snapshots' AND index_name = 'idx_attempt_snapshot_display_order'),
    'DO 0',
    'ALTER TABLE attempt_question_snapshots ADD INDEX idx_attempt_snapshot_display_order (attempt_id, display_order)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND index_name = 'uq_attempt_snapshot_original_option'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD UNIQUE KEY uq_attempt_snapshot_original_option (attempt_question_snapshot_id, original_option_id)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND index_name = 'idx_attempt_option_snapshot_display_order'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD INDEX idx_attempt_option_snapshot_display_order (attempt_question_snapshot_id, display_order)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_answers' AND index_name = 'uq_attempt_snapshot_answer'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD UNIQUE KEY uq_attempt_snapshot_answer (attempt_id, attempt_question_snapshot_id)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_answers' AND index_name = 'idx_aa_snapshot_question'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD INDEX idx_aa_snapshot_question (attempt_question_snapshot_id)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'attempt_answers' AND index_name = 'idx_aa_snapshot_option'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD INDEX idx_aa_snapshot_option (selected_option_snapshot_id)'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = @schema_name AND table_name = 'attempt_option_snapshots' AND constraint_name = 'fk_attempt_option_snapshot_question_snapshot'),
    'DO 0',
    'ALTER TABLE attempt_option_snapshots ADD CONSTRAINT fk_attempt_option_snapshot_question_snapshot FOREIGN KEY (attempt_question_snapshot_id) REFERENCES attempt_question_snapshots(id) ON DELETE CASCADE'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = @schema_name AND table_name = 'attempt_answers' AND constraint_name = 'fk_attempt_answer_question_snapshot'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD CONSTRAINT fk_attempt_answer_question_snapshot FOREIGN KEY (attempt_question_snapshot_id) REFERENCES attempt_question_snapshots(id) ON DELETE CASCADE'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = @schema_name AND table_name = 'attempt_answers' AND constraint_name = 'fk_attempt_answer_option_snapshot'),
    'DO 0',
    'ALTER TABLE attempt_answers ADD CONSTRAINT fk_attempt_answer_option_snapshot FOREIGN KEY (selected_option_snapshot_id) REFERENCES attempt_option_snapshots(id) ON DELETE SET NULL'
);
PREPARE immutable_stmt FROM @sql; EXECUTE immutable_stmt; DEALLOCATE PREPARE immutable_stmt;

-- Rollback guidance:
-- 1. Drop the three canonical foreign keys and canonical indexes added above.
-- 2. Re-add mutable foreign keys only after verifying every legacy ID still exists.
-- 3. Drop attempt_config_snapshots and new columns only if their data is no longer needed.
-- Restoring mutable cascade foreign keys is intentionally not automated because it
-- can delete immutable attempt history when source quiz content is removed.
