-- ============================================================
-- Migration: Education Institution Directory
-- Safe to run more than once on an existing database.
-- ============================================================

SET NAMES utf8mb4;
SET @schema_name = DATABASE();

CREATE TABLE IF NOT EXISTS education_institutions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  short_name VARCHAR(100) NULL,
  institution_code VARCHAR(50) NULL,
  type ENUM('university', 'college', 'academy', 'institute', 'other') DEFAULT 'university',
  province VARCHAR(100) NULL,
  website VARCHAR(255) NULL,
  email_domain VARCHAR(255) NULL,
  status ENUM('active', 'inactive', 'pending', 'rejected') DEFAULT 'active',
  source VARCHAR(255) NULL,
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'short_name'), 'ALTER TABLE education_institutions ADD COLUMN short_name VARCHAR(100) NULL AFTER name', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'institution_code'), 'ALTER TABLE education_institutions ADD COLUMN institution_code VARCHAR(50) NULL AFTER short_name', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'type'), 'ALTER TABLE education_institutions ADD COLUMN type ENUM(''university'', ''college'', ''academy'', ''institute'', ''other'') DEFAULT ''university'' AFTER institution_code', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'province'), 'ALTER TABLE education_institutions ADD COLUMN province VARCHAR(100) NULL AFTER type', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'website'), 'ALTER TABLE education_institutions ADD COLUMN website VARCHAR(255) NULL AFTER province', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'email_domain'), 'ALTER TABLE education_institutions ADD COLUMN email_domain VARCHAR(255) NULL AFTER website', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'status'), 'ALTER TABLE education_institutions MODIFY status ENUM(''active'', ''inactive'', ''pending'', ''rejected'') DEFAULT ''active''', 'ALTER TABLE education_institutions ADD COLUMN status ENUM(''active'', ''inactive'', ''pending'', ''rejected'') DEFAULT ''active'' AFTER email_domain'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'source'), 'ALTER TABLE education_institutions ADD COLUMN source VARCHAR(255) NULL AFTER status', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'suggested_by_name'), 'ALTER TABLE education_institutions ADD COLUMN suggested_by_name VARCHAR(255) NULL AFTER source', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'suggested_by_email'), 'ALTER TABLE education_institutions ADD COLUMN suggested_by_email VARCHAR(255) NULL AFTER suggested_by_name', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND COLUMN_NAME = 'admin_note'), 'ALTER TABLE education_institutions ADD COLUMN admin_note TEXT NULL AFTER suggested_by_email', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND INDEX_NAME = 'uq_education_institutions_name') AND (SELECT COUNT(*) = COUNT(DISTINCT name) FROM education_institutions), 'ALTER TABLE education_institutions ADD UNIQUE KEY uq_education_institutions_name (name)', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'education_institutions' AND INDEX_NAME = 'idx_education_domain'), 'ALTER TABLE education_institutions ADD INDEX idx_education_domain (email_domain)', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests') AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_id'), 'ALTER TABLE teacher_requests ADD COLUMN institution_id INT NULL', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests') AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_name_snapshot'), 'ALTER TABLE teacher_requests ADD COLUMN institution_name_snapshot VARCHAR(255) NULL', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests') AND NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND COLUMN_NAME = 'institution_domain_snapshot'), 'ALTER TABLE teacher_requests ADD COLUMN institution_domain_snapshot VARCHAR(255) NULL', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests') AND NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'teacher_requests' AND INDEX_NAME = 'idx_tr_institution_id'), 'ALTER TABLE teacher_requests ADD INDEX idx_tr_institution_id (institution_id)', 'DO 0'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
