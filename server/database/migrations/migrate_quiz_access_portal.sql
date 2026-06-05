-- Quiz Access Portal migration
-- Safe/idempotent for local XAMPP MariaDB: no DROP data, no stored procedures.

ALTER TABLE quizzes
    ADD COLUMN IF NOT EXISTS join_code VARCHAR(20) NULL AFTER accent,
    ADD COLUMN IF NOT EXISTS join_enabled BOOLEAN NOT NULL DEFAULT FALSE AFTER join_code,
    ADD COLUMN IF NOT EXISTS join_expires_at DATETIME NULL AFTER join_enabled,
    ADD COLUMN IF NOT EXISTS access_type VARCHAR(20) NOT NULL DEFAULT 'private' AFTER join_expires_at,
    ADD COLUMN IF NOT EXISTS quiz_type VARCHAR(20) NOT NULL DEFAULT 'exam' AFTER access_type;

ALTER TABLE quizzes
    ADD UNIQUE INDEX IF NOT EXISTS uq_quizzes_join_code (join_code),
    ADD INDEX IF NOT EXISTS idx_quizzes_access_portal (quiz_type, access_type, status);

CREATE TABLE IF NOT EXISTS quiz_participants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    student_id INT NOT NULL,
    joined_by ENUM('code', 'link', 'qr', 'assigned') DEFAULT 'code',
    status ENUM('joined', 'in_progress', 'submitted') DEFAULT 'joined',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_student_quiz (quiz_id, student_id),
    INDEX idx_qp_student (student_id),
    INDEX idx_qp_quiz (quiz_id),
    INDEX idx_qp_status (status),
    CONSTRAINT fk_qp_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    CONSTRAINT fk_qp_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
