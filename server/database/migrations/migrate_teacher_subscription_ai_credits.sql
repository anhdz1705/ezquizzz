-- Teacher-only subscription + AI credits foundation.
-- Safe to run multiple times. Does not drop tables, reset data, or modify student access.

CREATE TABLE IF NOT EXISTS subscription_plans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT NULL,
    price_monthly DECIMAL(12,2) NOT NULL DEFAULT 0,
    ai_credits_per_month INT NOT NULL,
    max_ai_questions_per_request INT NOT NULL,
    max_quizzes INT NULL,
    max_questions INT NULL,
    max_public_practice_quizzes INT NULL,
    can_export_reports BOOLEAN NOT NULL DEFAULT FALSE,
    can_use_advanced_anticheat BOOLEAN NOT NULL DEFAULT FALSE,
    can_manage_organization BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_subscription_plans_active (is_active),
    INDEX idx_subscription_plans_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO subscription_plans
    (code, name, description, price_monthly, ai_credits_per_month, max_ai_questions_per_request,
     max_quizzes, max_questions, max_public_practice_quizzes,
     can_export_reports, can_use_advanced_anticheat, can_manage_organization, is_active)
VALUES
    ('free', 'Free', 'Gói mặc định miễn phí cho giảng viên mới bắt đầu với AI credits cơ bản.', 0, 10, 5, 10, 100, 3, FALSE, FALSE, FALSE, TRUE),
    ('teacher_pro', 'Teacher Pro', 'Gói nâng cao cho giảng viên cần sinh nhiều câu hỏi AI hơn mỗi tháng.', 120000, 300, 20, 100, 1000, 20, TRUE, FALSE, FALSE, TRUE),
    ('organization', 'Organization', 'Gói dành cho tổ chức, trung tâm và nhóm giảng viên quy mô lớn.', 400000, 2000, 50, NULL, NULL, NULL, TRUE, TRUE, TRUE, TRUE)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    description = VALUES(description),
    price_monthly = VALUES(price_monthly),
    ai_credits_per_month = VALUES(ai_credits_per_month),
    max_ai_questions_per_request = VALUES(max_ai_questions_per_request),
    max_quizzes = VALUES(max_quizzes),
    max_questions = VALUES(max_questions),
    max_public_practice_quizzes = VALUES(max_public_practice_quizzes),
    can_export_reports = VALUES(can_export_reports),
    can_use_advanced_anticheat = VALUES(can_use_advanced_anticheat),
    can_manage_organization = VALUES(can_manage_organization),
    is_active = VALUES(is_active),
    updated_at = CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS user_subscriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    plan_id INT NOT NULL,
    status ENUM('active', 'expired', 'cancelled') NOT NULL DEFAULT 'active',
    started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_subscriptions_user (user_id),
    INDEX idx_user_subscriptions_plan (plan_id),
    INDEX idx_user_subscriptions_status (status),
    CONSTRAINT fk_user_subscriptions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_credit_balances (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    monthly_quota INT NOT NULL,
    bonus_credits INT NOT NULL DEFAULT 0,
    remaining_credits INT NOT NULL,
    used_credits INT NOT NULL DEFAULT 0,
    period_start DATETIME NOT NULL,
    period_end DATETIME NOT NULL,
    last_reset_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ai_credit_period (period_start, period_end),
    CONSTRAINT fk_ai_credit_balances_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE ai_credit_balances
    ADD COLUMN IF NOT EXISTS bonus_credits INT NOT NULL DEFAULT 0 AFTER monthly_quota;

CREATE TABLE IF NOT EXISTS ai_credit_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type ENUM('grant', 'consume', 'refund', 'adjustment') NOT NULL,
    amount INT NOT NULL,
    balance_after INT NOT NULL,
    reason VARCHAR(255) NULL,
    reference_type VARCHAR(100) NULL,
    reference_id INT NULL,
    metadata JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ai_credit_tx_user (user_id),
    INDEX idx_ai_credit_tx_type (type),
    INDEX idx_ai_credit_tx_reference (reference_type, reference_id),
    INDEX idx_ai_credit_tx_created (created_at),
    CONSTRAINT fk_ai_credit_transactions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO user_subscriptions (user_id, plan_id, status, started_at, expires_at)
SELECT u.id, p.id, 'active', CURRENT_TIMESTAMP, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 1 MONTH)
FROM users u
JOIN subscription_plans p ON p.code = 'free'
WHERE u.role = 'teacher'
  AND NOT EXISTS (
      SELECT 1 FROM user_subscriptions us WHERE us.user_id = u.id
  );

INSERT INTO ai_credit_balances
    (user_id, monthly_quota, remaining_credits, used_credits, period_start, period_end, last_reset_at)
SELECT u.id,
       p.ai_credits_per_month,
       p.ai_credits_per_month,
       0,
       DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'),
       DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH),
       CURRENT_TIMESTAMP
FROM users u
JOIN subscription_plans p ON p.code = 'free'
WHERE u.role = 'teacher'
  AND NOT EXISTS (
      SELECT 1 FROM ai_credit_balances b WHERE b.user_id = u.id
  );

INSERT INTO ai_credit_transactions
    (user_id, type, amount, balance_after, reason, reference_type, reference_id, metadata)
SELECT u.id,
       'grant',
       p.ai_credits_per_month,
       p.ai_credits_per_month,
       'Initial Free monthly AI credits',
       'subscription_plan',
       p.id,
       JSON_OBJECT('planCode', p.code, 'source', 'migration')
FROM users u
JOIN subscription_plans p ON p.code = 'free'
WHERE u.role = 'teacher'
  AND NOT EXISTS (
      SELECT 1
      FROM ai_credit_transactions tx
      WHERE tx.user_id = u.id
        AND tx.type = 'grant'
        AND tx.reference_type = 'subscription_plan'
        AND tx.reference_id = p.id
        AND tx.reason = 'Initial Free monthly AI credits'
  );
