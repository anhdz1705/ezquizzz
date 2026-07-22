-- Server-owned quiz attempt snapshots for secure grading.
-- Safe to run multiple times. Existing in-progress attempts are backfilled
-- from their current quiz definition; new attempts are snapshotted at start.

CREATE TABLE IF NOT EXISTS attempt_question_snapshots (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id     INT NOT NULL,
    question_id    INT NOT NULL,
    question_order INT NOT NULL DEFAULT 0,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_attempt_snapshot_question (attempt_id, question_id),
    INDEX idx_attempt_snapshot_order (attempt_id, question_order),
    INDEX idx_attempt_snapshot_question (question_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attempt_option_snapshots (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id   INT NOT NULL,
    question_id  INT NOT NULL,
    option_id    INT NOT NULL,
    is_correct   BOOLEAN NOT NULL DEFAULT FALSE,
    option_order TINYINT NOT NULL DEFAULT 0,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_attempt_option_snapshot (attempt_id, option_id),
    INDEX idx_attempt_option_snapshot_question (attempt_id, question_id),
    INDEX idx_attempt_option_snapshot_option (option_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO attempt_question_snapshots (attempt_id, question_id, question_order)
SELECT qa.id, qq.question_id, qq.order_number
FROM quiz_attempts qa
JOIN quiz_questions qq ON qq.quiz_id = qa.quiz_id
WHERE qa.status = 'in_progress';

INSERT IGNORE INTO attempt_option_snapshots
    (attempt_id, question_id, option_id, is_correct, option_order)
SELECT qa.id, qq.question_id, qo.id, qo.is_correct, qo.sort_order
FROM quiz_attempts qa
JOIN quiz_questions qq ON qq.quiz_id = qa.quiz_id
JOIN question_options qo ON qo.question_id = qq.question_id
WHERE qa.status = 'in_progress';
