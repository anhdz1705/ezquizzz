-- CLO-001: Course Learning Outcomes (CLO) & Outcome-Based Education (OBE) foundation
-- Compatible with PostgreSQL 16; safe to run multiple times.

-- 1. COURSES
CREATE TABLE IF NOT EXISTS courses (
    id                   SERIAL PRIMARY KEY,
    code                 VARCHAR(50)  NOT NULL,
    name                 VARCHAR(255) NOT NULL,
    name_en              VARCHAR(255) DEFAULT NULL,
    credits              SMALLINT     NOT NULL DEFAULT 3 CHECK (credits BETWEEN 1 AND 20),
    academic_term        VARCHAR(50)  DEFAULT NULL,
    description          TEXT         DEFAULT NULL,
    student_threshold    DECIMAL(5,2) NOT NULL DEFAULT 50.00 CHECK (student_threshold BETWEEN 0 AND 100),
    class_target         DECIMAL(5,2) NOT NULL DEFAULT 70.00 CHECK (class_target BETWEEN 0 AND 100),
    aggregation_method   VARCHAR(30)  NOT NULL DEFAULT 'effective_weight'
                         CHECK (aggregation_method IN ('effective_weight','equal_components')),
    attempt_policy       VARCHAR(20)  NOT NULL DEFAULT 'latest' CHECK (attempt_policy IN ('latest','best')),
    show_clo_to_students BOOLEAN      NOT NULL DEFAULT FALSE,
    status               VARCHAR(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
    created_by           INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at           TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_owner_code_term UNIQUE (created_by, code, academic_term)
);
CREATE INDEX IF NOT EXISTS idx_courses_owner ON courses (created_by);
CREATE INDEX IF NOT EXISTS idx_courses_code ON courses (code);
CREATE INDEX IF NOT EXISTS idx_courses_status ON courses (status);

-- 2. COURSE_CLOS
CREATE TABLE IF NOT EXISTS course_clos (
    id            SERIAL PRIMARY KEY,
    course_id     INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    code          VARCHAR(50) NOT NULL,
    description   TEXT NOT NULL,
    domain        VARCHAR(20) NOT NULL DEFAULT 'cognitive'
                  CHECK (domain IN ('cognitive','skill','attitude')),
    bloom_level   VARCHAR(20) DEFAULT NULL
                  CHECK (bloom_level IN ('remember','understand','apply','analyze','evaluate','create')),
    level_text    VARCHAR(100) DEFAULT NULL,
    is_core       BOOLEAN NOT NULL DEFAULT FALSE,
    threshold     DECIMAL(5,2) DEFAULT NULL CHECK (threshold IS NULL OR (threshold BETWEEN 0 AND 100)),
    target        DECIMAL(5,2) DEFAULT NULL CHECK (target IS NULL OR (target BETWEEN 0 AND 100)),
    sort_order    SMALLINT NOT NULL DEFAULT 0,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_clo_code UNIQUE (course_id, code)
);
CREATE INDEX IF NOT EXISTS idx_course_clos_course ON course_clos (course_id);
CREATE INDEX IF NOT EXISTS idx_course_clos_active ON course_clos (is_active);

-- 3. ASSESSMENT_COMPONENTS
CREATE TABLE IF NOT EXISTS assessment_components (
    id          SERIAL PRIMARY KEY,
    course_id   INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    group_type  VARCHAR(20) NOT NULL CHECK (group_type IN ('regular','midterm','final')),
    name        VARCHAR(255) NOT NULL,
    weight      DECIMAL(5,2) NOT NULL CHECK (weight > 0 AND weight <= 100),
    sort_order  SMALLINT NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_assessment_components_course ON assessment_components (course_id);

-- 4. COMPONENT_CLO_ALLOCATIONS
CREATE TABLE IF NOT EXISTS component_clo_allocations (
    component_id INT NOT NULL REFERENCES assessment_components(id) ON DELETE CASCADE,
    clo_id       INT NOT NULL REFERENCES course_clos(id) ON DELETE CASCADE,
    percent      DECIMAL(5,2) NOT NULL CHECK (percent > 0 AND percent <= 100),
    PRIMARY KEY (component_id, clo_id)
);
CREATE INDEX IF NOT EXISTS idx_component_clo_alloc_clo ON component_clo_allocations (clo_id);

-- 5. QUESTION_CLOS
CREATE TABLE IF NOT EXISTS question_clos (
    question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    clo_id      INT NOT NULL REFERENCES course_clos(id) ON DELETE CASCADE,
    weight      DECIMAL(5,2) NOT NULL DEFAULT 100.00 CHECK (weight > 0 AND weight <= 100),
    PRIMARY KEY (question_id, clo_id)
);
CREATE INDEX IF NOT EXISTS idx_question_clos_clo ON question_clos (clo_id);

-- 6. ADD COLUMNS TO EXISTING TABLES (BACKWARD-COMPATIBLE)
ALTER TABLE questions ADD COLUMN IF NOT EXISTS course_id INT DEFAULT NULL REFERENCES courses(id) ON DELETE SET NULL;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(20) DEFAULT NULL CHECK (bloom_level IS NULL OR bloom_level IN ('remember','understand','apply','analyze','evaluate','create'));

ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS course_id INT DEFAULT NULL REFERENCES courses(id) ON DELETE SET NULL;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS assessment_component_id INT DEFAULT NULL REFERENCES assessment_components(id) ON DELETE SET NULL;

ALTER TABLE quiz_blueprint_rules ADD COLUMN IF NOT EXISTS clo_id INT DEFAULT NULL REFERENCES course_clos(id) ON DELETE SET NULL;
ALTER TABLE quiz_blueprint_rules ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(20) DEFAULT NULL CHECK (bloom_level IS NULL OR bloom_level IN ('remember','understand','apply','analyze','evaluate','create'));

ALTER TABLE attempt_config_snapshots ADD COLUMN IF NOT EXISTS course_id INT DEFAULT NULL;
ALTER TABLE attempt_config_snapshots ADD COLUMN IF NOT EXISTS assessment_component_id INT DEFAULT NULL;

ALTER TABLE attempt_question_snapshots ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(20) DEFAULT NULL;
ALTER TABLE attempt_question_snapshots ADD COLUMN IF NOT EXISTS clo_snapshot JSONB DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_questions_course ON questions (course_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_course ON quizzes (course_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_assessment_component ON quizzes (assessment_component_id);
