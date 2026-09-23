-- FEAT-001: platform capabilities for blueprint exams, weighted scoring,
-- question types, admin 2FA, and smart review.
-- MySQL 8 + mysql2 compatible; safe to run more than once.

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'questions'
              AND column_name = 'question_type'
        ),
        'ALTER TABLE questions ADD COLUMN question_type ENUM(''single_choice'',''multiple_choice'',''true_false'',''fill_blank'') NOT NULL DEFAULT ''single_choice'' AFTER difficulty',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'quiz_settings'
              AND column_name = 'scoring_policy'
        ),
        'ALTER TABLE quiz_settings ADD COLUMN scoring_policy ENUM(''equal_weight_percent'',''weighted_percent'') NOT NULL DEFAULT ''equal_weight_percent'' AFTER shuffle_options',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'quiz_settings'
              AND column_name = 'negative_marking_rate'
        ),
        'ALTER TABLE quiz_settings ADD COLUMN negative_marking_rate DECIMAL(5,4) NOT NULL DEFAULT 0 AFTER scoring_policy',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'attempt_config_snapshots'
              AND column_name = 'negative_marking_rate'
        ),
        'ALTER TABLE attempt_config_snapshots ADD COLUMN negative_marking_rate DECIMAL(5,4) NOT NULL DEFAULT 0 AFTER scoring_policy',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'attempt_answers'
              AND column_name = 'selected_option_snapshot_ids'
        ),
        'ALTER TABLE attempt_answers ADD COLUMN selected_option_snapshot_ids JSON DEFAULT NULL AFTER selected_option_snapshot_id',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
    SELECT IF(
        NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = @schema_name
              AND table_name = 'attempt_answers'
              AND column_name = 'text_answer'
        ),
        'ALTER TABLE attempt_answers ADD COLUMN text_answer VARCHAR(1000) DEFAULT NULL AFTER selected_option_snapshot_ids',
        'SELECT 1'
    )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS quiz_blueprint_rules (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id        INT NOT NULL,
    topic          VARCHAR(255) DEFAULT NULL,
    difficulty     ENUM('easy','medium','hard') NOT NULL,
    question_count SMALLINT UNSIGNED NOT NULL,
    points         DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    sort_order     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_blueprint_quiz (quiz_id, sort_order),
    CONSTRAINT chk_blueprint_question_count CHECK (question_count BETWEEN 1 AND 500),
    CONSTRAINT chk_blueprint_points CHECK (points > 0),
    CONSTRAINT fk_blueprint_quiz
        FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_two_factor (
    user_id           INT PRIMARY KEY,
    secret_ciphertext TEXT NOT NULL,
    enabled_at        DATETIME DEFAULT NULL,
    last_used_counter BIGINT DEFAULT NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_admin_two_factor_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS smart_review_cards (
    id                   INT AUTO_INCREMENT PRIMARY KEY,
    user_id              INT NOT NULL,
    original_question_id INT NOT NULL,
    repetitions          SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    interval_days        SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    ease_factor          DECIMAL(4,2) NOT NULL DEFAULT 2.50,
    due_at               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_answer_correct  BOOLEAN DEFAULT NULL,
    last_reviewed_at     DATETIME DEFAULT NULL,
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_smart_review_user_question (user_id, original_question_id),
    INDEX idx_smart_review_due (user_id, due_at),
    CONSTRAINT fk_smart_review_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_smart_review_question
        FOREIGN KEY (original_question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;
