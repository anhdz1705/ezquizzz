-- Database dung chung voi server/.env
CREATE DATABASE IF NOT EXISTS ezquizz DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ezquizz;

-- Tai khoan he thong: Admin, Giang vien, Hoc vien
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'teacher', 'student') NOT NULL DEFAULT 'student',
    avatar VARCHAR(255) DEFAULT NULL,
    provider VARCHAR(50) DEFAULT 'local',
    reset_token VARCHAR(255) DEFAULT NULL,
    reset_token_expiry DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Bo sung cot cho database cu neu da tao truoc do
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar VARCHAR(255) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS provider VARCHAR(50) DEFAULT 'local';
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255) DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expiry DATETIME DEFAULT NULL;

-- Yeu cau dang ky lam giang vien
CREATE TABLE IF NOT EXISTS teacher_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    institution VARCHAR(255) NOT NULL,
    department VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    employee_id VARCHAR(100),
    phone VARCHAR(20),
    reason TEXT,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    review_note TEXT,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS student_profiles (
    user_id INT PRIMARY KEY,
    phone VARCHAR(20) DEFAULT NULL,
    school VARCHAR(255) DEFAULT NULL,
    major VARCHAR(255) DEFAULT NULL,
    bio TEXT DEFAULT NULL,
    join_date DATE DEFAULT NULL,
    avatar_url VARCHAR(500) DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_categories (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quizzes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    difficulty ENUM('Dễ', 'Trung bình', 'Khó') NOT NULL DEFAULT 'Trung bình',
    question_count INT NOT NULL DEFAULT 10,
    duration INT NOT NULL DEFAULT 20,
    passing_score INT NOT NULL DEFAULT 60,
    rating DECIMAL(2, 1) NOT NULL DEFAULT 4.0,
    participants INT NOT NULL DEFAULT 0,
    progress INT NOT NULL DEFAULT 50,
    accent VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    created_by INT NULL,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES quiz_categories(id),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

ALTER TABLE quizzes
    MODIFY difficulty ENUM('Dễ', 'Trung bình', 'Khó') NOT NULL DEFAULT 'Trung bình';

CREATE TABLE IF NOT EXISTS questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    question_text TEXT NOT NULL,
    option_a VARCHAR(500) NOT NULL,
    option_b VARCHAR(500) NOT NULL,
    option_c VARCHAR(500) NOT NULL,
    option_d VARCHAR(500) NOT NULL,
    correct_option ENUM('A', 'B', 'C', 'D') NOT NULL,
    explanation TEXT DEFAULT NULL,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    quiz_id INT NOT NULL,
    score INT NOT NULL,
    total_questions INT NOT NULL,
    correct_answers INT NOT NULL,
    time_taken_seconds INT NOT NULL,
    status ENUM('Đạt', 'Chưa đạt') NOT NULL,
    completed_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

ALTER TABLE quiz_attempts
    MODIFY status ENUM('Đạt', 'Chưa đạt') NOT NULL;

-- Tai khoan mau
-- admin@quizzonline.vn / admin123
INSERT INTO users (name, email, password, role)
VALUES ('Administrator', 'admin@quizzonline.vn', '$2a$10$3s80YvR7P1t5g/V78Y.H.ON6z8E83n/R2L5vX/l8lK.jQ3wGq8Pwe', 'admin')
ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role);

-- minh@university.edu.vn / teacher123
INSERT INTO users (name, email, password, role)
VALUES ('GV Trần Minh', 'minh@university.edu.vn', '$2a$10$w8.b1y5mZ2g/L34Q.k8X/.m3K/1l6Gz/23g/17hK/g/k0/4P3wGqC', 'teacher')
ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role);

-- student@ezquizzz.vn / student123
INSERT INTO users (name, email, password, role)
VALUES ('Lê Ngọc Ánh', 'student@ezquizzz.vn', '$2a$10$J1xgR40GFeG41PcKyCy6zO67TGDfiQ4XYa/6oHN4VJYbj30I49lae', 'student')
ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role);

INSERT INTO student_profiles (user_id, phone, school, major, bio, join_date, avatar_url)
VALUES
    ((SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), '0905123456', 'ĐH Kiến trúc Đà Nẵng', 'Công nghệ thông tin', 'Học viên đang luyện tập các bài kiểm tra nền tảng để chuẩn bị cho kỳ thi cuối kỳ.', '2025-09-15', NULL)
ON DUPLICATE KEY UPDATE
    phone = VALUES(phone),
    school = VALUES(school),
    major = VALUES(major),
    bio = VALUES(bio),
    join_date = VALUES(join_date),
    avatar_url = VALUES(avatar_url);

INSERT INTO quiz_categories (id, name, color, sort_order)
VALUES
    ('math', 'Toán học', '#f59e0b', 1),
    ('tech', 'Công nghệ', '#0891b2', 2),
    ('english', 'Tiếng Anh', '#16a34a', 3),
    ('science', 'Khoa học', '#7c3aed', 4),
    ('history', 'Lịch sử', '#dc2626', 5)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    color = VALUES(color),
    sort_order = VALUES(sort_order);

INSERT INTO quizzes
    (id, category_id, title, description, difficulty, question_count, duration, passing_score, rating, participants, progress, accent, created_by, is_published)
VALUES
    (1, 'math', 'Kiểm tra Toán Đại số', 'Ôn tập phương trình, bất phương trình, hệ phương trình và các dạng biến đổi đại số cơ bản.', 'Trung bình', 10, 30, 60, 4.5, 1234, 68, '#f59e0b', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (2, 'tech', 'Lập trình JavaScript Cơ bản', 'Kiểm tra biến, hàm, mảng, object, Promise và các tính năng ES6 thường dùng.', 'Dễ', 10, 25, 70, 4.8, 2156, 82, '#0891b2', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (3, 'english', 'Ngữ pháp Tiếng Anh TOEIC', 'Luyện các chủ điểm ngữ pháp TOEIC: thì, câu bị động, mệnh đề quan hệ và điều kiện.', 'Khó', 10, 20, 50, 4.3, 3456, 45, '#16a34a', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (4, 'science', 'Vật lý Cơ học Newton', 'Nắm chắc lực, chuyển động, công, năng lượng và ba định luật Newton.', 'Trung bình', 10, 35, 60, 4.2, 890, 52, '#7c3aed', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (5, 'history', 'Lịch sử Việt Nam Hiện đại', 'Tổng hợp các mốc sự kiện quan trọng của Việt Nam từ thế kỷ 20 đến nay.', 'Dễ', 10, 20, 70, 4.6, 765, 74, '#dc2626', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (6, 'tech', 'Mạng máy tính và Internet', 'Kiểm tra OSI, TCP/IP, HTTP, DNS, subnet và các khái niệm bảo mật mạng nền tảng.', 'Khó', 10, 30, 50, 4.1, 1567, 38, '#0f766e', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (7, 'tech', 'React Hooks Thực chiến', 'Luyện useState, useEffect, useMemo, custom hook và cách tối ưu component React.', 'Trung bình', 12, 28, 65, 4.7, 1840, 76, '#2563eb', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (8, 'math', 'Hình học không gian', 'Ôn tập góc, khoảng cách, thể tích và các bài toán không gian thường gặp.', 'Khó', 15, 40, 55, 4.4, 920, 42, '#f59e0b', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (9, 'english', 'Từ vựng TOEIC công sở', 'Kiểm tra từ vựng chủ đề meeting, email, tuyển dụng, du lịch và kinh doanh.', 'Dễ', 20, 18, 70, 4.6, 2740, 88, '#16a34a', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (10, 'science', 'Hóa học Đại cương', 'Tổng quan cấu tạo nguyên tử, liên kết hóa học, mol và phương trình phản ứng.', 'Trung bình', 12, 30, 60, 4.2, 810, 58, '#7c3aed', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (11, 'history', 'Lịch sử thế giới hiện đại', 'Các sự kiện quan trọng thế giới từ sau Chiến tranh thế giới thứ hai đến nay.', 'Trung bình', 14, 24, 60, 4.3, 650, 63, '#dc2626', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (12, 'tech', 'Cơ sở dữ liệu SQL', 'Luyện SELECT, JOIN, GROUP BY, subquery, index và các lỗi truy vấn SQL thường gặp.', 'Khó', 16, 35, 65, 4.9, 1988, 71, '#0f766e', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (13, 'math', 'Xác suất thống kê cơ bản', 'Các khái niệm xác suất, biến ngẫu nhiên, kỳ vọng, phương sai và phân phối.', 'Trung bình', 12, 32, 55, 4.1, 1044, 49, '#f59e0b', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE),
    (14, 'english', 'Nghe hiểu Tiếng Anh B1', 'Luyện nghe hội thoại ngắn, thông báo, lịch trình và các tình huống giao tiếp.', 'Trung bình', 18, 22, 60, 4.5, 2310, 69, '#16a34a', (SELECT id FROM users WHERE email = 'minh@university.edu.vn'), TRUE)
ON DUPLICATE KEY UPDATE
    category_id = VALUES(category_id),
    title = VALUES(title),
    description = VALUES(description),
    difficulty = VALUES(difficulty),
    question_count = VALUES(question_count),
    duration = VALUES(duration),
    passing_score = VALUES(passing_score),
    rating = VALUES(rating),
    participants = VALUES(participants),
    progress = VALUES(progress),
    accent = VALUES(accent),
    created_by = VALUES(created_by),
    is_published = VALUES(is_published);

INSERT INTO questions
    (id, quiz_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
VALUES
    (1, 2, 'Từ khóa nào dùng để khai báo hằng số trong JavaScript?', 'var', 'let', 'const', 'static', 'C', 'const tạo binding không thể gán lại.'),
    (2, 2, 'Promise trong JavaScript thường dùng để xử lý điều gì?', 'CSS layout', 'Bất đồng bộ', 'Database index', 'HTML semantic', 'B', 'Promise biểu diễn kết quả của một tác vụ bất đồng bộ.'),
    (3, 1, 'Nghiệm của phương trình x + 5 = 9 là gì?', '2', '3', '4', '5', 'C', 'Chuyển vế: x = 9 - 5 = 4.'),
    (4, 3, 'Câu nào là thì hiện tại hoàn thành?', 'I go to school.', 'I have finished my work.', 'I went home.', 'I am reading.', 'B', 'Have/has + V3 là cấu trúc hiện tại hoàn thành.'),
    (5, 12, 'Lệnh SQL nào dùng để lọc nhóm sau GROUP BY?', 'WHERE', 'ORDER BY', 'HAVING', 'LIMIT', 'C', 'HAVING lọc dữ liệu sau khi nhóm.'),
    (6, 5, 'Ngày Quốc khánh Việt Nam là ngày nào?', '30/04', '02/09', '01/05', '19/08', 'B', 'Ngày 02/09/1945 Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập.')
ON DUPLICATE KEY UPDATE
    quiz_id = VALUES(quiz_id),
    question_text = VALUES(question_text),
    option_a = VALUES(option_a),
    option_b = VALUES(option_b),
    option_c = VALUES(option_c),
    option_d = VALUES(option_d),
    correct_option = VALUES(correct_option),
    explanation = VALUES(explanation);

INSERT INTO quiz_attempts
    (id, user_id, quiz_id, score, total_questions, correct_answers, time_taken_seconds, status, completed_at)
VALUES
    (1, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 2, 90, 10, 9, 1212, 'Đạt', '2026-02-25 20:10:00'),
    (2, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 1, 80, 10, 8, 1125, 'Đạt', '2026-02-23 19:40:00'),
    (3, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 3, 60, 10, 6, 1050, 'Đạt', '2026-02-22 21:05:00'),
    (4, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 4, 50, 10, 5, 1800, 'Chưa đạt', '2026-02-20 18:25:00'),
    (5, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 5, 70, 10, 7, 920, 'Đạt', '2026-02-18 20:00:00'),
    (6, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 6, 40, 10, 4, 1680, 'Chưa đạt', '2026-02-15 16:45:00'),
    (7, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 9, 85, 20, 17, 1000, 'Đạt', '2026-01-12 19:30:00'),
    (8, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 12, 75, 16, 12, 1755, 'Đạt', '2026-01-09 20:15:00'),
    (9, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 7, 78, 12, 9, 1320, 'Đạt', '2025-12-21 20:15:00'),
    (10, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 10, 64, 12, 8, 1510, 'Đạt', '2025-11-28 20:15:00'),
    (11, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 13, 56, 12, 7, 1640, 'Đạt', '2025-10-26 20:15:00'),
    (12, (SELECT id FROM users WHERE email = 'student@ezquizzz.vn'), 8, 48, 15, 7, 1990, 'Chưa đạt', '2025-09-24 20:15:00')
ON DUPLICATE KEY UPDATE
    user_id = VALUES(user_id),
    quiz_id = VALUES(quiz_id),
    score = VALUES(score),
    total_questions = VALUES(total_questions),
    correct_answers = VALUES(correct_answers),
    time_taken_seconds = VALUES(time_taken_seconds),
    status = VALUES(status),
    completed_at = VALUES(completed_at);
