-- One-time AI Credit rewards and immediate feedback policy for approved community quizzes.
-- Existing approved quizzes are marked as legacy so re-review cannot grant a new reward.

ALTER TABLE ai_credit_balances
    ADD COLUMN IF NOT EXISTS bonus_credits INT NOT NULL DEFAULT 0 AFTER monthly_quota;

ALTER TABLE quizzes
    ADD COLUMN IF NOT EXISTS community_reward_credits INT NOT NULL DEFAULT 0 AFTER community_reviewed_by,
    ADD COLUMN IF NOT EXISTS community_reward_granted_at DATETIME NULL AFTER community_reward_credits;

UPDATE quizzes
SET community_reward_granted_at = COALESCE(community_reviewed_at, updated_at, created_at),
    community_reward_credits = 0
WHERE community_status = 'approved'
  AND community_reward_granted_at IS NULL;

INSERT INTO quiz_settings (quiz_id, show_result_after, show_explanation)
SELECT q.id, 'immediately', TRUE
FROM quizzes q
LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
WHERE q.community_status = 'approved'
  AND qs.quiz_id IS NULL;

UPDATE quiz_settings qs
JOIN quizzes q ON q.id = qs.quiz_id
SET qs.show_result_after = 'immediately',
    qs.show_explanation = TRUE
WHERE q.community_status = 'approved';
