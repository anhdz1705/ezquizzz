-- ACAD-001: Academic Semesters, Course Classes, Teaching Assignments, and Class Enrollments (Rostering)
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

-- 1. ACADEMIC SEMESTERS (Học kỳ / Năm học / Đợt đào tạo)
CREATE TABLE IF NOT EXISTS academic_semesters (
    id            SERIAL PRIMARY KEY,
    code          VARCHAR(50) NOT NULL UNIQUE,
    name          VARCHAR(100) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    start_date    DATE DEFAULT NULL,
    end_date      DATE DEFAULT NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_academic_semesters_active ON academic_semesters (is_active);
CREATE INDEX IF NOT EXISTS idx_academic_semesters_code ON academic_semesters (code);

-- 2. COURSE TEACHER ASSIGNMENTS (Admin phân công giảng viên cho học phần theo học kỳ)
CREATE TABLE IF NOT EXISTS course_teacher_assignments (
    id          SERIAL PRIMARY KEY,
    course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    teacher_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    semester_id INT NOT NULL REFERENCES academic_semesters(id) ON DELETE CASCADE,
    role        VARCHAR(30) NOT NULL DEFAULT 'primary_instructor'
                CHECK (role IN ('primary_instructor', 'teaching_assistant', 'examiner')),
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_teacher_semester UNIQUE (course_id, teacher_id, semester_id)
);
CREATE INDEX IF NOT EXISTS idx_course_assignments_teacher ON course_teacher_assignments (teacher_id);
CREATE INDEX IF NOT EXISTS idx_course_assignments_course ON course_teacher_assignments (course_id);
CREATE INDEX IF NOT EXISTS idx_course_assignments_semester ON course_teacher_assignments (semester_id);

-- 3. COURSE CLASSES (Lớp học phần cụ thể của từng môn học trong học kỳ)
CREATE TABLE IF NOT EXISTS course_classes (
    id            SERIAL PRIMARY KEY,
    course_id     INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    semester_id   INT NOT NULL REFERENCES academic_semesters(id) ON DELETE RESTRICT,
    teacher_id    INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    class_code    VARCHAR(50) NOT NULL UNIQUE,
    class_name    VARCHAR(150) NOT NULL,
    room          VARCHAR(50) DEFAULT NULL,
    schedule_desc VARCHAR(255) DEFAULT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'completed', 'archived')),
    created_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_course_classes_teacher ON course_classes (teacher_id);
CREATE INDEX IF NOT EXISTS idx_course_classes_course ON course_classes (course_id);
CREATE INDEX IF NOT EXISTS idx_course_classes_semester ON course_classes (semester_id);
CREATE INDEX IF NOT EXISTS idx_course_classes_status ON course_classes (status);

-- 4. CLASS ENROLLMENTS (Danh sách sinh viên chính quy trong lớp học phần)
CREATE TABLE IF NOT EXISTS class_enrollments (
    id           SERIAL PRIMARY KEY,
    class_id     INT NOT NULL REFERENCES course_classes(id) ON DELETE CASCADE,
    student_id   INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    student_code VARCHAR(30) NOT NULL,
    full_name    VARCHAR(100) NOT NULL,
    dob          DATE DEFAULT NULL,
    gender       VARCHAR(10) DEFAULT NULL,
    cohort_class VARCHAR(50) DEFAULT NULL,
    email        VARCHAR(150) NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'enrolled'
                 CHECK (status IN ('enrolled', 'withdrawn', 'exempt')),
    created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_class_student_code UNIQUE (class_id, student_code)
);
CREATE INDEX IF NOT EXISTS idx_class_enrollments_class ON class_enrollments (class_id);
CREATE INDEX IF NOT EXISTS idx_class_enrollments_student ON class_enrollments (student_id);
CREATE INDEX IF NOT EXISTS idx_class_enrollments_code ON class_enrollments (student_code);
CREATE INDEX IF NOT EXISTS idx_class_enrollments_email ON class_enrollments (email);
CREATE INDEX IF NOT EXISTS idx_class_enrollments_status ON class_enrollments (status);

-- 5. Seed default semester if none exists
INSERT INTO academic_semesters (code, name, academic_year, is_active)
VALUES ('2026-2027_HK1', 'Học kỳ 1 (2026-2027)', '2026-2027', TRUE)
ON CONFLICT (code) DO NOTHING;
