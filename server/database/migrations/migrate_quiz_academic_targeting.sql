-- Phase 2: Academic Exam Targeting & Strict Roster Enforcement
-- Compatible with PostgreSQL 16; safe to run multiple times.

-- 1. ADD COLUMNS TO quizzes
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS class_id INT DEFAULT NULL REFERENCES course_classes(id) ON DELETE SET NULL;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS semester_id INT DEFAULT NULL REFERENCES academic_semesters(id) ON DELETE SET NULL;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS exam_type VARCHAR(20) NOT NULL DEFAULT 'quiz'
    CHECK (exam_type IN ('quiz', 'midterm', 'final', 'practice'));
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS open_time TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS close_time TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS is_strict_roster BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. CREATE INDEXES
CREATE INDEX IF NOT EXISTS idx_quizzes_class ON quizzes (class_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_semester ON quizzes (semester_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_exam_type ON quizzes (exam_type);
CREATE INDEX IF NOT EXISTS idx_quizzes_open_time ON quizzes (open_time);
CREATE INDEX IF NOT EXISTS idx_quizzes_close_time ON quizzes (close_time);

-- 3. ADD SNAPSHOT COLUMNS TO attempt_config_snapshots (for immutable audit trail)
ALTER TABLE attempt_config_snapshots ADD COLUMN IF NOT EXISTS class_id INT DEFAULT NULL;
ALTER TABLE attempt_config_snapshots ADD COLUMN IF NOT EXISTS semester_id INT DEFAULT NULL;
ALTER TABLE attempt_config_snapshots ADD COLUMN IF NOT EXISTS exam_type VARCHAR(20) DEFAULT NULL;
