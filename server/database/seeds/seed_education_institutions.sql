-- EZQuizzz - Seed d? li?u m?u c? s? gi?o d?c Vi?t Nam
-- Safe to run more than once. Does not delete existing data.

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


INSERT INTO education_institutions
(name, short_name, institution_code, type, province, website, email_domain, status, source)
VALUES
('Đại học Quốc gia Hà Nội', 'VNU', NULL, 'university', 'Hà Nội', 'https://www.vnu.edu.vn', 'vnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Công nghệ - Đại học Quốc gia Hà Nội', 'UET', NULL, 'university', 'Hà Nội', 'https://uet.vnu.edu.vn', 'vnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Khoa học Tự nhiên - Đại học Quốc gia Hà Nội', 'HUS', NULL, 'university', 'Hà Nội', 'https://hus.vnu.edu.vn', 'vnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Khoa học Xã hội và Nhân văn - Đại học Quốc gia Hà Nội', 'USSH', NULL, 'university', 'Hà Nội', 'https://ussh.vnu.edu.vn', 'vnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Ngoại ngữ - Đại học Quốc gia Hà Nội', 'ULIS', NULL, 'university', 'Hà Nội', 'https://ulis.vnu.edu.vn', 'vnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kinh tế - Đại học Quốc gia Hà Nội', 'UEB', NULL, 'university', 'Hà Nội', 'https://ueb.vnu.edu.vn', 'vnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Đại học Quốc gia Thành phố Hồ Chí Minh', 'VNUHCM', NULL, 'university', 'TP. Hồ Chí Minh', 'https://vnuhcm.edu.vn', 'vnuhcm.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Bách khoa - Đại học Quốc gia TP.HCM', 'HCMUT', NULL, 'university', 'TP. Hồ Chí Minh', 'https://hcmut.edu.vn', 'hcmut.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Công nghệ Thông tin - Đại học Quốc gia TP.HCM', 'UIT', NULL, 'university', 'TP. Hồ Chí Minh', 'https://www.uit.edu.vn', 'uit.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Khoa học Tự nhiên - Đại học Quốc gia TP.HCM', 'HCMUS', NULL, 'university', 'TP. Hồ Chí Minh', 'https://hcmus.edu.vn', 'hcmus.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Khoa học Xã hội và Nhân văn - Đại học Quốc gia TP.HCM', 'USSH VNUHCM', NULL, 'university', 'TP. Hồ Chí Minh', 'https://hcmussh.edu.vn', 'hcmussh.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kinh tế - Luật - Đại học Quốc gia TP.HCM', 'UEL', NULL, 'university', 'TP. Hồ Chí Minh', 'https://uel.edu.vn', 'uel.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Đại học Đà Nẵng', 'UDN', NULL, 'university', 'Đà Nẵng', 'https://www.udn.vn', 'udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Bách khoa - Đại học Đà Nẵng', 'DUT', NULL, 'university', 'Đà Nẵng', 'https://dut.udn.vn', 'dut.udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Sư phạm - Đại học Đà Nẵng', 'UED', NULL, 'university', 'Đà Nẵng', 'https://ued.udn.vn', 'ued.udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kinh tế - Đại học Đà Nẵng', 'DUE', NULL, 'university', 'Đà Nẵng', 'https://due.udn.vn', 'due.udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Ngoại ngữ - Đại học Đà Nẵng', 'UFLS', NULL, 'university', 'Đà Nẵng', 'https://ufl.udn.vn', 'ufl.udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Sư phạm Kỹ thuật - Đại học Đà Nẵng', 'UTE UDN', NULL, 'university', 'Đà Nẵng', 'https://ute.udn.vn', 'ute.udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Công nghệ Thông tin và Truyền thông Việt - Hàn - Đại học Đà Nẵng', 'VKU', NULL, 'university', 'Đà Nẵng', 'https://vku.udn.vn', 'vku.udn.vn', 'active', 'Seed mẫu cho đồ án'),
('Đại học Huế', 'HUEUNI', NULL, 'university', 'Thừa Thiên Huế', 'https://hueuni.edu.vn', 'hueuni.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Khoa học - Đại học Huế', 'HUSC', NULL, 'university', 'Thừa Thiên Huế', 'https://husc.hueuni.edu.vn', 'hueuni.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Sư phạm - Đại học Huế', 'HUCE', NULL, 'university', 'Thừa Thiên Huế', 'https://dhsphue.edu.vn', 'dhsphue.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Y Dược - Đại học Huế', 'HUMP', NULL, 'university', 'Thừa Thiên Huế', 'https://huemed-univ.edu.vn', 'huemed-univ.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kinh tế - Đại học Huế', 'HCE', NULL, 'university', 'Thừa Thiên Huế', 'https://hce.edu.vn', 'hce.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Đại học Thái Nguyên', 'TNU', NULL, 'university', 'Thái Nguyên', 'https://tnu.edu.vn', 'tnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Công nghệ Thông tin và Truyền thông - Đại học Thái Nguyên', 'ICTU', NULL, 'university', 'Thái Nguyên', 'https://ictu.edu.vn', 'ictu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kỹ thuật Công nghiệp - Đại học Thái Nguyên', 'TNUT', NULL, 'university', 'Thái Nguyên', 'https://tnut.edu.vn', 'tnut.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Sư phạm - Đại học Thái Nguyên', 'TNUE', NULL, 'university', 'Thái Nguyên', 'https://tnue.edu.vn', 'tnue.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Bách khoa Hà Nội', 'HUST', NULL, 'university', 'Hà Nội', 'https://www.hust.edu.vn', 'hust.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Học viện Công nghệ Bưu chính Viễn thông', 'PTIT', NULL, 'academy', 'Hà Nội', 'https://ptit.edu.vn', 'ptit.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Học viện Kỹ thuật Quân sự', 'MTA', NULL, 'academy', 'Hà Nội', 'https://mta.edu.vn', 'mta.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Học viện Ngân hàng', 'BA', NULL, 'academy', 'Hà Nội', 'https://hvnh.edu.vn', 'hvnh.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Học viện Tài chính', 'AOF', NULL, 'academy', 'Hà Nội', 'https://hvtc.edu.vn', 'hvtc.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Học viện Nông nghiệp Việt Nam', 'VNUA', NULL, 'academy', 'Hà Nội', 'https://vnua.edu.vn', 'vnua.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kinh tế Quốc dân', 'NEU', NULL, 'university', 'Hà Nội', 'https://www.neu.edu.vn', 'neu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Ngoại thương', 'FTU', NULL, 'university', 'Hà Nội', 'https://ftu.edu.vn', 'ftu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Thương mại', 'TMU', NULL, 'university', 'Hà Nội', 'https://tmu.edu.vn', 'tmu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Xây dựng Hà Nội', 'HUCE', NULL, 'university', 'Hà Nội', 'https://huce.edu.vn', 'huce.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Giao thông Vận tải', 'UTC', NULL, 'university', 'Hà Nội', 'https://utc.edu.vn', 'utc.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Mỏ - Địa chất', 'HUMG', NULL, 'university', 'Hà Nội', 'https://humg.edu.vn', 'humg.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Công nghiệp Hà Nội', 'HAUI', NULL, 'university', 'Hà Nội', 'https://www.haui.edu.vn', 'haui.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Điện lực', 'EPU', NULL, 'university', 'Hà Nội', 'https://epu.edu.vn', 'epu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Phenikaa', 'Phenikaa', NULL, 'university', 'Hà Nội', 'https://phenikaa-uni.edu.vn', 'phenikaa-uni.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học FPT', 'FPTU', NULL, 'university', 'Hà Nội', 'https://daihoc.fpt.edu.vn', 'fe.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học RMIT Việt Nam', 'RMIT Vietnam', NULL, 'university', 'TP. Hồ Chí Minh', 'https://www.rmit.edu.vn', 'rmit.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Tôn Đức Thắng', 'TDTU', NULL, 'university', 'TP. Hồ Chí Minh', 'https://tdtu.edu.vn', 'tdtu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Sư phạm Kỹ thuật TP.HCM', 'HCMUTE', NULL, 'university', 'TP. Hồ Chí Minh', 'https://hcmute.edu.vn', 'hcmute.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Công nghiệp TP.HCM', 'IUH', NULL, 'university', 'TP. Hồ Chí Minh', 'https://iuh.edu.vn', 'iuh.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Mở TP.HCM', 'OU', NULL, 'university', 'TP. Hồ Chí Minh', 'https://ou.edu.vn', 'ou.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Ngân hàng TP.HCM', 'HUB', NULL, 'university', 'TP. Hồ Chí Minh', 'https://hub.edu.vn', 'hub.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kinh tế TP.HCM', 'UEH', NULL, 'university', 'TP. Hồ Chí Minh', 'https://ueh.edu.vn', 'ueh.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Nông Lâm TP.HCM', 'NLU', NULL, 'university', 'TP. Hồ Chí Minh', 'https://hcmuaf.edu.vn', 'hcmuaf.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Y Dược TP.HCM', 'UMP', NULL, 'university', 'TP. Hồ Chí Minh', 'https://ump.edu.vn', 'ump.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Cần Thơ', 'CTU', NULL, 'university', 'Cần Thơ', 'https://ctu.edu.vn', 'ctu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học An Giang - Đại học Quốc gia TP.HCM', 'AGU', NULL, 'university', 'An Giang', 'https://agu.edu.vn', 'agu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Nha Trang', 'NTU', NULL, 'university', 'Khánh Hòa', 'https://ntu.edu.vn', 'ntu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Quy Nhơn', 'QNU', NULL, 'university', 'Bình Định', 'https://qnu.edu.vn', 'qnu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Đà Lạt', 'DLU', NULL, 'university', 'Lâm Đồng', 'https://dlu.edu.vn', 'dlu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Tây Nguyên', 'TNU Tây Nguyên', NULL, 'university', 'Đắk Lắk', 'https://ttn.edu.vn', 'ttn.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Vinh', 'VINHUNI', NULL, 'university', 'Nghệ An', 'https://vinhuni.edu.vn', 'vinhuni.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Hồng Đức', 'HDU', NULL, 'university', 'Thanh Hóa', 'https://hdu.edu.vn', 'hdu.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Hải Phòng', 'HPU', NULL, 'university', 'Hải Phòng', 'https://dhhp.edu.vn', 'dhhp.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Hàng hải Việt Nam', 'VMU', NULL, 'university', 'Hải Phòng', 'https://vimaru.edu.vn', 'vimaru.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Duy Tân', 'DTU', NULL, 'university', 'Đà Nẵng', 'https://duytan.edu.vn', 'duytan.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Đông Á', 'UDA', NULL, 'university', 'Đà Nẵng', 'https://donga.edu.vn', 'donga.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Đại học Kiến trúc Đà Nẵng', 'DAU', NULL, 'university', 'Đà Nẵng', 'https://dau.edu.vn', 'dau.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Cao đẳng FPT Polytechnic', 'FPT Polytechnic', NULL, 'college', 'Toàn quốc', 'https://caodang.fpt.edu.vn', 'fpt.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Cao đẳng Công nghệ Thủ Đức', 'TDC', NULL, 'college', 'TP. Hồ Chí Minh', 'https://tdc.edu.vn', 'tdc.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Cao đẳng Kỹ thuật Cao Thắng', 'CKTC', NULL, 'college', 'TP. Hồ Chí Minh', 'https://caothang.edu.vn', 'caothang.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Cao đẳng Công nghệ thông tin TP.HCM', 'ITC', NULL, 'college', 'TP. Hồ Chí Minh', 'https://itc.edu.vn', 'itc.edu.vn', 'active', 'Seed mẫu cho đồ án'),
('Trường Cao đẳng Kinh tế - Kế hoạch Đà Nẵng', 'CEP', NULL, 'college', 'Đà Nẵng', 'https://cep.edu.vn', 'cep.edu.vn', 'active', 'Seed mẫu cho đồ án')
ON DUPLICATE KEY UPDATE
  short_name = VALUES(short_name),
  institution_code = VALUES(institution_code),
  type = VALUES(type),
  province = VALUES(province),
  website = VALUES(website),
  email_domain = VALUES(email_domain),
  status = VALUES(status),
  source = VALUES(source),
  updated_at = CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS institution_domains (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institution_name VARCHAR(255) NOT NULL,
  domain VARCHAR(255) NOT NULL UNIQUE,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO institution_domains (institution_name, domain, status)
SELECT name, email_domain, 'active'
FROM education_institutions
WHERE email_domain IS NOT NULL AND email_domain <> '' AND status = 'active'
ON DUPLICATE KEY UPDATE
  institution_name = VALUES(institution_name),
  status = VALUES(status);
