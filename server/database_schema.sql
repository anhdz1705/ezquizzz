-- Tạo database (nếu chưa có)
CREATE DATABASE IF NOT EXISTS quizzonline DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE quizzonline;

-- Bảng lưu trữ người dùng (bao gồm Admin, Giảng viên, Học viên)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'teacher', 'student') NOT NULL DEFAULT 'student',
    avatar VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Bảng lưu trữ các yêu cầu đăng ký làm Giảng viên
CREATE TABLE IF NOT EXISTS teacher_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL, -- Nếu đã có tài khoản Học viên và muốn upgrade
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

-- Thêm tài khoản Admin mặc định (password là: admin123)
-- Mã hash bcrypt cho "admin123" là: $2a$10$3s80YvR7P1t5g/V78Y.H.ON6z8E83n/R2L5vX/l8lK.jQ3wGq8Pwe
INSERT IGNORE INTO users (name, email, password, role) 
VALUES ('Administrator', 'admin@quizzonline.vn', '$2a$10$3s80YvR7P1t5g/V78Y.H.ON6z8E83n/R2L5vX/l8lK.jQ3wGq8Pwe', 'admin');

-- Thêm một Giảng viên mẫu (password là: teacher123)
-- Mã hash bcrypt cho "teacher123": $2a$10$w8.b1y5mZ2g/L34Q.k8X/.m3K/1l6Gz/23g/17hK/g/k0/4P3wGqC
INSERT IGNORE INTO users (name, email, password, role) 
VALUES ('GV Trần Minh', 'minh@university.edu.vn', '$2a$10$w8.b1y5mZ2g/L34Q.k8X/.m3K/1l6Gz/23g/17hK/g/k0/4P3wGqC', 'teacher');
