-- ============================================================
-- EZQuizzz Database Schema for PostgreSQL 16
-- Clean, normalized, JSONB-first architecture
-- ============================================================

-- Clean reset of public schema if executing freshly
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

-- Enable UUID extension if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- POSTGRESQL COMPATIBILITY FUNCTIONS (Dialect parity with MySQL queries)
-- ============================================================================

CREATE OR REPLACE FUNCTION field(anyelement, VARIADIC anyarray) RETURNS integer AS $$
  SELECT coalesce(array_position($2, $1), 0);
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION field(text, VARIADIC text[]) RETURNS integer AS $$
  SELECT coalesce(array_position($2, $1), 0);
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION utc_timestamp() RETURNS timestamptz AS $$
  SELECT clock_timestamp() AT TIME ZONE 'UTC';
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION utc_timestamp(prec integer) RETURNS timestamptz AS $$
  SELECT clock_timestamp() AT TIME ZONE 'UTC';
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION curdate() RETURNS date AS $$
  SELECT CURRENT_DATE;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION database() RETURNS text AS $$
  SELECT current_schema();
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION schema() RETURNS text AS $$
  SELECT current_schema();
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION now(prec integer) RETURNS timestamptz AS $$
  SELECT clock_timestamp();
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION json_length(val jsonb) RETURNS integer AS $$
  SELECT CASE WHEN val IS NULL OR jsonb_typeof(val) != 'array' THEN 0 ELSE jsonb_array_length(val) END;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_length(val text) RETURNS integer AS $$
  SELECT CASE WHEN val IS NULL OR val = '' THEN 0 ELSE json_length(val::jsonb) END;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION date_sub(timestamptz, interval) RETURNS timestamptz AS $$
  SELECT date_subtract($1, $2);
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION date_sub(date, interval) RETURNS timestamptz AS $$
  SELECT date_subtract($1::timestamptz, $2);
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION date_format(ts timestamptz, fmt text) RETURNS text AS $$
DECLARE
  v_fmt text := fmt;
BEGIN
  IF ts IS NULL THEN RETURN NULL; END IF;
  v_fmt := replace(v_fmt, '%Y', 'YYYY');
  v_fmt := replace(v_fmt, '%m', 'MM');
  v_fmt := replace(v_fmt, '%d', 'DD');
  v_fmt := replace(v_fmt, '%H', 'HH24');
  v_fmt := replace(v_fmt, '%i', 'MI');
  v_fmt := replace(v_fmt, '%s', 'SS');
  RETURN to_char(ts, v_fmt);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION date_format(d date, fmt text) RETURNS text AS $$
DECLARE
  v_fmt text := fmt;
BEGIN
  IF d IS NULL THEN RETURN NULL; END IF;
  v_fmt := replace(v_fmt, '%Y', 'YYYY');
  v_fmt := replace(v_fmt, '%m', 'MM');
  v_fmt := replace(v_fmt, '%d', 'DD');
  v_fmt := replace(v_fmt, '%H', 'HH24');
  v_fmt := replace(v_fmt, '%i', 'MI');
  v_fmt := replace(v_fmt, '%s', 'SS');
  RETURN to_char(d, v_fmt);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION timestampdiff(unit text, start_ts timestamptz, end_ts timestamptz) RETURNS numeric AS $$
BEGIN
  IF UPPER(unit) IN ('SECOND', 'SECONDS') THEN
    RETURN ROUND(EXTRACT(EPOCH FROM (end_ts - start_ts)));
  ELSIF UPPER(unit) IN ('MICROSECOND', 'MICROSECONDS') THEN
    RETURN (EXTRACT(EPOCH FROM (end_ts - start_ts)) * 1000000);
  ELSIF UPPER(unit) IN ('MINUTE', 'MINUTES') THEN
    RETURN ROUND(EXTRACT(EPOCH FROM (end_ts - start_ts)) / 60);
  ELSIF UPPER(unit) IN ('HOUR', 'HOURS') THEN
    RETURN ROUND(EXTRACT(EPOCH FROM (end_ts - start_ts)) / 3600);
  ELSIF UPPER(unit) IN ('DAY', 'DAYS') THEN
    RETURN ROUND(EXTRACT(EPOCH FROM (end_ts - start_ts)) / 86400);
  ELSE
    RETURN ROUND(EXTRACT(EPOCH FROM (end_ts - start_ts)));
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION month(d timestamptz) RETURNS integer AS $$
  SELECT EXTRACT(MONTH FROM d)::integer;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION month(d date) RETURNS integer AS $$
  SELECT EXTRACT(MONTH FROM d)::integer;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION year(d timestamptz) RETURNS integer AS $$
  SELECT EXTRACT(YEAR FROM d)::integer;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION year(d date) RETURNS integer AS $$
  SELECT EXTRACT(YEAR FROM d)::integer;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION day(d timestamptz) RETURNS integer AS $$
  SELECT EXTRACT(DAY FROM d)::integer;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION day(d date) RETURNS integer AS $$
  SELECT EXTRACT(DAY FROM d)::integer;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION rand() RETURNS double precision AS $$
  SELECT random();
$$ LANGUAGE sql;

CREATE OR REPLACE FUNCTION concat(text, text) RETURNS text AS $$
  SELECT coalesce($1, '') || coalesce($2, '');
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION concat(text, text, text) RETURNS text AS $$
  SELECT coalesce($1, '') || coalesce($2, '') || coalesce($3, '');
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION sum_bool_accum(acc bigint, val boolean) RETURNS bigint AS $$
  SELECT acc + CASE WHEN val THEN 1 ELSE 0 END;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE AGGREGATE sum(boolean) (
  SFUNC = sum_bool_accum,
  STYPE = bigint,
  INITCOND = 0
);

CREATE OR REPLACE FUNCTION max_bool_accum(acc boolean, val boolean) RETURNS boolean AS $$
  SELECT acc OR val;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE AGGREGATE max(boolean) (
  SFUNC = max_bool_accum,
  STYPE = boolean,
  INITCOND = false
);

CREATE OR REPLACE FUNCTION min_bool_accum(acc boolean, val boolean) RETURNS boolean AS $$
  SELECT acc AND val;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE AGGREGATE min(boolean) (
  SFUNC = min_bool_accum,
  STYPE = boolean,
  INITCOND = true
);


-- 1. USERS
CREATE TABLE users (
    id                            SERIAL PRIMARY KEY,
    name                          VARCHAR(255) NOT NULL,
    email                         VARCHAR(255) NOT NULL UNIQUE,
    password                      VARCHAR(255) DEFAULT NULL,
    role                          VARCHAR(20) NOT NULL DEFAULT 'student' CHECK (role IN ('admin','teacher','student')),
    status                        VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked','inactive')),
    avatar                        VARCHAR(500) DEFAULT NULL,
    provider                      VARCHAR(20) NOT NULL DEFAULT 'local' CHECK (provider IN ('local','google')),
    google_id                     VARCHAR(100) DEFAULT NULL UNIQUE,
    token_version                 INT NOT NULL DEFAULT 0,
    reset_token                   VARCHAR(255) DEFAULT NULL,
    reset_token_hash              VARCHAR(64) DEFAULT NULL UNIQUE,
    reset_token_expiry            TIMESTAMPTZ DEFAULT NULL,
    email_verified_at             TIMESTAMPTZ DEFAULT NULL,
    email_verification_token_hash CHAR(64) DEFAULT NULL UNIQUE,
    email_verification_expires_at TIMESTAMPTZ DEFAULT NULL,
    last_login_at                 TIMESTAMPTZ DEFAULT NULL,
    created_at                    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at                    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_email ON users (email);
CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_status ON users (status);

-- 2. STUDENT_PROFILES
CREATE TABLE student_profiles (
    user_id    INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    phone      VARCHAR(20) DEFAULT NULL,
    school     VARCHAR(255) DEFAULT NULL,
    major      VARCHAR(255) DEFAULT NULL,
    bio        TEXT DEFAULT NULL,
    join_date  DATE DEFAULT NULL,
    avatar_url VARCHAR(500) DEFAULT NULL
);

-- 3. AUTH_SESSIONS
CREATE TABLE auth_sessions (
    id                 CHAR(36) PRIMARY KEY,
    user_id            INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    previous_token_hash CHAR(64) DEFAULT NULL,
    previous_token_valid_until TIMESTAMPTZ DEFAULT NULL,
    token_version      INT NOT NULL DEFAULT 0,
    user_agent         VARCHAR(255) DEFAULT NULL,
    ip_address         VARCHAR(64) DEFAULT NULL,
    expires_at         TIMESTAMPTZ NOT NULL,
    revoked_at         TIMESTAMPTZ DEFAULT NULL,
    last_used_at       TIMESTAMPTZ DEFAULT NULL,
    created_at         TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_auth_sessions_user ON auth_sessions (user_id);
CREATE INDEX idx_auth_sessions_expires ON auth_sessions (expires_at);
CREATE INDEX idx_auth_sessions_revoked ON auth_sessions (revoked_at);

-- 4. TEACHER_PROFILES
CREATE TABLE teacher_profiles (
    user_id    INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    phone      VARCHAR(20) DEFAULT NULL,
    bio        TEXT DEFAULT NULL,
    avatar_url VARCHAR(500) DEFAULT NULL
);

-- 5. CONTACT_MESSAGES
CREATE TABLE contact_messages (
    id           SERIAL PRIMARY KEY,
    full_name    VARCHAR(255) NOT NULL,
    email        VARCHAR(255) NOT NULL,
    phone        VARCHAR(20) DEFAULT NULL,
    organization VARCHAR(255) DEFAULT NULL,
    role         VARCHAR(100) DEFAULT NULL,
    subject      VARCHAR(255) NOT NULL,
    message      TEXT NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','resolved','archived')),
    source       VARCHAR(50) NOT NULL DEFAULT 'website',
    ip_address   VARCHAR(45) DEFAULT NULL,
    user_agent   VARCHAR(500) DEFAULT NULL,
    created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_contact_email ON contact_messages (email);
CREATE INDEX idx_contact_status ON contact_messages (status);
CREATE INDEX idx_contact_created ON contact_messages (created_at);

-- 6. QUIZ_CATEGORIES
CREATE TABLE quiz_categories (
    id          SERIAL PRIMARY KEY,
    slug        VARCHAR(50) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    description TEXT DEFAULT NULL,
    icon        VARCHAR(50) DEFAULT NULL,
    color       VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    scope       VARCHAR(20) NOT NULL DEFAULT 'system' CHECK (scope IN ('system','teacher')),
    created_by  INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    parent_id   INT DEFAULT NULL REFERENCES quiz_categories(id) ON DELETE SET NULL,
    sort_order  INT NOT NULL DEFAULT 0,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_cat_slug ON quiz_categories (slug);
CREATE INDEX idx_cat_scope ON quiz_categories (scope, created_by);
CREATE INDEX idx_cat_parent ON quiz_categories (parent_id);

-- 7. QUESTIONS
CREATE TABLE questions (
    id            SERIAL PRIMARY KEY,
    content       TEXT NOT NULL,
    category_id   INT NOT NULL REFERENCES quiz_categories(id) ON DELETE RESTRICT,
    topic         VARCHAR(255) DEFAULT NULL,
    difficulty    VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard')),
    question_type VARCHAR(30) NOT NULL DEFAULT 'single_choice' CHECK (question_type IN ('single_choice','multiple_choice','true_false','fill_blank')),
    explanation   TEXT DEFAULT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','reported')),
    created_by    INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_q_category ON questions (category_id);
CREATE INDEX idx_q_difficulty ON questions (difficulty);
CREATE INDEX idx_q_created_by ON questions (created_by);
CREATE INDEX idx_q_status ON questions (status);

-- 8. QUESTION_OPTIONS
CREATE TABLE question_options (
    id          SERIAL PRIMARY KEY,
    question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    option_text VARCHAR(1000) NOT NULL,
    is_correct  BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order  SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX idx_qo_question ON question_options (question_id);

-- 9. QUIZZES
CREATE TABLE quizzes (
    id                           SERIAL PRIMARY KEY,
    title                        VARCHAR(255) NOT NULL,
    description                  TEXT DEFAULT NULL,
    category_id                  INT NOT NULL REFERENCES quiz_categories(id) ON DELETE RESTRICT,
    difficulty                   VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard')),
    question_count               INT NOT NULL DEFAULT 10,
    duration                     INT NOT NULL DEFAULT 20,
    passing_score                INT NOT NULL DEFAULT 60,
    status                       VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
    accent                       VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    join_code                    VARCHAR(20) UNIQUE DEFAULT NULL,
    join_enabled                 BOOLEAN NOT NULL DEFAULT FALSE,
    join_expires_at              TIMESTAMPTZ DEFAULT NULL,
    join_max_uses                INT NOT NULL DEFAULT 0,
    access_type                  VARCHAR(20) NOT NULL DEFAULT 'private',
    quiz_type                    VARCHAR(20) NOT NULL DEFAULT 'exam',
    community_status             VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (community_status IN ('none','pending','approved','rejected','withdrawn')),
    community_submission_note    TEXT DEFAULT NULL,
    community_admin_note         TEXT DEFAULT NULL,
    community_submitted_at       TIMESTAMPTZ DEFAULT NULL,
    community_reviewed_at        TIMESTAMPTZ DEFAULT NULL,
    community_reviewed_by        INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    community_reward_credits     INT NOT NULL DEFAULT 0,
    community_reward_granted_at  TIMESTAMPTZ DEFAULT NULL,
    community_version            INT NOT NULL DEFAULT 1,
    content_version              INT NOT NULL DEFAULT 1,
    community_submission_version INT DEFAULT NULL,
    created_by                   INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at                   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at                   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_quiz_category ON quizzes (category_id);
CREATE INDEX idx_quiz_status ON quizzes (status);
CREATE INDEX idx_quiz_access ON quizzes (quiz_type, access_type, status);
CREATE INDEX idx_quiz_community_status ON quizzes (community_status, community_submitted_at);
CREATE INDEX idx_quiz_created_by ON quizzes (created_by);

-- 10. QUIZ_QUESTIONS
CREATE TABLE quiz_questions (
    id           SERIAL PRIMARY KEY,
    quiz_id      INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    question_id  INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    order_number INT NOT NULL DEFAULT 0,
    score        DECIMAL(5,2) NOT NULL DEFAULT 1.00,
    CONSTRAINT uq_quiz_question UNIQUE (quiz_id, question_id)
);
CREATE INDEX idx_qq_quiz ON quiz_questions (quiz_id);
CREATE INDEX idx_qq_question ON quiz_questions (question_id);

-- 11. QUIZ_SETTINGS
CREATE TABLE quiz_settings (
    quiz_id               INT PRIMARY KEY REFERENCES quizzes(id) ON DELETE CASCADE,
    open_at               TIMESTAMPTZ DEFAULT NULL,
    close_at              TIMESTAMPTZ DEFAULT NULL,
    max_attempts          INT NOT NULL DEFAULT 0,
    shuffle_questions     BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_options       BOOLEAN NOT NULL DEFAULT FALSE,
    scoring_policy        VARCHAR(40) NOT NULL DEFAULT 'equal_weight_percent' CHECK (scoring_policy IN ('equal_weight_percent','weighted_percent')),
    negative_marking_rate DECIMAL(5,4) NOT NULL DEFAULT 0,
    show_result_after     VARCHAR(20) NOT NULL DEFAULT 'immediately' CHECK (show_result_after IN ('immediately','after_close','never')),
    show_explanation      BOOLEAN NOT NULL DEFAULT TRUE,
    anti_cheat_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
    max_tab_switches      INT NOT NULL DEFAULT 5,
    fullscreen_mode       BOOLEAN NOT NULL DEFAULT FALSE,
    violation_action      VARCHAR(20) NOT NULL DEFAULT 'warn' CHECK (violation_action IN ('log','warn','auto_submit','lock'))
);

-- 12. QUIZ_BLUEPRINT_RULES
CREATE TABLE quiz_blueprint_rules (
    id             SERIAL PRIMARY KEY,
    quiz_id        INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    topic          VARCHAR(255) DEFAULT NULL,
    difficulty     VARCHAR(20) NOT NULL CHECK (difficulty IN ('easy','medium','hard')),
    question_count SMALLINT NOT NULL CHECK (question_count BETWEEN 1 AND 500),
    points         DECIMAL(8,2) NOT NULL DEFAULT 1.00 CHECK (points > 0),
    sort_order     SMALLINT NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_blueprint_quiz ON quiz_blueprint_rules (quiz_id, sort_order);

-- 13. QUIZ_PARTICIPANTS
CREATE TABLE quiz_participants (
    id         SERIAL PRIMARY KEY,
    quiz_id    INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_by  VARCHAR(20) DEFAULT 'code' CHECK (joined_by IN ('code','link','qr','assigned')),
    status     VARCHAR(20) DEFAULT 'joined' CHECK (status IN ('joined','in_progress','submitted')),
    joined_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_student_quiz UNIQUE (quiz_id, student_id)
);
CREATE INDEX idx_qp_student ON quiz_participants (student_id);
CREATE INDEX idx_qp_quiz ON quiz_participants (quiz_id);
CREATE INDEX idx_qp_status ON quiz_participants (status);

-- 14. QUIZ_ATTEMPTS
CREATE TABLE quiz_attempts (
    id                  SERIAL PRIMARY KEY,
    user_id             INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_id             INT NOT NULL,
    quiz_version        INT NOT NULL DEFAULT 1,
    started_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at        TIMESTAMPTZ DEFAULT NULL,
    score               DECIMAL(5,2) DEFAULT NULL,
    total_questions     INT NOT NULL DEFAULT 0,
    correct_answers     INT NOT NULL DEFAULT 0,
    time_taken_seconds  INT DEFAULT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted','expired','invalidated')),
    result              VARCHAR(20) DEFAULT NULL CHECK (result IN ('passed','failed')),
    submission_reason   VARCHAR(40) DEFAULT NULL,
    expired_at          TIMESTAMPTZ DEFAULT NULL,
    expiration_reason   VARCHAR(255) DEFAULT NULL,
    invalidated_at      TIMESTAMPTZ DEFAULT NULL,
    invalidated_by      INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    invalidation_reason VARCHAR(500) DEFAULT NULL,
    CONSTRAINT fk_quiz_attempts_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE RESTRICT,
    CONSTRAINT chk_qa_submitted_at CHECK (status <> 'submitted' OR submitted_at IS NOT NULL),
    CONSTRAINT chk_qa_invalidation_metadata CHECK (
        status <> 'invalidated'
        OR (
            invalidated_at IS NOT NULL
            AND CHAR_LENGTH(TRIM(COALESCE(invalidation_reason, ''))) > 0
        )
    )
);
CREATE INDEX idx_qa_user ON quiz_attempts (user_id);
CREATE INDEX idx_qa_quiz ON quiz_attempts (quiz_id);
CREATE INDEX idx_qa_status ON quiz_attempts (status);
CREATE INDEX idx_qa_user_quiz ON quiz_attempts (user_id, quiz_id);
CREATE INDEX idx_qa_quiz_version_status ON quiz_attempts (quiz_id, quiz_version, status);
CREATE INDEX idx_qa_quiz_user_version ON quiz_attempts (quiz_id, user_id, quiz_version);
CREATE INDEX idx_qa_status_started ON quiz_attempts (status, started_at);
CREATE INDEX idx_qa_invalidated_by ON quiz_attempts (invalidated_by);

-- 15. ATTEMPT_CONFIG_SNAPSHOTS
CREATE TABLE attempt_config_snapshots (
    attempt_id            INT PRIMARY KEY REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    quiz_title            VARCHAR(255) NOT NULL,
    quiz_type             VARCHAR(20) NOT NULL DEFAULT 'exam',
    access_type           VARCHAR(20) NOT NULL DEFAULT 'private',
    community_status      VARCHAR(20) NOT NULL DEFAULT 'none',
    duration_minutes      INT NOT NULL DEFAULT 0,
    passing_score         INT NOT NULL DEFAULT 60,
    show_result_after     VARCHAR(20) NOT NULL DEFAULT 'immediately' CHECK (show_result_after IN ('immediately','after_close','never')),
    show_explanation      BOOLEAN NOT NULL DEFAULT TRUE,
    close_at              TIMESTAMPTZ DEFAULT NULL,
    shuffle_questions     BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_options       BOOLEAN NOT NULL DEFAULT FALSE,
    scoring_policy        VARCHAR(40) NOT NULL DEFAULT 'equal_weight_percent',
    negative_marking_rate DECIMAL(5,4) NOT NULL DEFAULT 0,
    anti_cheat_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
    max_tab_switches      INT NOT NULL DEFAULT 5,
    fullscreen_mode       BOOLEAN NOT NULL DEFAULT FALSE,
    violation_action      VARCHAR(20) NOT NULL DEFAULT 'warn' CHECK (violation_action IN ('log','warn','auto_submit','lock')),
    owner_user_id         INT DEFAULT NULL,
    snapshot_source       VARCHAR(30) NOT NULL DEFAULT 'captured_at_start' CHECK (snapshot_source IN ('captured_at_start','legacy_current_backfill')),
    created_at            TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 16. ATTEMPT_QUESTION_SNAPSHOTS
CREATE TABLE attempt_question_snapshots (
    id                   SERIAL PRIMARY KEY,
    attempt_id           INT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id          INT NOT NULL,
    original_question_id INT NOT NULL,
    question_text        TEXT NOT NULL,
    question_type        VARCHAR(30) NOT NULL DEFAULT 'single_choice',
    difficulty           VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard')),
    explanation          TEXT DEFAULT NULL,
    points               DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    question_order       INT NOT NULL DEFAULT 0,
    display_order        INT NOT NULL DEFAULT 0,
    created_at           TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_attempt_snapshot_question UNIQUE (attempt_id, question_id),
    CONSTRAINT uq_attempt_snapshot_original_question UNIQUE (attempt_id, original_question_id)
);
CREATE INDEX idx_attempt_snapshot_order ON attempt_question_snapshots (attempt_id, question_order);
CREATE INDEX idx_attempt_snapshot_display_order ON attempt_question_snapshots (attempt_id, display_order);
CREATE INDEX idx_attempt_snapshot_question ON attempt_question_snapshots (question_id);

-- 17. ATTEMPT_OPTION_SNAPSHOTS
CREATE TABLE attempt_option_snapshots (
    id                           SERIAL PRIMARY KEY,
    attempt_id                   INT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id                  INT NOT NULL,
    option_id                    INT NOT NULL,
    attempt_question_snapshot_id INT NOT NULL REFERENCES attempt_question_snapshots(id) ON DELETE CASCADE,
    original_question_id         INT NOT NULL,
    original_option_id           INT NOT NULL,
    option_text                  VARCHAR(1000) NOT NULL,
    is_correct                   BOOLEAN NOT NULL DEFAULT FALSE,
    option_order                 SMALLINT NOT NULL DEFAULT 0,
    display_order                SMALLINT NOT NULL DEFAULT 0,
    created_at                   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_attempt_option_snapshot UNIQUE (attempt_id, option_id),
    CONSTRAINT uq_attempt_snapshot_original_option UNIQUE (attempt_question_snapshot_id, original_option_id)
);
CREATE INDEX idx_attempt_option_snapshot_question ON attempt_option_snapshots (attempt_id, question_id);
CREATE INDEX idx_attempt_option_snapshot_order ON attempt_option_snapshots (attempt_id, question_id, option_order);
CREATE INDEX idx_attempt_option_snapshot_display_order ON attempt_option_snapshots (attempt_question_snapshot_id, display_order);
CREATE INDEX idx_attempt_option_snapshot_option ON attempt_option_snapshots (option_id);

-- 18. COMMUNITY_QUIZ_REVIEWS
CREATE TABLE community_quiz_reviews (
    id                  SERIAL PRIMARY KEY,
    quiz_id             INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id          INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_version        INT NOT NULL,
    verified_attempt_id INT DEFAULT NULL REFERENCES quiz_attempts(id) ON DELETE SET NULL,
    rating              SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment             VARCHAR(1000) DEFAULT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'visible' CHECK (status IN ('visible','hidden')),
    created_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_community_review_student_version UNIQUE (quiz_id, student_id, quiz_version)
);
CREATE INDEX idx_community_reviews_quiz_version ON community_quiz_reviews (quiz_id, quiz_version, status, updated_at);
CREATE INDEX idx_community_reviews_student ON community_quiz_reviews (student_id, updated_at);

-- 19. QUIZ_VERSIONS (JSONB SNAPSHOTS)
CREATE TABLE quiz_versions (
    id                       SERIAL PRIMARY KEY,
    quiz_id                  INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    version_number           INT NOT NULL,
    snapshot                 JSONB NOT NULL,
    review_count_at_snapshot INT NOT NULL DEFAULT 0,
    created_by               INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at               TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_quiz_version UNIQUE (quiz_id, version_number)
);
CREATE INDEX idx_quiz_versions_created ON quiz_versions (quiz_id, created_at);

-- 20. ATTEMPT_ANSWERS
CREATE TABLE attempt_answers (
    id                           SERIAL PRIMARY KEY,
    attempt_id                   INT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id                  INT NOT NULL,
    selected_option_id           INT DEFAULT NULL,
    attempt_question_snapshot_id INT NOT NULL REFERENCES attempt_question_snapshots(id) ON DELETE CASCADE,
    selected_option_snapshot_id  INT DEFAULT NULL REFERENCES attempt_option_snapshots(id) ON DELETE SET NULL,
    selected_option_snapshot_ids JSONB DEFAULT NULL,
    text_answer                  VARCHAR(1000) DEFAULT NULL,
    is_correct                   BOOLEAN DEFAULT NULL,
    is_flagged                   BOOLEAN NOT NULL DEFAULT FALSE,
    answered_at                  TIMESTAMPTZ DEFAULT NULL,
    CONSTRAINT uq_attempt_question UNIQUE (attempt_id, question_id),
    CONSTRAINT uq_attempt_snapshot_answer UNIQUE (attempt_id, attempt_question_snapshot_id)
);
CREATE INDEX idx_aa_attempt ON attempt_answers (attempt_id);
CREATE INDEX idx_aa_question ON attempt_answers (question_id);
CREATE INDEX idx_aa_snapshot_question ON attempt_answers (attempt_question_snapshot_id);
CREATE INDEX idx_aa_snapshot_option ON attempt_answers (selected_option_snapshot_id);

-- 21. EXAM_SESSIONS
CREATE TABLE exam_sessions (
    id                       SERIAL PRIMARY KEY,
    attempt_id               INT NOT NULL UNIQUE REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    quiz_id                  INT DEFAULT NULL,
    student_id               INT DEFAULT NULL,
    last_heartbeat_at        TIMESTAMPTZ(3) DEFAULT NULL,
    presence_gap_seconds     INT NOT NULL DEFAULT 0,
    concurrent_session_count INT NOT NULL DEFAULT 0,
    device_token             CHAR(36) DEFAULT NULL UNIQUE,
    tab_switch_count         INT NOT NULL DEFAULT 0,
    copy_count               INT NOT NULL DEFAULT 0,
    right_click_count        INT NOT NULL DEFAULT 0,
    fullscreen_exits         INT NOT NULL DEFAULT 0,
    violation_level          VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (violation_level IN ('none','low','medium','high')),
    is_auto_submitted        BOOLEAN NOT NULL DEFAULT FALSE,
    log_data                 JSONB DEFAULT NULL,
    created_at               TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at               TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_exam_sessions_quiz ON exam_sessions (quiz_id);
CREATE INDEX idx_exam_sessions_student ON exam_sessions (student_id);

-- 22. EXAM_SESSION_EVENTS
CREATE TABLE exam_session_events (
    id         BIGSERIAL PRIMARY KEY,
    attempt_id INT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    event_type VARCHAR(40) NOT NULL,
    event_time TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata   JSONB DEFAULT NULL,
    counted    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_exam_events_attempt_time ON exam_session_events (attempt_id, event_time, id);
CREATE INDEX idx_exam_events_type ON exam_session_events (event_type, event_time);

-- 23. QUESTION_REPORTS
CREATE TABLE question_reports (
    id          SERIAL PRIMARY KEY,
    question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    reported_by INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_type VARCHAR(30) NOT NULL CHECK (report_type IN ('wrong_answer','unclear','typo','duplicate','other')),
    description TEXT DEFAULT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','resolved','dismissed')),
    reviewed_by INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    review_note TEXT DEFAULT NULL,
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMPTZ DEFAULT NULL
);
CREATE INDEX idx_qr_question ON question_reports (question_id);
CREATE INDEX idx_qr_status ON question_reports (status);

-- 24. BOOKMARKS
CREATE TABLE bookmarks (
    id         SERIAL PRIMARY KEY,
    user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_id    INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_quiz_bookmark UNIQUE (user_id, quiz_id)
);

-- 25. NOTIFICATIONS
CREATE TABLE notifications (
    id         SERIAL PRIMARY KEY,
    user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(255) NOT NULL,
    message    TEXT NOT NULL,
    type       VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (type IN ('info','success','warning','error','quiz','system')),
    link       VARCHAR(500) DEFAULT NULL,
    is_read    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notif_user ON notifications (user_id);
CREATE INDEX idx_notif_read ON notifications (user_id, is_read);
CREATE INDEX idx_notif_read_created ON notifications (is_read, created_at);

-- 26. ACTIVITY_LOGS
CREATE TABLE activity_logs (
    id          SERIAL PRIMARY KEY,
    user_id     INT DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    action      VARCHAR(100) NOT NULL,
    target_type VARCHAR(50) DEFAULT NULL,
    target_id   INT DEFAULT NULL,
    details     JSONB DEFAULT NULL,
    ip_address  VARCHAR(45) DEFAULT NULL,
    user_agent  VARCHAR(500) DEFAULT NULL,
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_al_user ON activity_logs (user_id);
CREATE INDEX idx_al_action ON activity_logs (action);
CREATE INDEX idx_al_created ON activity_logs (created_at);

-- 27. AI_QUESTION_GENERATIONS
CREATE TABLE ai_question_generations (
    id              SERIAL PRIMARY KEY,
    teacher_id      INT NOT NULL,
    category_id     INT NULL,
    topic           VARCHAR(255),
    difficulty      VARCHAR(20),
    question_count  INT,
    provider        VARCHAR(50),
    model           VARCHAR(100),
    input_length    INT,
    generated_count INT,
    status          VARCHAR(20) DEFAULT 'success' CHECK (status IN ('success','fallback','failed')),
    error_message   TEXT NULL,
    created_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_aiq_teacher ON ai_question_generations (teacher_id);
CREATE INDEX idx_aiq_category ON ai_question_generations (category_id);
CREATE INDEX idx_aiq_created ON ai_question_generations (created_at);

-- 28. AI_FEEDBACKS
CREATE TABLE ai_feedbacks (
    id              SERIAL PRIMARY KEY,
    user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attempt_id      INT DEFAULT NULL REFERENCES quiz_attempts(id) ON DELETE SET NULL,
    feedback_type   VARCHAR(30) NOT NULL CHECK (feedback_type IN ('attempt_analysis','learning_path','question_review')),
    summary         TEXT DEFAULT NULL,
    strengths       JSONB DEFAULT NULL,
    weaknesses      JSONB DEFAULT NULL,
    recommendations JSONB DEFAULT NULL,
    raw_response    JSONB DEFAULT NULL,
    created_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ai_user ON ai_feedbacks (user_id);
CREATE INDEX idx_ai_attempt ON ai_feedbacks (attempt_id);

-- 29. SUBSCRIPTION_PLANS
CREATE TABLE subscription_plans (
    id                          SERIAL PRIMARY KEY,
    code                        VARCHAR(50) NOT NULL UNIQUE,
    name                        VARCHAR(100) NOT NULL,
    description                 TEXT NULL,
    price_monthly               DECIMAL(12,2) NOT NULL DEFAULT 0,
    ai_credits_per_month        INT NOT NULL,
    max_ai_questions_per_request INT NOT NULL,
    max_quizzes                 INT NULL,
    max_questions               INT NULL,
    max_public_practice_quizzes INT NULL,
    can_export_reports          BOOLEAN NOT NULL DEFAULT FALSE,
    can_use_advanced_anticheat  BOOLEAN NOT NULL DEFAULT FALSE,
    can_manage_organization     BOOLEAN NOT NULL DEFAULT FALSE,
    is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at                  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_subscription_plans_active ON subscription_plans (is_active);
CREATE INDEX idx_subscription_plans_code ON subscription_plans (code);

-- 30. USER_SUBSCRIPTIONS
CREATE TABLE user_subscriptions (
    id         SERIAL PRIMARY KEY,
    user_id    INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    plan_id    INT NOT NULL REFERENCES subscription_plans(id),
    status     VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','cancelled')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_user_subscriptions_plan ON user_subscriptions (plan_id);
CREATE INDEX idx_user_subscriptions_status ON user_subscriptions (status);

-- 31. AI_CREDIT_BALANCES
CREATE TABLE ai_credit_balances (
    id                       SERIAL PRIMARY KEY,
    user_id                  INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    monthly_quota            INT NOT NULL,
    monthly_remaining_credits INT NOT NULL DEFAULT 0,
    bonus_credits            INT NOT NULL DEFAULT 0,
    remaining_credits        INT NOT NULL,
    used_credits             INT NOT NULL DEFAULT 0,
    period_start             TIMESTAMPTZ NOT NULL,
    period_end               TIMESTAMPTZ NOT NULL,
    last_reset_at            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at               TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at               TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_ai_credit_remaining_nonnegative CHECK (remaining_credits >= 0),
    CONSTRAINT chk_ai_credit_bonus_nonnegative CHECK (bonus_credits >= 0),
    CONSTRAINT chk_ai_credit_monthly_remaining_nonnegative CHECK (monthly_remaining_credits >= 0)
);
CREATE INDEX idx_ai_credit_period ON ai_credit_balances (period_start, period_end);

-- 32. AI_CREDIT_TRANSACTIONS
CREATE TABLE ai_credit_transactions (
    id             SERIAL PRIMARY KEY,
    user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type           VARCHAR(20) NOT NULL CHECK (type IN ('grant','consume','refund','adjustment')),
    amount         INT NOT NULL,
    balance_after  INT NOT NULL,
    reason         VARCHAR(255) NULL,
    reference_type VARCHAR(100) NULL,
    reference_id   INT NULL,
    metadata       JSONB NULL,
    created_at     TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ai_credit_tx_user ON ai_credit_transactions (user_id);
CREATE INDEX idx_ai_credit_tx_type ON ai_credit_transactions (type);
CREATE INDEX idx_ai_credit_tx_reference ON ai_credit_transactions (reference_type, reference_id);
CREATE INDEX idx_ai_credit_tx_created ON ai_credit_transactions (created_at);

-- 33. AI_CREDIT_RESERVATIONS
CREATE TABLE ai_credit_reservations (
    id                BIGSERIAL PRIMARY KEY,
    reservation_token CHAR(36) NOT NULL UNIQUE,
    user_id           INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount            INT NOT NULL,
    monthly_reserved  INT NOT NULL DEFAULT 0,
    bonus_reserved    INT NOT NULL DEFAULT 0,
    status            VARCHAR(20) NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','settled','refunded')),
    reference_type    VARCHAR(100) DEFAULT NULL,
    reference_id      INT DEFAULT NULL,
    metadata          JSONB DEFAULT NULL,
    expires_at        TIMESTAMPTZ NOT NULL,
    settled_at        TIMESTAMPTZ DEFAULT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_ai_credit_reservation_amount CHECK (
        amount > 0
        AND monthly_reserved >= 0
        AND bonus_reserved >= 0
        AND monthly_reserved + bonus_reserved = amount
    )
);
CREATE INDEX idx_ai_credit_reservation_user_status ON ai_credit_reservations (user_id, status, expires_at);

-- 34. PAYMENT_TRANSACTIONS (ZaloPay)
CREATE TABLE payment_transactions (
    id                      SERIAL PRIMARY KEY,
    user_id                 INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id                 INT NOT NULL REFERENCES subscription_plans(id),
    provider                VARCHAR(50) NOT NULL DEFAULT 'zalopay',
    amount                  DECIMAL(12,2) NOT NULL,
    currency                VARCHAR(10) NOT NULL DEFAULT 'VND',
    status                  VARCHAR(30) NOT NULL DEFAULT 'pending',
    order_id                VARCHAR(100) NOT NULL UNIQUE,
    request_id              VARCHAR(100) NULL,
    provider_transaction_id VARCHAR(100) NULL,
    payment_url             TEXT NULL,
    redirect_url            TEXT NULL,
    callback_url            TEXT NULL,
    raw_request             TEXT NULL,
    raw_response            TEXT NULL,
    raw_callback            TEXT NULL,
    paid_at                 TIMESTAMPTZ NULL,
    created_at              TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_payment_transactions_user ON payment_transactions (user_id);
CREATE INDEX idx_payment_transactions_plan ON payment_transactions (plan_id);
CREATE INDEX idx_payment_transactions_status ON payment_transactions (status);
CREATE INDEX idx_payment_transactions_order ON payment_transactions (order_id);
CREATE INDEX idx_payment_transactions_provider_tx ON payment_transactions (provider_transaction_id);
CREATE INDEX idx_payment_status_created ON payment_transactions (status, created_at);

-- 35. ADMIN_TWO_FACTOR
CREATE TABLE admin_two_factor (
    user_id           INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret_ciphertext TEXT NOT NULL,
    enabled_at        TIMESTAMPTZ DEFAULT NULL,
    last_used_counter BIGINT DEFAULT NULL,
    created_at        TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 36. SMART_REVIEW_CARDS
CREATE TABLE smart_review_cards (
    id                   SERIAL PRIMARY KEY,
    user_id              INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    original_question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    repetitions          SMALLINT NOT NULL DEFAULT 0,
    interval_days        SMALLINT NOT NULL DEFAULT 1,
    ease_factor          DECIMAL(4,2) NOT NULL DEFAULT 2.50,
    due_at               TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_answer_correct  BOOLEAN DEFAULT NULL,
    last_reviewed_at     TIMESTAMPTZ DEFAULT NULL,
    created_at           TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_smart_review_user_question UNIQUE (user_id, original_question_id)
);
CREATE INDEX idx_smart_review_due ON smart_review_cards (user_id, due_at);

-- 37. SCHEMA_MIGRATIONS
CREATE TABLE IF NOT EXISTS schema_migrations (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(255) NOT NULL UNIQUE,
    checksum     CHAR(64) NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'baselined')),
    execution_ms INT NULL,
    applied_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- SEED DATA
-- ============================================================

-- 1. Core Users (admin, teacher, student)
INSERT INTO users (name, email, password, role, status, email_verified_at) VALUES
('Administrator', 'admin@quizzonline.vn', '$2a$10$MoOC8451VV/iYL7czyz4k.9tXIBmysIwXwm/nSfhHMDJTguXR5yKi', 'admin', 'active', CURRENT_TIMESTAMP),
('GV Trần Minh', 'minh@university.edu.vn', '$2a$10$kUGmdhLE6ectdhq.HzBigOQMYez/UsSEuisUtRMKaXDGqDKJCJbnm', 'teacher', 'active', CURRENT_TIMESTAMP),
('Lê Ngọc Ánh', 'student@ezquizzz.vn', '$2a$10$mfuH6aOm5r9B9QDGwwcuruKyQvRoiZwNtrBIBZkviy8C9VL4H6TOK', 'student', 'active', NULL);

-- 2. Profiles
INSERT INTO teacher_profiles (user_id)
SELECT id FROM users WHERE email = 'minh@university.edu.vn';

INSERT INTO student_profiles (user_id, phone, school, major, bio, join_date)
SELECT id, '0905123456', 'ĐH Kiến trúc Đà Nẵng', 'Công nghệ thông tin', 'Học viên luyện tập bài kiểm tra nền tảng.', '2025-09-15'
FROM users WHERE email = 'student@ezquizzz.vn';

-- 3. Categories
INSERT INTO quiz_categories (slug, name, color, icon, sort_order) VALUES
('math',    'Toán học',   '#f59e0b', '📐', 1),
('tech',    'Công nghệ',  '#0891b2', '💻', 2),
('english', 'Tiếng Anh',  '#16a34a', '🌍', 3),
('science', 'Khoa học',   '#7c3aed', '🔬', 4),
('history', 'Lịch sử',    '#dc2626', '📜', 5);

-- 4. Subscription Plans
INSERT INTO subscription_plans
    (code, name, description, price_monthly, ai_credits_per_month, max_ai_questions_per_request,
     max_quizzes, max_questions, max_public_practice_quizzes,
     can_export_reports, can_use_advanced_anticheat, can_manage_organization, is_active)
VALUES
    ('free', 'Free', 'Gói mặc định miễn phí cho giảng viên mới bắt đầu với AI credits cơ bản.', 0, 10, 5, 10, 100, 3, FALSE, FALSE, FALSE, TRUE),
    ('teacher_pro', 'Teacher Pro', 'Gói nâng cao cho giảng viên cần sinh nhiều câu hỏi AI hơn mỗi tháng.', 120000, 300, 20, 100, 1000, 20, TRUE, FALSE, FALSE, TRUE),
    ('organization', 'Organization', 'Gói dành cho tổ chức, trung tâm và nhóm giảng viên quy mô lớn.', 400000, 2000, 50, NULL, NULL, NULL, TRUE, TRUE, TRUE, TRUE);

-- 5. User Subscriptions & Credits
INSERT INTO user_subscriptions (user_id, plan_id, status, started_at, expires_at)
SELECT u.id, p.id, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '1 month'
FROM users u, subscription_plans p
WHERE u.email = 'minh@university.edu.vn' AND p.code = 'free';

INSERT INTO ai_credit_balances (user_id, monthly_quota, monthly_remaining_credits, bonus_credits, remaining_credits, used_credits, period_start, period_end)
SELECT u.id, 10, 10, 0, 10, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '1 month'
FROM users u
WHERE u.email = 'minh@university.edu.vn';

-- 6. Quizzes
INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by)
SELECT 'Kiểm tra Toán Đại số', 'Ôn tập phương trình, bất phương trình và biến đổi đại số.', c.id, 'medium', 10, 30, 60, 'published', '#f59e0b', u.id
FROM quiz_categories c, users u WHERE c.slug = 'math' AND u.email = 'minh@university.edu.vn';

INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by)
SELECT 'Lập trình JavaScript Cơ bản', 'Kiểm tra biến, hàm, mảng, object, Promise và ES6.', c.id, 'easy', 10, 25, 70, 'published', '#0891b2', u.id
FROM quiz_categories c, users u WHERE c.slug = 'tech' AND u.email = 'minh@university.edu.vn';

INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by)
SELECT 'Ngữ pháp Tiếng Anh TOEIC', 'Luyện ngữ pháp TOEIC: thì, câu bị động, mệnh đề quan hệ.', c.id, 'hard', 10, 20, 50, 'published', '#16a34a', u.id
FROM quiz_categories c, users u WHERE c.slug = 'english' AND u.email = 'minh@university.edu.vn';

INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by)
SELECT 'Vật lý Cơ học Newton', 'Lực, chuyển động, công, năng lượng và ba định luật Newton.', c.id, 'medium', 10, 35, 60, 'published', '#7c3aed', u.id
FROM quiz_categories c, users u WHERE c.slug = 'science' AND u.email = 'minh@university.edu.vn';

INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by)
SELECT 'Lịch sử Việt Nam Hiện đại', 'Các mốc sự kiện quan trọng từ thế kỷ 20 đến nay.', c.id, 'easy', 10, 20, 70, 'published', '#dc2626', u.id
FROM quiz_categories c, users u WHERE c.slug = 'history' AND u.email = 'minh@university.edu.vn';

INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by)
SELECT 'Cơ sở dữ liệu SQL', 'SELECT, JOIN, GROUP BY, subquery và index.', c.id, 'hard', 10, 35, 65, 'published', '#0f766e', u.id
FROM quiz_categories c, users u WHERE c.slug = 'tech' AND u.email = 'minh@university.edu.vn';

-- 7. Quiz Settings
INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts)
SELECT id, FALSE, FALSE, TRUE, 0 FROM quizzes WHERE title = 'Kiểm tra Toán Đại số';

INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts)
SELECT id, TRUE, TRUE, TRUE, 0 FROM quizzes WHERE title = 'Lập trình JavaScript Cơ bản';

INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts)
SELECT id, TRUE, TRUE, TRUE, 3 FROM quizzes WHERE title = 'Ngữ pháp Tiếng Anh TOEIC';

INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts)
SELECT id, FALSE, FALSE, TRUE, 0 FROM quizzes WHERE title = 'Vật lý Cơ học Newton';

INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts)
SELECT id, FALSE, FALSE, TRUE, 0 FROM quizzes WHERE title = 'Lịch sử Việt Nam Hiện đại';

INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts)
SELECT id, TRUE, TRUE, TRUE, 5 FROM quizzes WHERE title = 'Cơ sở dữ liệu SQL';

-- 8. Questions & Options via CTE
-- Question 1: Math
WITH q1 AS (
    INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
    SELECT 'Nghiệm của phương trình x + 5 = 9 là gì?', c.id, 'Đại số', 'easy', 'x = 9 - 5 = 4.', u.id
    FROM quiz_categories c, users u WHERE c.slug = 'math' AND u.email = 'minh@university.edu.vn'
    RETURNING id
),
opt1 AS (
    INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
    SELECT id, '2', FALSE, 1 FROM q1 UNION ALL
    SELECT id, '3', FALSE, 2 FROM q1 UNION ALL
    SELECT id, '4', TRUE,  3 FROM q1 UNION ALL
    SELECT id, '5', FALSE, 4 FROM q1
)
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
SELECT qz.id, q1.id, 1, 10.00
FROM quizzes qz, q1 WHERE qz.title = 'Kiểm tra Toán Đại số';

-- Question 2: JS
WITH q2 AS (
    INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
    SELECT 'Từ khóa nào khai báo hằng số trong JavaScript?', c.id, 'Variables', 'easy', 'const tạo binding không thể gán lại.', u.id
    FROM quiz_categories c, users u WHERE c.slug = 'tech' AND u.email = 'minh@university.edu.vn'
    RETURNING id
),
opt2 AS (
    INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
    SELECT id, 'var', FALSE, 1 FROM q2 UNION ALL
    SELECT id, 'let', FALSE, 2 FROM q2 UNION ALL
    SELECT id, 'const', TRUE, 3 FROM q2 UNION ALL
    SELECT id, 'static', FALSE, 4 FROM q2
)
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
SELECT qz.id, q2.id, 1, 10.00
FROM quizzes qz, q2 WHERE qz.title = 'Lập trình JavaScript Cơ bản';

-- Question 3: JS Promise
WITH q3 AS (
    INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
    SELECT 'Promise dùng để xử lý điều gì?', c.id, 'Async', 'easy', 'Promise biểu diễn kết quả tác vụ bất đồng bộ.', u.id
    FROM quiz_categories c, users u WHERE c.slug = 'tech' AND u.email = 'minh@university.edu.vn'
    RETURNING id
),
opt3 AS (
    INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
    SELECT id, 'CSS layout', FALSE, 1 FROM q3 UNION ALL
    SELECT id, 'Bất đồng bộ', TRUE, 2 FROM q3 UNION ALL
    SELECT id, 'Database index', FALSE, 3 FROM q3 UNION ALL
    SELECT id, 'HTML semantic', FALSE, 4 FROM q3
)
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
SELECT qz.id, q3.id, 2, 10.00
FROM quizzes qz, q3 WHERE qz.title = 'Lập trình JavaScript Cơ bản';

-- Question 4: English TOEIC
WITH q4 AS (
    INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
    SELECT 'Câu nào là thì hiện tại hoàn thành?', c.id, 'Tenses', 'medium', 'Have/has + V3 là cấu trúc hiện tại hoàn thành.', u.id
    FROM quiz_categories c, users u WHERE c.slug = 'english' AND u.email = 'minh@university.edu.vn'
    RETURNING id
),
opt4 AS (
    INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
    SELECT id, 'I go to school.', FALSE, 1 FROM q4 UNION ALL
    SELECT id, 'I have finished my work.', TRUE, 2 FROM q4 UNION ALL
    SELECT id, 'I went home.', FALSE, 3 FROM q4 UNION ALL
    SELECT id, 'I am reading.', FALSE, 4 FROM q4
)
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
SELECT qz.id, q4.id, 1, 10.00
FROM quizzes qz, q4 WHERE qz.title = 'Ngữ pháp Tiếng Anh TOEIC';

-- Question 5: SQL
WITH q5 AS (
    INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
    SELECT 'Lệnh SQL nào lọc nhóm sau GROUP BY?', c.id, 'SQL', 'medium', 'HAVING lọc dữ liệu sau khi nhóm.', u.id
    FROM quiz_categories c, users u WHERE c.slug = 'tech' AND u.email = 'minh@university.edu.vn'
    RETURNING id
),
opt5 AS (
    INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
    SELECT id, 'WHERE', FALSE, 1 FROM q5 UNION ALL
    SELECT id, 'ORDER BY', FALSE, 2 FROM q5 UNION ALL
    SELECT id, 'HAVING', TRUE, 3 FROM q5 UNION ALL
    SELECT id, 'LIMIT', FALSE, 4 FROM q5
)
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
SELECT qz.id, q5.id, 1, 10.00
FROM quizzes qz, q5 WHERE qz.title = 'Cơ sở dữ liệu SQL';

-- Question 6: History
WITH q6 AS (
    INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
    SELECT 'Ngày Quốc khánh Việt Nam là ngày nào?', c.id, 'Lịch sử VN', 'easy', '02/09/1945 Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập.', u.id
    FROM quiz_categories c, users u WHERE c.slug = 'history' AND u.email = 'minh@university.edu.vn'
    RETURNING id
),
opt6 AS (
    INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
    SELECT id, '30/04', FALSE, 1 FROM q6 UNION ALL
    SELECT id, '02/09', TRUE, 2 FROM q6 UNION ALL
    SELECT id, '01/05', FALSE, 3 FROM q6 UNION ALL
    SELECT id, '19/08', FALSE, 4 FROM q6
)
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
SELECT qz.id, q6.id, 1, 10.00
FROM quizzes qz, q6 WHERE qz.title = 'Lịch sử Việt Nam Hiện đại';

-- 9. Sample Attempts
INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result)
SELECT u.id, qz.id, '2026-02-25 19:50:00+07', '2026-02-25 20:10:00+07', 90, 10, 9, 1212, 'submitted', 'passed'
FROM users u, quizzes qz WHERE u.email = 'student@ezquizzz.vn' AND qz.title = 'Lập trình JavaScript Cơ bản';

INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result)
SELECT u.id, qz.id, '2026-02-23 19:20:00+07', '2026-02-23 19:40:00+07', 80, 10, 8, 1125, 'submitted', 'passed'
FROM users u, quizzes qz WHERE u.email = 'student@ezquizzz.vn' AND qz.title = 'Kiểm tra Toán Đại số';

INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result)
SELECT u.id, qz.id, '2026-02-22 20:45:00+07', '2026-02-22 21:05:00+07', 60, 10, 6, 1050, 'submitted', 'passed'
FROM users u, quizzes qz WHERE u.email = 'student@ezquizzz.vn' AND qz.title = 'Ngữ pháp Tiếng Anh TOEIC';

INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result)
SELECT u.id, qz.id, '2026-02-20 18:00:00+07', '2026-02-20 18:25:00+07', 50, 10, 5, 1800, 'submitted', 'failed'
FROM users u, quizzes qz WHERE u.email = 'student@ezquizzz.vn' AND qz.title = 'Vật lý Cơ học Newton';

INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result)
SELECT u.id, qz.id, '2026-02-18 19:45:00+07', '2026-02-18 20:00:00+07', 70, 10, 7, 920, 'submitted', 'passed'
FROM users u, quizzes qz WHERE u.email = 'student@ezquizzz.vn' AND qz.title = 'Lịch sử Việt Nam Hiện đại';

INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result)
SELECT u.id, qz.id, '2026-02-15 16:20:00+07', '2026-02-15 16:45:00+07', 40, 10, 4, 1680, 'submitted', 'failed'
FROM users u, quizzes qz WHERE u.email = 'student@ezquizzz.vn' AND qz.title = 'Cơ sở dữ liệu SQL';

-- 10. Schema Migrations Ledger Seed
INSERT INTO schema_migrations (name, checksum, status, execution_ms) VALUES
('migrate_category_scope.sql', 'snapshot', 'baselined', 0),
('migrate_quiz_security.sql', 'snapshot', 'baselined', 0),
('migrate_anticheat_report.sql', 'snapshot', 'baselined', 0),
('migrate_ai_question_generator.sql', 'snapshot', 'baselined', 0),
('migrate_quiz_access_portal.sql', 'snapshot', 'baselined', 0),
('migrate_quiz_result_visibility.sql', 'snapshot', 'baselined', 0),
('migrate_teacher_subscription_ai_credits.sql', 'migration', 'applied', 10),
('migrate_zalopay_subscription_payment.sql', 'migration', 'applied', 10),
('migrate_google_auth_passwords.sql', 'snapshot', 'baselined', 0),
('migrate_auth_sessions.sql', 'snapshot', 'baselined', 0),
('migrate_quiz_community_contributions.sql', 'snapshot', 'baselined', 0),
('migrate_community_quiz_rewards.sql', 'snapshot', 'baselined', 0),
('migrate_subscription_entitlements.sql', 'migration', 'applied', 10),
('migrate_community_quiz_reviews_versions.sql', 'snapshot', 'baselined', 0),
('migrate_attempt_answer_snapshots.sql', 'snapshot', 'baselined', 0),
('migrate_persist_attempt_shuffle_order.sql', 'snapshot', 'baselined', 0),
('migrate_quiz_attempt_immutable_snapshot.sql', 'snapshot', 'baselined', 0),
('migrate_attempt_state_machine.sql', 'snapshot', 'baselined', 0),
('migrate_remove_teacher_verification_institution.sql', 'snapshot', 'baselined', 0),
('migrate_hash_password_reset_token.sql', 'migration', 'applied', 10),
('migrate_exam_anticheat_enforcement.sql', 'migration', 'applied', 10),
('migrate_data_lifecycle_integrity.sql', 'migration', 'applied', 10),
('migrate_ops_maintenance_indexes.sql', 'migration', 'applied', 10),
('migrate_feat_platform_capabilities.sql', 'migration', 'applied', 10),
('migrate_clo_outcomes.sql', 'migration', 'applied', 10)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 11. CLO & OUTCOMES MODULE TABLES
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS component_clo_allocations (
    component_id INT NOT NULL REFERENCES assessment_components(id) ON DELETE CASCADE,
    clo_id       INT NOT NULL REFERENCES course_clos(id) ON DELETE CASCADE,
    percent      DECIMAL(5,2) NOT NULL CHECK (percent > 0 AND percent <= 100),
    PRIMARY KEY (component_id, clo_id)
);
CREATE INDEX IF NOT EXISTS idx_component_clo_alloc_clo ON component_clo_allocations (clo_id);

CREATE TABLE IF NOT EXISTS question_clos (
    question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    clo_id      INT NOT NULL REFERENCES course_clos(id) ON DELETE CASCADE,
    weight      DECIMAL(5,2) NOT NULL DEFAULT 100.00 CHECK (weight > 0 AND weight <= 100),
    PRIMARY KEY (question_id, clo_id)
);
CREATE INDEX IF NOT EXISTS idx_question_clos_clo ON question_clos (clo_id);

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

