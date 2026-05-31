-- ============================================================
-- Migration: Teacher Verification Workflow
-- Safe to run more than once on an existing database.
-- This file avoids stored procedures for better XAMPP/MariaDB compatibility.
-- ============================================================

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

CREATE TABLE IF NOT EXISTS teacher_email_verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  code VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tev_email (email),
  INDEX idx_tev_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS institution_domains (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institution_name VARCHAR(255) NOT NULL,
  domain VARCHAR(255) NOT NULL UNIQUE,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_institution_domains_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'work_email'),
    'ALTER TABLE teacher_requests ADD COLUMN work_email VARCHAR(255) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'teacher_code'),
    'ALTER TABLE teacher_requests ADD COLUMN teacher_code VARCHAR(100) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'academic_degree'),
    'ALTER TABLE teacher_requests ADD COLUMN academic_degree VARCHAR(100) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'position'),
    'ALTER TABLE teacher_requests ADD COLUMN position VARCHAR(100) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'teaching_fields'),
    'ALTER TABLE teacher_requests ADD COLUMN teaching_fields VARCHAR(500) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_domain'),
    'ALTER TABLE teacher_requests ADD COLUMN institution_domain VARCHAR(255) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_id'),
    'ALTER TABLE teacher_requests ADD COLUMN institution_id INT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_name_snapshot'),
    'ALTER TABLE teacher_requests ADD COLUMN institution_name_snapshot VARCHAR(255) NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_domain_snapshot'),
    'ALTER TABLE teacher_requests ADD COLUMN institution_domain_snapshot VARCHAR(255) NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'email_verified'),
    'ALTER TABLE teacher_requests ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'verification_score'),
    'ALTER TABLE teacher_requests ADD COLUMN verification_score INT NOT NULL DEFAULT 0', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'verification_level'),
    'ALTER TABLE teacher_requests ADD COLUMN verification_level ENUM(''high'',''medium'',''low'') NOT NULL DEFAULT ''low''', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'public_profile_url'),
    'ALTER TABLE teacher_requests ADD COLUMN public_profile_url VARCHAR(500) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'evidence_file_url'),
    'ALTER TABLE teacher_requests ADD COLUMN evidence_file_url VARCHAR(500) DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'commitment_accepted'),
    'ALTER TABLE teacher_requests ADD COLUMN commitment_accepted BOOLEAN NOT NULL DEFAULT FALSE', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'admin_note'),
    'ALTER TABLE teacher_requests ADD COLUMN admin_note TEXT DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'created_at'),
    'ALTER TABLE teacher_requests ADD COLUMN created_at TIMESTAMP NULL DEFAULT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'updated_at'),
    'ALTER TABLE teacher_requests ADD COLUMN updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'status'),
    'ALTER TABLE teacher_requests MODIFY status ENUM(''pending'',''under_review'',''need_more_info'',''approved'',''rejected'') NOT NULL DEFAULT ''pending''', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests'),
    'UPDATE teacher_requests SET work_email = email WHERE (work_email IS NULL OR work_email = '''') AND email IS NOT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests'),
    'UPDATE teacher_requests SET academic_degree = title WHERE (academic_degree IS NULL OR academic_degree = '''') AND title IS NOT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests'),
    'UPDATE teacher_requests SET position = title WHERE (position IS NULL OR position = '''') AND title IS NOT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests'),
    'UPDATE teacher_requests SET teacher_code = employee_id WHERE (teacher_code IS NULL OR teacher_code = '''') AND employee_id IS NOT NULL', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests'),
    'UPDATE teacher_requests SET institution_domain = SUBSTRING_INDEX(work_email, ''@'', -1) WHERE (institution_domain IS NULL OR institution_domain = '''') AND work_email LIKE ''%@%''', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests'),
    'UPDATE teacher_requests SET created_at = COALESCE(created_at, submitted_at, NOW()), updated_at = COALESCE(updated_at, reviewed_at, submitted_at, NOW()), admin_note = COALESCE(admin_note, review_note)', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND INDEX_NAME = 'idx_tr_work_email'),
    'ALTER TABLE teacher_requests ADD INDEX idx_tr_work_email (work_email)', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND INDEX_NAME = 'idx_tr_verification_level'),
    'ALTER TABLE teacher_requests ADD INDEX idx_tr_verification_level (verification_level)', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests')
    AND NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND INDEX_NAME = 'idx_tr_institution_id'),
    'ALTER TABLE teacher_requests ADD INDEX idx_tr_institution_id (institution_id)', 'DO 0')
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

INSERT INTO institution_domains (institution_name, domain, status) VALUES
  ('Đại học Bách khoa Hà Nội', 'hust.edu.vn', 'active'),
  ('Đại học Bách khoa Đà Nẵng', 'dut.udn.vn', 'active'),
  ('Đại học Việt - Hàn', 'vku.udn.vn', 'active'),
  ('Đại học Công nghệ Thông tin', 'uit.edu.vn', 'active'),
  ('Học viện Công nghệ Bưu chính Viễn thông', 'ptit.edu.vn', 'active'),
  ('Đại học Sư phạm Kỹ thuật TP.HCM', 'hcmute.edu.vn', 'active'),
  ('Đại học Sư phạm Đà Nẵng', 'ued.udn.vn', 'active'),
  ('Đại học Ngoại ngữ Đà Nẵng', 'ufl.udn.vn', 'active')
ON DUPLICATE KEY UPDATE
  institution_name = VALUES(institution_name),
  status = VALUES(status);
