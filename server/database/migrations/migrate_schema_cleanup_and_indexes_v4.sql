-- ACAD-004: Schema Cleanup, Foreign Key Safety, Nullable Legacy Category & Functional Indexes
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

-- 1. DROP UNUSED LEGACY TABLES
DROP TABLE IF EXISTS quiz_versions CASCADE;
DROP TABLE IF EXISTS question_reports CASCADE;
DROP TABLE IF EXISTS bookmarks CASCADE;
DROP TABLE IF EXISTS ai_feedbacks CASCADE;

-- 2. MAKE LEGACY CATEGORY_ID NULLABLE ON QUESTIONS AND QUIZZES
ALTER TABLE questions ALTER COLUMN category_id DROP NOT NULL;
ALTER TABLE quizzes ALTER COLUMN category_id DROP NOT NULL;

-- 3. ENSURE INITIAL_PASSWORD COLUMN EXISTS IN CLASS_ENROLLMENTS
ALTER TABLE class_enrollments ADD COLUMN IF NOT EXISTS initial_password VARCHAR(100) DEFAULT NULL;

-- 4. PROTECT COURSES AGAINST CASCADE DELETION WHEN CREATOR USER IS REMOVED
ALTER TABLE courses ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_created_by_fkey;
ALTER TABLE courses ADD CONSTRAINT courses_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

-- 5. DROP REDUNDANT UNUSED COLUMNS ON PROFILES & USERS
ALTER TABLE users DROP COLUMN IF EXISTS google_id;
ALTER TABLE student_profiles DROP COLUMN IF EXISTS bio;
ALTER TABLE student_profiles DROP COLUMN IF EXISTS school;
ALTER TABLE student_profiles DROP COLUMN IF EXISTS major;
ALTER TABLE teacher_profiles DROP COLUMN IF EXISTS avatar_url;

-- 6. ADD FUNCTIONAL & FOREIGN KEY INDEXES AND DROP DUPLICATE INDEXES
CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_upper_student_code ON users (UPPER(student_code)) WHERE student_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_class_enrollments_lower_email ON class_enrollments (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_qbr_clo_id ON quiz_blueprint_rules (clo_id) WHERE clo_id IS NOT NULL;

DROP INDEX IF EXISTS idx_users_email;
DROP INDEX IF EXISTS idx_categories_slug;
DROP INDEX IF EXISTS idx_courses_code;
