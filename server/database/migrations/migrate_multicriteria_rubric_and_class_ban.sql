-- Multi-Criteria Rubric (Admin-authored per Assessment Component) & Class-Scoped Exam Ban
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

-- 1. Multi-Criteria Rubric JSONB columns
ALTER TABLE assessment_components
    ADD COLUMN IF NOT EXISTS rubric_criteria JSONB DEFAULT NULL;

ALTER TABLE quizzes
    ADD COLUMN IF NOT EXISTS rubric_criteria JSONB DEFAULT NULL;

ALTER TABLE attempt_config_snapshots
    ADD COLUMN IF NOT EXISTS rubric_criteria_snapshot JSONB DEFAULT NULL;

-- 2. Class-Scoped Exam Ban ('banned') status and audit columns on class_enrollments
ALTER TABLE class_enrollments
    ADD COLUMN IF NOT EXISTS ban_reason VARCHAR(500) DEFAULT NULL;

ALTER TABLE class_enrollments
    ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE class_enrollments
    DROP CONSTRAINT IF EXISTS class_enrollments_status_check;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'class_enrollments_status_check'
          AND conrelid = 'class_enrollments'::regclass
    ) THEN
        ALTER TABLE class_enrollments
            ADD CONSTRAINT class_enrollments_status_check
            CHECK (status IN ('enrolled', 'banned', 'withdrawn', 'exempt'));
    END IF;
END $$;
