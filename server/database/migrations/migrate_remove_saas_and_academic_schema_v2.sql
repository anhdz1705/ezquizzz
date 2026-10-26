-- ACAD-002 / SAAS-001: Remove SaaS commercial features & upgrade academic core schema
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

-- 1. DROP SAAS COMMERCIAL TABLES & CONSTRAINTS
DROP TABLE IF EXISTS payment_transactions CASCADE;
DROP TABLE IF EXISTS ai_credit_reservations CASCADE;
DROP TABLE IF EXISTS ai_credit_transactions CASCADE;
DROP TABLE IF EXISTS ai_credit_balances CASCADE;
DROP TABLE IF EXISTS user_subscriptions CASCADE;
DROP TABLE IF EXISTS subscription_plans CASCADE;
DROP TABLE IF EXISTS community_quiz_reviews CASCADE;

-- 2. CLEAN UP COMMUNITY COLUMNS FROM QUIZZES
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_status CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_submission_note CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_admin_note CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_submitted_at CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_reviewed_at CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_reviewed_by CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_reward_credits CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_reward_granted_at CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_version CASCADE;
ALTER TABLE quizzes DROP COLUMN IF EXISTS community_submission_version CASCADE;

-- 3. UPDATE QUIZZES FOR ACADEMIC EXAMS (SCOPE & PARENT QUIZ)
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS scope VARCHAR(20) NOT NULL DEFAULT 'class';
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'quizzes_scope_check'
    ) THEN
        ALTER TABLE quizzes ADD CONSTRAINT quizzes_scope_check CHECK (scope IN ('common', 'class'));
    END IF;
END $$;

ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS parent_quiz_id INT DEFAULT NULL REFERENCES quizzes(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_quizzes_scope ON quizzes (scope);
CREATE INDEX IF NOT EXISTS idx_quizzes_parent_quiz ON quizzes (parent_quiz_id);

-- 4. UPDATE USERS (STUDENT CODE, COHORT CLASS, PASSWORD CHANGE FLAG, CREATED BY)
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_code VARCHAR(30) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS cohort_class VARCHAR(50) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_users_student_code'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT uq_users_student_code UNIQUE (student_code);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_student_code ON users (student_code);
CREATE INDEX IF NOT EXISTS idx_users_cohort_class ON users (cohort_class);
CREATE INDEX IF NOT EXISTS idx_users_created_by ON users (created_by);

-- 5. UPDATE COURSES (STANDALONE INSTITUTION CODE)
ALTER TABLE courses DROP CONSTRAINT IF EXISTS uq_course_owner_code_term;
ALTER TABLE courses DROP COLUMN IF EXISTS academic_term;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_courses_code'
    ) THEN
        ALTER TABLE courses ADD CONSTRAINT uq_courses_code UNIQUE (code);
    END IF;
END $$;

-- 6. UPDATE COURSE TEACHER ASSIGNMENTS (course_lead & instructor)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables WHERE table_name = 'course_teacher_assignments'
    ) THEN
        UPDATE course_teacher_assignments SET role = 'course_lead' WHERE role = 'primary_instructor';
        UPDATE course_teacher_assignments SET role = 'instructor' WHERE role IN ('teaching_assistant', 'examiner', 'lecturer');
    END IF;
END $$;

ALTER TABLE course_teacher_assignments DROP CONSTRAINT IF EXISTS course_teacher_assignments_role_check;
ALTER TABLE course_teacher_assignments ADD CONSTRAINT course_teacher_assignments_role_check
    CHECK (role IN ('course_lead', 'instructor', 'primary_instructor', 'teaching_assistant'));
ALTER TABLE course_teacher_assignments ALTER COLUMN role SET DEFAULT 'instructor';

ALTER TABLE course_teacher_assignments DROP CONSTRAINT IF EXISTS uq_course_teacher_semester_role;
ALTER TABLE course_teacher_assignments DROP CONSTRAINT IF EXISTS uq_course_teacher_semester;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_course_teacher_semester'
    ) THEN
        ALTER TABLE course_teacher_assignments ADD CONSTRAINT uq_course_teacher_semester
            UNIQUE (course_id, teacher_id, semester_id);
    END IF;
END $$;

-- 7. UPDATE COURSE CLASSES (UNIQUE per course, semester, and class_code)
ALTER TABLE course_classes DROP CONSTRAINT IF EXISTS course_classes_class_code_key;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_course_classes_course_semester_code'
    ) THEN
        ALTER TABLE course_classes ADD CONSTRAINT uq_course_classes_course_semester_code
            UNIQUE (course_id, semester_id, class_code);
    END IF;
END $$;

-- 8. UPDATE QUESTIONS (COURSE_ID MANDATORY, DRAFT STATUS)
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_status_check;
ALTER TABLE questions ADD CONSTRAINT questions_status_check
    CHECK (status IN ('draft', 'active', 'inactive', 'reported'));

DO $$
DECLARE
    v_course_id INT;
    v_admin_id INT;
BEGIN
    IF EXISTS (SELECT 1 FROM questions WHERE course_id IS NULL) THEN
        SELECT id INTO v_admin_id FROM users WHERE role = 'admin' LIMIT 1;
        IF v_admin_id IS NULL THEN
            SELECT id INTO v_admin_id FROM users LIMIT 1;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM courses WHERE code = 'GEN101') THEN
            INSERT INTO courses (code, name, created_by)
            VALUES ('GEN101', 'Học phần Đại cương', v_admin_id)
            RETURNING id INTO v_course_id;
        ELSE
            SELECT id INTO v_course_id FROM courses WHERE code = 'GEN101';
        END IF;

        UPDATE questions SET course_id = v_course_id WHERE course_id IS NULL;
    END IF;
END $$;

ALTER TABLE questions ALTER COLUMN course_id SET NOT NULL;
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_course_id_fkey;
ALTER TABLE questions ADD CONSTRAINT questions_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

-- 9. QUESTION ACCESS AUDIT LOGS
CREATE TABLE IF NOT EXISTS question_access_logs (
    id          SERIAL PRIMARY KEY,
    teacher_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    action      VARCHAR(50) NOT NULL,
    ip_address  VARCHAR(45) DEFAULT NULL,
    user_agent  VARCHAR(500) DEFAULT NULL,
    accessed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_qal_teacher ON question_access_logs (teacher_id);
CREATE INDEX IF NOT EXISTS idx_qal_course ON question_access_logs (course_id);
CREATE INDEX IF NOT EXISTS idx_qal_accessed_at ON question_access_logs (accessed_at);
