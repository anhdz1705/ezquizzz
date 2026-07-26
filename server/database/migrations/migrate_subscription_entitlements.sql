-- Backfill subscription entitlement limits for existing databases.
-- NULL keeps meaning "unlimited"; only empty limits are filled.

SET NAMES utf8mb4;

UPDATE subscription_plans
SET max_quizzes = COALESCE(max_quizzes, 10),
    max_questions = COALESCE(max_questions, 100),
    max_public_practice_quizzes = COALESCE(max_public_practice_quizzes, 3)
WHERE code = 'free';

UPDATE subscription_plans
SET max_quizzes = COALESCE(max_quizzes, 100),
    max_questions = COALESCE(max_questions, 1000),
    max_public_practice_quizzes = COALESCE(max_public_practice_quizzes, 20),
    can_export_reports = TRUE
WHERE code = 'teacher_pro';

UPDATE subscription_plans
SET can_export_reports = TRUE,
    can_use_advanced_anticheat = TRUE,
    can_manage_organization = TRUE
WHERE code = 'organization';
