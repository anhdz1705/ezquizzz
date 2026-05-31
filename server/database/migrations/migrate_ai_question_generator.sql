-- Safe migration for AI Question Generator request logging.
-- Can be run multiple times. It does not modify existing question data.

CREATE TABLE IF NOT EXISTS ai_question_generations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL,
    category_id INT NULL,
    topic VARCHAR(255),
    difficulty VARCHAR(20),
    question_count INT,
    provider VARCHAR(50),
    model VARCHAR(100),
    input_length INT,
    generated_count INT,
    status ENUM('success', 'fallback', 'failed') DEFAULT 'success',
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_aiq_teacher (teacher_id),
    INDEX idx_aiq_category (category_id),
    INDEX idx_aiq_created (created_at)
) ENGINE=InnoDB;
