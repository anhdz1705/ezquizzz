-- ============================================================
-- EZQuiz Database Schema v2.1
-- DROP & CREATE — English ENUMs — 21 Tables
-- ============================================================

DROP DATABASE IF EXISTS ezquizz;
CREATE DATABASE ezquizz DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ezquizz;

-- 1. USERS
CREATE TABLE users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password      VARCHAR(255) DEFAULT NULL,
    role          ENUM('admin','teacher','student') NOT NULL DEFAULT 'student',
    status        ENUM('active','locked','inactive') NOT NULL DEFAULT 'active',
    avatar        VARCHAR(500) DEFAULT NULL,
    provider      ENUM('local','google') NOT NULL DEFAULT 'local',
    google_id     VARCHAR(100) DEFAULT NULL,
    token_version INT NOT NULL DEFAULT 0,
    reset_token        VARCHAR(255) DEFAULT NULL,
    reset_token_expiry DATETIME DEFAULT NULL,
    last_login_at DATETIME DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_email (email),
    INDEX idx_users_role (role),
    INDEX idx_users_status (status),
    UNIQUE KEY uq_users_google_id (google_id)
) ENGINE=InnoDB;

-- 2. STUDENT_PROFILES
CREATE TABLE student_profiles (
    user_id    INT PRIMARY KEY,
    phone      VARCHAR(20) DEFAULT NULL,
    school     VARCHAR(255) DEFAULT NULL,
    major      VARCHAR(255) DEFAULT NULL,
    bio        TEXT DEFAULT NULL,
    join_date  DATE DEFAULT NULL,
    avatar_url VARCHAR(500) DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2A. AUTH SESSIONS
CREATE TABLE auth_sessions (
    id                 CHAR(36) PRIMARY KEY,
    user_id            INT NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL,
    token_version      INT NOT NULL DEFAULT 0,
    user_agent         VARCHAR(255) DEFAULT NULL,
    ip_address         VARCHAR(64) DEFAULT NULL,
    expires_at         DATETIME NOT NULL,
    revoked_at         DATETIME DEFAULT NULL,
    last_used_at       DATETIME DEFAULT NULL,
    created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_auth_sessions_refresh_hash (refresh_token_hash),
    INDEX idx_auth_sessions_user (user_id),
    INDEX idx_auth_sessions_expires (expires_at),
    INDEX idx_auth_sessions_revoked (revoked_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. TEACHER_PROFILES
CREATE TABLE teacher_profiles (
    user_id        INT PRIMARY KEY,
    phone          VARCHAR(20) DEFAULT NULL,
    institution    VARCHAR(255) DEFAULT NULL,
    department     VARCHAR(255) DEFAULT NULL,
    title          VARCHAR(255) DEFAULT NULL,
    employee_id    VARCHAR(100) DEFAULT NULL,
    bio            TEXT DEFAULT NULL,
    specialization VARCHAR(255) DEFAULT NULL,
    avatar_url     VARCHAR(500) DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. TEACHER_REQUESTS
CREATE TABLE teacher_requests (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    user_id             INT DEFAULT NULL,
    full_name           VARCHAR(255) NOT NULL,
    email               VARCHAR(255) NOT NULL,
    work_email          VARCHAR(255) DEFAULT NULL,
    phone               VARCHAR(20) DEFAULT NULL,
    institution         VARCHAR(255) NOT NULL,
    institution_id      INT DEFAULT NULL,
    institution_name_snapshot VARCHAR(255) DEFAULT NULL,
    institution_domain_snapshot VARCHAR(255) DEFAULT NULL,
    department          VARCHAR(255) NOT NULL,
    title               VARCHAR(255) NOT NULL,
    academic_degree     VARCHAR(100) DEFAULT NULL,
    position            VARCHAR(100) DEFAULT NULL,
    teaching_fields     VARCHAR(500) DEFAULT NULL,
    employee_id         VARCHAR(100) DEFAULT NULL,
    teacher_code        VARCHAR(100) DEFAULT NULL,
    institution_domain  VARCHAR(255) DEFAULT NULL,
    email_verified      BOOLEAN NOT NULL DEFAULT FALSE,
    verification_score  INT NOT NULL DEFAULT 0,
    verification_level  ENUM('high','medium','low') NOT NULL DEFAULT 'low',
    public_profile_url  VARCHAR(500) DEFAULT NULL,
    evidence_file_url   VARCHAR(500) DEFAULT NULL,
    reason              TEXT DEFAULT NULL,
    commitment_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    status              ENUM('pending','under_review','need_more_info','approved','rejected') NOT NULL DEFAULT 'pending',
    review_note         TEXT DEFAULT NULL,
    admin_note          TEXT DEFAULT NULL,
    reviewed_by         INT DEFAULT NULL,
    submitted_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at         TIMESTAMP NULL DEFAULT NULL,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tr_status (status),
    INDEX idx_tr_email (email),
    INDEX idx_tr_work_email (work_email),
    INDEX idx_tr_institution_id (institution_id),
    INDEX idx_tr_verification_level (verification_level),
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 5. TEACHER_EMAIL_VERIFICATIONS
CREATE TABLE teacher_email_verifications (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    email      VARCHAR(255) NOT NULL,
    code       VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    verified   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tev_email (email),
    INDEX idx_tev_expires (expires_at)
) ENGINE=InnoDB;

-- 6. INSTITUTION_DOMAINS
CREATE TABLE institution_domains (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    institution_name VARCHAR(255) NOT NULL,
    domain           VARCHAR(255) NOT NULL UNIQUE,
    status           ENUM('active','inactive') NOT NULL DEFAULT 'active',
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_institution_domains_status (status)
) ENGINE=InnoDB;

-- 7. EDUCATION_INSTITUTIONS
CREATE TABLE education_institutions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    short_name VARCHAR(100),
    institution_code VARCHAR(50),
    type ENUM('university', 'college', 'academy', 'institute', 'other') DEFAULT 'university',
    province VARCHAR(100),
    website VARCHAR(255),
    email_domain VARCHAR(255) NULL,
    status ENUM('active', 'inactive', 'pending', 'rejected') DEFAULT 'active',
    source VARCHAR(255),
    suggested_by_name VARCHAR(255) NULL,
    suggested_by_email VARCHAR(255) NULL,
    admin_note TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_education_institutions_name (name),
    INDEX idx_education_status (status),
    INDEX idx_education_type (type),
    INDEX idx_education_province (province),
    INDEX idx_education_domain (email_domain)
) ENGINE=InnoDB;

-- 8. CONTACT_MESSAGES
CREATE TABLE contact_messages (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    full_name    VARCHAR(255) NOT NULL,
    email        VARCHAR(255) NOT NULL,
    phone        VARCHAR(20) DEFAULT NULL,
    organization VARCHAR(255) DEFAULT NULL,
    role         VARCHAR(100) DEFAULT NULL,
    subject      VARCHAR(255) NOT NULL,
    message      TEXT NOT NULL,
    status       ENUM('new','in_progress','resolved','archived') NOT NULL DEFAULT 'new',
    source       VARCHAR(50) NOT NULL DEFAULT 'website',
    ip_address   VARCHAR(45) DEFAULT NULL,
    user_agent   VARCHAR(500) DEFAULT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_contact_email (email),
    INDEX idx_contact_status (status),
    INDEX idx_contact_created (created_at)
) ENGINE=InnoDB;

-- 6. QUIZ_CATEGORIES
CREATE TABLE quiz_categories (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    slug        VARCHAR(50) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    description TEXT DEFAULT NULL,
    icon        VARCHAR(50) DEFAULT NULL,
    color       VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    scope       ENUM('system','teacher') NOT NULL DEFAULT 'system',
    created_by  INT DEFAULT NULL,
    parent_id   INT DEFAULT NULL,
    sort_order  INT NOT NULL DEFAULT 0,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cat_slug (slug),
    INDEX idx_cat_scope (scope, created_by),
    INDEX idx_cat_parent (parent_id),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (parent_id) REFERENCES quiz_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. QUESTIONS
CREATE TABLE questions (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    content      TEXT NOT NULL,
    category_id  INT NOT NULL,
    topic        VARCHAR(255) DEFAULT NULL,
    difficulty   ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
    explanation  TEXT DEFAULT NULL,
    status       ENUM('active','inactive','reported') NOT NULL DEFAULT 'active',
    created_by   INT DEFAULT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_q_category (category_id),
    INDEX idx_q_difficulty (difficulty),
    INDEX idx_q_created_by (created_by),
    INDEX idx_q_status (status),
    FOREIGN KEY (category_id) REFERENCES quiz_categories(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 8. QUESTION_OPTIONS
CREATE TABLE question_options (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    question_id  INT NOT NULL,
    option_text  VARCHAR(1000) NOT NULL,
    is_correct   BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order   TINYINT NOT NULL DEFAULT 0,
    INDEX idx_qo_question (question_id),
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. QUIZZES
CREATE TABLE quizzes (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    title           VARCHAR(255) NOT NULL,
    description     TEXT DEFAULT NULL,
    category_id     INT NOT NULL,
    difficulty      ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
    question_count  INT NOT NULL DEFAULT 10,
    duration        INT NOT NULL DEFAULT 20 COMMENT 'phut',
    passing_score   INT NOT NULL DEFAULT 60 COMMENT '0-100 %',
    status          ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
    accent          VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    join_code       VARCHAR(20) UNIQUE DEFAULT NULL,
    join_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
    join_expires_at DATETIME DEFAULT NULL,
    access_type     VARCHAR(20) NOT NULL DEFAULT 'private',
    quiz_type       VARCHAR(20) NOT NULL DEFAULT 'exam',
    community_status ENUM('none','pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'none',
    community_submission_note TEXT DEFAULT NULL,
    community_admin_note TEXT DEFAULT NULL,
    community_submitted_at DATETIME DEFAULT NULL,
    community_reviewed_at DATETIME DEFAULT NULL,
    community_reviewed_by INT DEFAULT NULL,
    community_reward_credits INT NOT NULL DEFAULT 0,
    community_reward_granted_at DATETIME DEFAULT NULL,
    community_version INT NOT NULL DEFAULT 1,
    created_by      INT DEFAULT NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_quiz_category (category_id),
    INDEX idx_quiz_status (status),
    INDEX idx_quiz_access (quiz_type, access_type, status),
    INDEX idx_quiz_community_status (community_status, community_submitted_at),
    INDEX idx_quiz_created_by (created_by),
    FOREIGN KEY (category_id) REFERENCES quiz_categories(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (community_reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 10. QUIZ_QUESTIONS (many-to-many)
CREATE TABLE quiz_questions (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id      INT NOT NULL,
    question_id  INT NOT NULL,
    order_number INT NOT NULL DEFAULT 0,
    score        DECIMAL(5,2) NOT NULL DEFAULT 1.00,
    UNIQUE KEY uq_quiz_question (quiz_id, question_id),
    INDEX idx_qq_quiz (quiz_id),
    INDEX idx_qq_question (question_id),
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. QUIZ_SETTINGS
CREATE TABLE quiz_settings (
    quiz_id            INT PRIMARY KEY,
    open_at            DATETIME DEFAULT NULL,
    close_at           DATETIME DEFAULT NULL,
    max_attempts       INT NOT NULL DEFAULT 0 COMMENT '0 = unlimited',
    shuffle_questions  BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_options    BOOLEAN NOT NULL DEFAULT FALSE,
    show_result_after  ENUM('immediately','after_close','never') NOT NULL DEFAULT 'immediately',
    show_explanation   BOOLEAN NOT NULL DEFAULT TRUE,
    anti_cheat_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    max_tab_switches   INT NOT NULL DEFAULT 5,
    fullscreen_mode    BOOLEAN NOT NULL DEFAULT FALSE,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. QUIZ_PARTICIPANTS
CREATE TABLE quiz_participants (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id    INT NOT NULL,
    student_id INT NOT NULL,
    joined_by  ENUM('code','link','qr','assigned') DEFAULT 'code',
    status     ENUM('joined','in_progress','submitted') DEFAULT 'joined',
    joined_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_student_quiz (quiz_id, student_id),
    INDEX idx_qp_student (student_id),
    INDEX idx_qp_quiz (quiz_id),
    INDEX idx_qp_status (status),
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. QUIZ_ATTEMPTS
CREATE TABLE quiz_attempts (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    user_id            INT NOT NULL,
    quiz_id            INT NOT NULL,
    quiz_version       INT NOT NULL DEFAULT 1,
    started_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at       DATETIME DEFAULT NULL,
    score              DECIMAL(5,2) DEFAULT NULL COMMENT '0-100 %',
    total_questions    INT NOT NULL DEFAULT 0,
    correct_answers    INT NOT NULL DEFAULT 0,
    time_taken_seconds INT DEFAULT NULL,
    status             ENUM('in_progress','submitted','expired','invalidated') NOT NULL DEFAULT 'in_progress',
    result             ENUM('passed','failed') DEFAULT NULL,
    submission_reason  VARCHAR(40) DEFAULT NULL,
    expired_at         DATETIME DEFAULT NULL,
    expiration_reason  VARCHAR(255) DEFAULT NULL,
    invalidated_at     DATETIME DEFAULT NULL,
    invalidated_by     INT DEFAULT NULL,
    invalidation_reason VARCHAR(500) DEFAULT NULL,
    INDEX idx_qa_user (user_id),
    INDEX idx_qa_quiz (quiz_id),
    INDEX idx_qa_status (status),
    INDEX idx_qa_user_quiz (user_id, quiz_id),
    INDEX idx_qa_quiz_version_status (quiz_id, quiz_version, status),
    INDEX idx_qa_quiz_user_version (quiz_id, user_id, quiz_version),
    INDEX idx_qa_invalidated_by (invalidated_by),
    CONSTRAINT chk_qa_submitted_at
        CHECK (status <> 'submitted' OR submitted_at IS NOT NULL),
    CONSTRAINT chk_qa_invalidation_metadata
        CHECK (
            status <> 'invalidated'
            OR (
                invalidated_at IS NOT NULL
                AND CHAR_LENGTH(TRIM(COALESCE(invalidation_reason, ''))) > 0
            )
        ),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_qa_invalidated_by
        FOREIGN KEY (invalidated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13A. ATTEMPT_CONFIG_SNAPSHOTS
CREATE TABLE attempt_config_snapshots (
    attempt_id           INT PRIMARY KEY,
    quiz_title           VARCHAR(255) NOT NULL,
    quiz_type            VARCHAR(20) NOT NULL DEFAULT 'exam',
    access_type          VARCHAR(20) NOT NULL DEFAULT 'private',
    community_status     VARCHAR(20) NOT NULL DEFAULT 'none',
    duration_minutes     INT NOT NULL DEFAULT 0,
    passing_score        INT NOT NULL DEFAULT 60,
    show_result_after    ENUM('immediately','after_close','never') NOT NULL DEFAULT 'immediately',
    show_explanation     BOOLEAN NOT NULL DEFAULT TRUE,
    close_at             DATETIME DEFAULT NULL,
    shuffle_questions    BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_options      BOOLEAN NOT NULL DEFAULT FALSE,
    scoring_policy       VARCHAR(40) NOT NULL DEFAULT 'equal_weight_percent',
    anti_cheat_enabled   BOOLEAN NOT NULL DEFAULT FALSE,
    max_tab_switches     INT NOT NULL DEFAULT 5,
    fullscreen_mode      BOOLEAN NOT NULL DEFAULT FALSE,
    owner_user_id        INT DEFAULT NULL,
    snapshot_source      ENUM('captured_at_start','legacy_current_backfill') NOT NULL DEFAULT 'captured_at_start',
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13B. ATTEMPT_QUESTION_SNAPSHOTS
CREATE TABLE attempt_question_snapshots (
    id                   INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id           INT NOT NULL,
    question_id          INT NOT NULL COMMENT 'legacy original id; trace only',
    original_question_id INT NOT NULL,
    question_text        TEXT NOT NULL,
    question_type        VARCHAR(30) NOT NULL DEFAULT 'single_choice',
    difficulty           ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
    explanation          TEXT DEFAULT NULL,
    points               DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    question_order       INT NOT NULL DEFAULT 0 COMMENT 'legacy display order',
    display_order        INT NOT NULL DEFAULT 0,
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_attempt_snapshot_question (attempt_id, question_id),
    UNIQUE KEY uq_attempt_snapshot_original_question (attempt_id, original_question_id),
    INDEX idx_attempt_snapshot_order (attempt_id, question_order),
    INDEX idx_attempt_snapshot_display_order (attempt_id, display_order),
    INDEX idx_attempt_snapshot_question (question_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13C. ATTEMPT_OPTION_SNAPSHOTS
CREATE TABLE attempt_option_snapshots (
    id                           INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id                   INT NOT NULL,
    question_id                  INT NOT NULL COMMENT 'legacy original id; trace only',
    option_id                    INT NOT NULL COMMENT 'legacy original id; trace only',
    attempt_question_snapshot_id INT NOT NULL,
    original_question_id         INT NOT NULL,
    original_option_id           INT NOT NULL,
    option_text                  VARCHAR(1000) NOT NULL,
    is_correct                   BOOLEAN NOT NULL DEFAULT FALSE,
    option_order                 TINYINT NOT NULL DEFAULT 0 COMMENT 'legacy display order',
    display_order                TINYINT NOT NULL DEFAULT 0,
    created_at                   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_attempt_option_snapshot (attempt_id, option_id),
    UNIQUE KEY uq_attempt_snapshot_original_option (attempt_question_snapshot_id, original_option_id),
    INDEX idx_attempt_option_snapshot_question (attempt_id, question_id),
    INDEX idx_attempt_option_snapshot_order (attempt_id, question_id, option_order),
    INDEX idx_attempt_option_snapshot_display_order (attempt_question_snapshot_id, display_order),
    INDEX idx_attempt_option_snapshot_option (option_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (attempt_question_snapshot_id) REFERENCES attempt_question_snapshots(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13D. COMMUNITY QUIZ REVIEWS
CREATE TABLE community_quiz_reviews (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id             INT NOT NULL,
    student_id          INT NOT NULL,
    quiz_version        INT NOT NULL,
    verified_attempt_id INT DEFAULT NULL,
    rating              TINYINT UNSIGNED NOT NULL,
    comment             VARCHAR(1000) DEFAULT NULL,
    status              ENUM('visible','hidden') NOT NULL DEFAULT 'visible',
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_community_review_student_version (quiz_id, student_id, quiz_version),
    INDEX idx_community_reviews_quiz_version (quiz_id, quiz_version, status, updated_at),
    INDEX idx_community_reviews_student (student_id, updated_at),
    CONSTRAINT chk_community_review_rating CHECK (rating BETWEEN 1 AND 5),
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (verified_attempt_id) REFERENCES quiz_attempts(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13D. POPULAR COMMUNITY QUIZ VERSION SNAPSHOTS
CREATE TABLE quiz_versions (
    id                       INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id                  INT NOT NULL,
    version_number           INT NOT NULL,
    snapshot                 JSON NOT NULL,
    review_count_at_snapshot INT NOT NULL DEFAULT 0,
    created_by               INT DEFAULT NULL,
    created_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_quiz_version (quiz_id, version_number),
    INDEX idx_quiz_versions_created (quiz_id, created_at),
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 14. ATTEMPT_ANSWERS
CREATE TABLE attempt_answers (
    id                           INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id                   INT NOT NULL,
    question_id                  INT NOT NULL COMMENT 'legacy original id; trace only',
    selected_option_id           INT DEFAULT NULL COMMENT 'legacy original id; trace only',
    attempt_question_snapshot_id INT NOT NULL,
    selected_option_snapshot_id  INT DEFAULT NULL,
    is_correct                   BOOLEAN DEFAULT NULL,
    is_flagged                   BOOLEAN NOT NULL DEFAULT FALSE,
    answered_at                  DATETIME DEFAULT NULL,
    UNIQUE KEY uq_attempt_question (attempt_id, question_id),
    UNIQUE KEY uq_attempt_snapshot_answer (attempt_id, attempt_question_snapshot_id),
    INDEX idx_aa_attempt (attempt_id),
    INDEX idx_aa_question (question_id),
    INDEX idx_aa_snapshot_question (attempt_question_snapshot_id),
    INDEX idx_aa_snapshot_option (selected_option_snapshot_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    FOREIGN KEY (attempt_question_snapshot_id) REFERENCES attempt_question_snapshots(id) ON DELETE CASCADE,
    FOREIGN KEY (selected_option_snapshot_id) REFERENCES attempt_option_snapshots(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 15. EXAM_SESSIONS (anti-cheat)
CREATE TABLE exam_sessions (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id        INT NOT NULL UNIQUE,
    quiz_id           INT DEFAULT NULL,
    student_id        INT DEFAULT NULL,
    tab_switch_count  INT NOT NULL DEFAULT 0,
    copy_count        INT NOT NULL DEFAULT 0,
    right_click_count INT NOT NULL DEFAULT 0,
    fullscreen_exits  INT NOT NULL DEFAULT 0,
    violation_level   ENUM('none','low','medium','high') NOT NULL DEFAULT 'none',
    is_auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
    log_data          JSON DEFAULT NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_exam_sessions_quiz (quiz_id),
    INDEX idx_exam_sessions_student (student_id),
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. QUESTION_REPORTS
CREATE TABLE question_reports (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    question_id   INT NOT NULL,
    reported_by   INT NOT NULL,
    report_type   ENUM('wrong_answer','unclear','typo','duplicate','other') NOT NULL,
    description   TEXT DEFAULT NULL,
    status        ENUM('pending','reviewed','resolved','dismissed') NOT NULL DEFAULT 'pending',
    reviewed_by   INT DEFAULT NULL,
    review_note   TEXT DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at   TIMESTAMP NULL DEFAULT NULL,
    INDEX idx_qr_question (question_id),
    INDEX idx_qr_status (status),
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
    FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 16. BOOKMARKS
CREATE TABLE bookmarks (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    quiz_id    INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_quiz_bookmark (user_id, quiz_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 17. NOTIFICATIONS
CREATE TABLE notifications (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL,
    title       VARCHAR(255) NOT NULL,
    message     TEXT NOT NULL,
    type        ENUM('info','success','warning','error','quiz','system') NOT NULL DEFAULT 'info',
    link        VARCHAR(500) DEFAULT NULL,
    is_read     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_user (user_id),
    INDEX idx_notif_read (user_id, is_read),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 18. ACTIVITY_LOGS
CREATE TABLE activity_logs (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT DEFAULT NULL,
    action       VARCHAR(100) NOT NULL,
    target_type  VARCHAR(50) DEFAULT NULL,
    target_id    INT DEFAULT NULL,
    details      JSON DEFAULT NULL,
    ip_address   VARCHAR(45) DEFAULT NULL,
    user_agent   VARCHAR(500) DEFAULT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_al_user (user_id),
    INDEX idx_al_action (action),
    INDEX idx_al_created (created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 19. AI_QUESTION_GENERATIONS
CREATE TABLE ai_question_generations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL,
    category_id INT NULL,
    topic VARCHAR(255),
    difficulty VARCHAR(20),
    question_count INT,
    provider VARCHAR(50),
    model VARCHAR(100),
    input_length INT,
    generated_count INT,
    status ENUM('success', 'fallback', 'failed') DEFAULT 'success',
    error_message TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_aiq_teacher (teacher_id),
    INDEX idx_aiq_category (category_id),
    INDEX idx_aiq_created (created_at)
) ENGINE=InnoDB;

-- 20. AI_FEEDBACKS
CREATE TABLE ai_feedbacks (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    user_id          INT NOT NULL,
    attempt_id       INT DEFAULT NULL,
    feedback_type    ENUM('attempt_analysis','learning_path','question_review') NOT NULL,
    summary          TEXT DEFAULT NULL,
    strengths        JSON DEFAULT NULL,
    weaknesses       JSON DEFAULT NULL,
    recommendations  JSON DEFAULT NULL,
    raw_response     JSON DEFAULT NULL,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ai_user (user_id),
    INDEX idx_ai_attempt (attempt_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- SEED DATA
-- ============================================================

-- Accounts: admin@quizzonline.vn/admin123, minh@university.edu.vn/teacher123, student@ezquizzz.vn/student123
INSERT INTO users (name, email, password, role, status) VALUES
('Administrator', 'admin@quizzonline.vn', '$2a$10$MoOC8451VV/iYL7czyz4k.9tXIBmysIwXwm/nSfhHMDJTguXR5yKi', 'admin', 'active'),
('GV Trần Minh', 'minh@university.edu.vn', '$2a$10$kUGmdhLE6ectdhq.HzBigOQMYez/UsSEuisUtRMKaXDGqDKJCJbnm', 'teacher', 'active'),
('Lê Ngọc Ánh', 'student@ezquizzz.vn', '$2a$10$mfuH6aOm5r9B9QDGwwcuruKyQvRoiZwNtrBIBZkviy8C9VL4H6TOK', 'student', 'active');

INSERT INTO teacher_profiles (user_id, institution, department, title) VALUES
((SELECT id FROM users WHERE email='minh@university.edu.vn'), 'ĐH Kiến trúc Đà Nẵng', 'Khoa CNTT', 'Giảng viên');

INSERT INTO institution_domains (institution_name, domain, status) VALUES
('Đại học Bách khoa Hà Nội', 'hust.edu.vn', 'active'),
('Đại học Bách khoa Đà Nẵng', 'dut.udn.vn', 'active'),
('Đại học Việt - Hàn', 'vku.udn.vn', 'active'),
('Đại học Công nghệ Thông tin', 'uit.edu.vn', 'active'),
('Học viện Công nghệ Bưu chính Viễn thông', 'ptit.edu.vn', 'active'),
('Đại học Sư phạm Kỹ thuật TP.HCM', 'hcmute.edu.vn', 'active'),
('Đại học Sư phạm Đà Nẵng', 'ued.udn.vn', 'active'),
('Đại học Ngoại ngữ Đà Nẵng', 'ufl.udn.vn', 'active');

INSERT INTO student_profiles (user_id, phone, school, major, bio, join_date) VALUES
((SELECT id FROM users WHERE email='student@ezquizzz.vn'), '0905123456', 'ĐH Kiến trúc Đà Nẵng', 'Công nghệ thông tin', 'Học viên luyện tập bài kiểm tra nền tảng.', '2025-09-15');

INSERT INTO quiz_categories (slug, name, color, icon, sort_order) VALUES
('math','Toán học','#f59e0b','📐',1),
('tech','Công nghệ','#0891b2','💻',2),
('english','Tiếng Anh','#16a34a','🌍',3),
('science','Khoa học','#7c3aed','🔬',4),
('history','Lịch sử','#dc2626','📜',5);

SET @teacher = (SELECT id FROM users WHERE email='minh@university.edu.vn');
SET @cat_math = (SELECT id FROM quiz_categories WHERE slug='math');
SET @cat_tech = (SELECT id FROM quiz_categories WHERE slug='tech');
SET @cat_eng  = (SELECT id FROM quiz_categories WHERE slug='english');
SET @cat_sci  = (SELECT id FROM quiz_categories WHERE slug='science');
SET @cat_his  = (SELECT id FROM quiz_categories WHERE slug='history');

-- Quizzes
INSERT INTO quizzes (title, description, category_id, difficulty, question_count, duration, passing_score, status, accent, created_by) VALUES
('Kiểm tra Toán Đại số', 'Ôn tập phương trình, bất phương trình và biến đổi đại số.', @cat_math, 'medium', 10, 30, 60, 'published', '#f59e0b', @teacher),
('Lập trình JavaScript Cơ bản', 'Kiểm tra biến, hàm, mảng, object, Promise và ES6.', @cat_tech, 'easy', 10, 25, 70, 'published', '#0891b2', @teacher),
('Ngữ pháp Tiếng Anh TOEIC', 'Luyện ngữ pháp TOEIC: thì, câu bị động, mệnh đề quan hệ.', @cat_eng, 'hard', 10, 20, 50, 'published', '#16a34a', @teacher),
('Vật lý Cơ học Newton', 'Lực, chuyển động, công, năng lượng và ba định luật Newton.', @cat_sci, 'medium', 10, 35, 60, 'published', '#7c3aed', @teacher),
('Lịch sử Việt Nam Hiện đại', 'Các mốc sự kiện quan trọng từ thế kỷ 20 đến nay.', @cat_his, 'easy', 10, 20, 70, 'published', '#dc2626', @teacher),
('Cơ sở dữ liệu SQL', 'SELECT, JOIN, GROUP BY, subquery và index.', @cat_tech, 'hard', 10, 35, 65, 'published', '#0f766e', @teacher);

SET @qz_math = (SELECT id FROM quizzes WHERE title='Kiểm tra Toán Đại số');
SET @qz_js   = (SELECT id FROM quizzes WHERE title='Lập trình JavaScript Cơ bản');
SET @qz_eng  = (SELECT id FROM quizzes WHERE title='Ngữ pháp Tiếng Anh TOEIC');
SET @qz_phy  = (SELECT id FROM quizzes WHERE title='Vật lý Cơ học Newton');
SET @qz_his  = (SELECT id FROM quizzes WHERE title='Lịch sử Việt Nam Hiện đại');
SET @qz_sql  = (SELECT id FROM quizzes WHERE title='Cơ sở dữ liệu SQL');

-- Questions + Options
INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES
('Nghiệm của phương trình x + 5 = 9 là gì?', @cat_math, 'Đại số', 'easy', 'x = 9 - 5 = 4.', @teacher);
SET @q = LAST_INSERT_ID();
INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (@q,'2',0,1),(@q,'3',0,2),(@q,'4',1,3),(@q,'5',0,4);
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score) VALUES (@qz_math, @q, 1, 10);

INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES
('Từ khóa nào khai báo hằng số trong JavaScript?', @cat_tech, 'Variables', 'easy', 'const tạo binding không thể gán lại.', @teacher);
SET @q = LAST_INSERT_ID();
INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (@q,'var',0,1),(@q,'let',0,2),(@q,'const',1,3),(@q,'static',0,4);
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score) VALUES (@qz_js, @q, 1, 10);

INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES
('Promise dùng để xử lý điều gì?', @cat_tech, 'Async', 'easy', 'Promise biểu diễn kết quả tác vụ bất đồng bộ.', @teacher);
SET @q = LAST_INSERT_ID();
INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (@q,'CSS layout',0,1),(@q,'Bất đồng bộ',1,2),(@q,'Database index',0,3),(@q,'HTML semantic',0,4);
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score) VALUES (@qz_js, @q, 2, 10);

INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES
('Câu nào là thì hiện tại hoàn thành?', @cat_eng, 'Tenses', 'medium', 'Have/has + V3 là cấu trúc hiện tại hoàn thành.', @teacher);
SET @q = LAST_INSERT_ID();
INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (@q,'I go to school.',0,1),(@q,'I have finished my work.',1,2),(@q,'I went home.',0,3),(@q,'I am reading.',0,4);
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score) VALUES (@qz_eng, @q, 1, 10);

INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES
('Lệnh SQL nào lọc nhóm sau GROUP BY?', @cat_tech, 'SQL', 'medium', 'HAVING lọc dữ liệu sau khi nhóm.', @teacher);
SET @q = LAST_INSERT_ID();
INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (@q,'WHERE',0,1),(@q,'ORDER BY',0,2),(@q,'HAVING',1,3),(@q,'LIMIT',0,4);
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score) VALUES (@qz_sql, @q, 1, 10);

INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES
('Ngày Quốc khánh Việt Nam là ngày nào?', @cat_his, 'Lịch sử VN', 'easy', '02/09/1945 Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập.', @teacher);
SET @q = LAST_INSERT_ID();
INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (@q,'30/04',0,1),(@q,'02/09',1,2),(@q,'01/05',0,3),(@q,'19/08',0,4);
INSERT INTO quiz_questions (quiz_id, question_id, order_number, score) VALUES (@qz_his, @q, 1, 10);

-- Quiz settings
INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, show_explanation, max_attempts) VALUES
(@qz_math, FALSE, FALSE, TRUE, 0),
(@qz_js,   TRUE,  TRUE,  TRUE, 0),
(@qz_eng,  TRUE,  TRUE,  TRUE, 3),
(@qz_phy,  FALSE, FALSE, TRUE, 0),
(@qz_his,  FALSE, FALSE, TRUE, 0),
(@qz_sql,  TRUE,  TRUE,  TRUE, 5);

-- Sample attempts
SET @student = (SELECT id FROM users WHERE email='student@ezquizzz.vn');
INSERT INTO quiz_attempts (user_id, quiz_id, started_at, submitted_at, score, total_questions, correct_answers, time_taken_seconds, status, result) VALUES
(@student, @qz_js,   '2026-02-25 19:50:00', '2026-02-25 20:10:00', 90, 10, 9, 1212, 'submitted', 'passed'),
(@student, @qz_math, '2026-02-23 19:20:00', '2026-02-23 19:40:00', 80, 10, 8, 1125, 'submitted', 'passed'),
(@student, @qz_eng,  '2026-02-22 20:45:00', '2026-02-22 21:05:00', 60, 10, 6, 1050, 'submitted', 'passed'),
(@student, @qz_phy,  '2026-02-20 18:00:00', '2026-02-20 18:25:00', 50, 10, 5, 1800, 'submitted', 'failed'),
(@student, @qz_his,  '2026-02-18 19:45:00', '2026-02-18 20:00:00', 70, 10, 7,  920, 'submitted', 'passed'),
(@student, @qz_sql,  '2026-02-15 16:20:00', '2026-02-15 16:45:00', 40, 10, 4, 1680, 'submitted', 'failed');
