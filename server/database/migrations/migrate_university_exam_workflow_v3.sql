-- ACAD-003: University Centralized Exam & CLO Question Bank Workflow (Author / Reviewer / Instructor + OBE Rubric Levels)
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

-- 1. EXPAND COURSE_TEACHER_ASSIGNMENTS FOR MULTI-ROLE SPECIALIZATION (author, reviewer, instructor)
ALTER TABLE course_teacher_assignments DROP CONSTRAINT IF EXISTS course_teacher_assignments_role_check;
ALTER TABLE course_teacher_assignments ADD CONSTRAINT course_teacher_assignments_role_check
    CHECK (role IN ('author', 'reviewer', 'instructor', 'course_lead', 'primary_instructor', 'teaching_assistant'));

ALTER TABLE course_teacher_assignments DROP CONSTRAINT IF EXISTS uq_course_teacher_semester;
ALTER TABLE course_teacher_assignments DROP CONSTRAINT IF EXISTS uq_course_teacher_semester_role;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_course_teacher_semester_role'
    ) THEN
        ALTER TABLE course_teacher_assignments ADD CONSTRAINT uq_course_teacher_semester_role
            UNIQUE (course_id, teacher_id, semester_id, role);
    END IF;
END $$;

-- 2. ADD OBE 4-LEVEL RUBRIC TO COURSE_CLOS
ALTER TABLE course_clos ADD COLUMN IF NOT EXISTS rubric_levels JSONB DEFAULT NULL;

UPDATE course_clos
SET rubric_levels = '[
  {"level": 1, "code": "L1", "label": "Mức 1 - Chưa đạt", "min_percent": 0, "max_percent": 39.99, "description": "Chưa nắm vững kiến thức nền tảng và chưa đáp ứng yêu cầu tối thiểu của chuẩn đầu ra."},
  {"level": 2, "code": "L2", "label": "Mức 2 - Đạt tối thiểu", "min_percent": 40, "max_percent": 54.99, "description": "Nhận biết được kiến thức cơ bản nhưng vận dụng vào bài toán thực tế còn hạn chế."},
  {"level": 3, "code": "L3", "label": "Mức 3 - Đạt chuẩn", "min_percent": 55, "max_percent": 79.99, "description": "Hiểu rõ và vận dụng tốt kiến thức của chuẩn đầu ra để giải quyết các bài toán chuẩn."},
  {"level": 4, "code": "L4", "label": "Mức 4 - Xuất sắc", "min_percent": 80, "max_percent": 100, "description": "Làm chủ hoàn toàn chuẩn đầu ra, phân tích và giải quyết chính xác các tình huống vận dụng cao."}
]'::jsonb
WHERE rubric_levels IS NULL;

-- 3. ADD QUESTION PEER-REVIEW WORKFLOW COLUMNS TO QUESTIONS
ALTER TABLE questions ADD COLUMN IF NOT EXISTS review_status VARCHAR(25) NOT NULL DEFAULT 'approved';
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_review_status_check;
ALTER TABLE questions ADD CONSTRAINT questions_review_status_check
    CHECK (review_status IN ('draft', 'pending_review', 'needs_revision', 'approved', 'rejected'));

ALTER TABLE questions ADD COLUMN IF NOT EXISTS reviewed_by INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS review_comment TEXT DEFAULT NULL;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS submitted_for_review_at TIMESTAMPTZ DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_questions_review_status ON questions (course_id, review_status);
CREATE INDEX IF NOT EXISTS idx_questions_reviewed_by ON questions (reviewed_by);
