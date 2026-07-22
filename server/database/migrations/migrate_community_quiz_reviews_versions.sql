-- Verified community reviews, per-version attempts, and popularity-gated snapshots.

ALTER TABLE quizzes
    ADD COLUMN IF NOT EXISTS community_version INT NOT NULL DEFAULT 1 AFTER community_reward_granted_at;

ALTER TABLE quiz_attempts
    ADD COLUMN IF NOT EXISTS quiz_version INT NOT NULL DEFAULT 1 AFTER quiz_id;

CREATE INDEX IF NOT EXISTS idx_qa_quiz_version_status
    ON quiz_attempts (quiz_id, quiz_version, status);

CREATE INDEX IF NOT EXISTS idx_qa_quiz_user_version
    ON quiz_attempts (quiz_id, user_id, quiz_version);

CREATE TABLE IF NOT EXISTS community_quiz_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    student_id INT NOT NULL,
    quiz_version INT NOT NULL,
    verified_attempt_id INT DEFAULT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    comment VARCHAR(1000) DEFAULT NULL,
    status ENUM('visible', 'hidden') NOT NULL DEFAULT 'visible',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_community_review_student_version (quiz_id, student_id, quiz_version),
    INDEX idx_community_reviews_quiz_version (quiz_id, quiz_version, status, updated_at),
    INDEX idx_community_reviews_student (student_id, updated_at),
    CONSTRAINT chk_community_review_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_community_reviews_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    CONSTRAINT fk_community_reviews_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_community_reviews_attempt FOREIGN KEY (verified_attempt_id) REFERENCES quiz_attempts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quiz_versions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    version_number INT NOT NULL,
    snapshot JSON NOT NULL,
    review_count_at_snapshot INT NOT NULL DEFAULT 0,
    created_by INT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_quiz_version (quiz_id, version_number),
    INDEX idx_quiz_versions_created (quiz_id, created_at),
    CONSTRAINT fk_quiz_versions_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    CONSTRAINT fk_quiz_versions_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE quizzes
SET community_version = 1
WHERE community_version IS NULL OR community_version < 1;

UPDATE quiz_attempts
SET quiz_version = 1
WHERE quiz_version IS NULL OR quiz_version < 1;
