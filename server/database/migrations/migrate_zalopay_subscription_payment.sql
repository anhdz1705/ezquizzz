-- ZaloPay subscription payments.
-- Safe to run multiple times. Does not drop tables, reset data, or modify existing quiz/student data.

SET @schema_name = DATABASE();

CREATE TABLE IF NOT EXISTS payment_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    plan_id INT NOT NULL,
    provider VARCHAR(50) NOT NULL DEFAULT 'zalopay',
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'VND',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    order_id VARCHAR(100) NOT NULL UNIQUE,
    request_id VARCHAR(100) NULL,
    provider_transaction_id VARCHAR(100) NULL,
    payment_url TEXT NULL,
    redirect_url TEXT NULL,
    callback_url TEXT NULL,
    raw_request TEXT NULL,
    raw_response TEXT NULL,
    raw_callback TEXT NULL,
    paid_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_payment_transactions_user (user_id),
    INDEX idx_payment_transactions_plan (plan_id),
    INDEX idx_payment_transactions_status (status),
    INDEX idx_payment_transactions_order (order_id),
    INDEX idx_payment_transactions_provider_tx (provider_transaction_id),
    CONSTRAINT fk_payment_transactions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_payment_transactions_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
