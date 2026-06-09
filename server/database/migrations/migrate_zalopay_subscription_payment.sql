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

ALTER TABLE payment_transactions
    ADD COLUMN IF NOT EXISTS user_id INT NULL AFTER id,
    ADD COLUMN IF NOT EXISTS plan_id INT NULL AFTER user_id,
    ADD COLUMN IF NOT EXISTS provider VARCHAR(50) NOT NULL DEFAULT 'zalopay' AFTER plan_id,
    ADD COLUMN IF NOT EXISTS amount DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER provider,
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'VND' AFTER amount,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'pending' AFTER currency,
    ADD COLUMN IF NOT EXISTS order_id VARCHAR(100) NULL AFTER status,
    ADD COLUMN IF NOT EXISTS request_id VARCHAR(100) NULL AFTER order_id,
    ADD COLUMN IF NOT EXISTS provider_transaction_id VARCHAR(100) NULL AFTER request_id,
    ADD COLUMN IF NOT EXISTS payment_url TEXT NULL AFTER provider_transaction_id,
    ADD COLUMN IF NOT EXISTS redirect_url TEXT NULL AFTER payment_url,
    ADD COLUMN IF NOT EXISTS callback_url TEXT NULL AFTER redirect_url,
    ADD COLUMN IF NOT EXISTS raw_request TEXT NULL AFTER callback_url,
    ADD COLUMN IF NOT EXISTS raw_response TEXT NULL AFTER raw_request,
    ADD COLUMN IF NOT EXISTS raw_callback TEXT NULL AFTER raw_response,
    ADD COLUMN IF NOT EXISTS paid_at DATETIME NULL AFTER raw_callback,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER paid_at,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

ALTER TABLE payment_transactions
    MODIFY provider VARCHAR(50) NOT NULL DEFAULT 'zalopay',
    MODIFY request_id VARCHAR(100) NULL,
    MODIFY provider_transaction_id VARCHAR(100) NULL,
    MODIFY payment_url TEXT NULL,
    MODIFY redirect_url TEXT NULL,
    MODIFY callback_url TEXT NULL,
    MODIFY raw_request TEXT NULL,
    MODIFY raw_response TEXT NULL,
    MODIFY raw_callback TEXT NULL,
    MODIFY paid_at DATETIME NULL;

ALTER TABLE payment_transactions
    ADD INDEX IF NOT EXISTS idx_payment_transactions_user (user_id),
    ADD INDEX IF NOT EXISTS idx_payment_transactions_plan (plan_id),
    ADD INDEX IF NOT EXISTS idx_payment_transactions_status (status),
    ADD INDEX IF NOT EXISTS idx_payment_transactions_order (order_id),
    ADD INDEX IF NOT EXISTS idx_payment_transactions_provider_tx (provider_transaction_id);
