# ADR-0003: Chuyển đổi hệ quản trị cơ sở dữ liệu sang PostgreSQL 16

- Trạng thái: Đã chấp nhận (2026-10-01)
- Người quyết định: Giảng viên hướng dẫn & Nhóm phát triển dự án EZQuizzz
- Liên quan: ADR-0001 (kiến trúc đích), ADR-0002 (migration ledger)

## Bối cảnh

1. **Ý kiến chỉ đạo từ Giảng viên hướng dẫn**:
   - Chuyển đổi hệ quản trị cơ sở dữ liệu từ MySQL sang PostgreSQL 16 để tăng tính toàn vẹn dữ liệu, hỗ trợ mở rộng đề tài về chuẩn đầu ra học phần (CLO - Course Learning Outcomes / PLO - Program Learning Outcomes).
   - Nâng cao tính chuẩn hóa trong thiết kế cơ sở dữ liệu phục vụ nghiên cứu khoa học và bảo vệ đồ án tốt nghiệp.
2. **Hạn chế kỹ thuật của hạ tầng MySQL/MariaDB cũ**:
   - Môi trường phát triển phân mảnh: Local dev dùng XAMPP MariaDB trong khi CI chạy MySQL 8, dẫn đến xung đột cú pháp (`ADD COLUMN IF NOT EXISTS`, stored procedures, `DELIMITER`).
   - Xử lý dữ liệu bán cấu trúc (JSON snapshots cho đề thi, snapshot đáp án bài thi, log anti-cheat) trên MySQL thiếu các toán tử chỉ mục chuyên sâu như `JSONB` với GIN index của PostgreSQL.
   - Kiểu dữ liệu Boolean và Timestamp UTC không đồng nhất (MySQL dùng `TINYINT(1)` và `DATETIME` phụ thuộc timezone phiên).

## Quyết định

### 1. PostgreSQL 16 là Database Engine chính thức

- Môi trường chuẩn hóa chạy trên PostgreSQL 16 (thông qua Docker container `ezquizz-postgres` tại port `5432`).
- Toàn bộ cơ sở dữ liệu sử dụng bảng mã `UTF8`, collation chuẩn và múi giờ `UTC`.
- Dữ liệu phát triển: database `ezquizz`. Dữ liệu kiểm thử tự động: database `ezquizz_test` (cách ly hoàn toàn).

### 2. Schema PostgreSQL 16 đồng nhất

- Schema chuẩn hóa toàn diện được đặt tại `server/database/schema/database_schema_postgres.sql`.
- Chuyển đổi toàn bộ kiểu dữ liệu tương ứng:
  - `INT AUTO_INCREMENT` → `SERIAL PRIMARY KEY`
  - `TINYINT(1)` → `BOOLEAN NOT NULL DEFAULT FALSE/TRUE`
  - `DATETIME` / `TIMESTAMP` → `TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP`
  - `JSON` (chuỗi văn bản) → `JSONB` tối ưu truy vấn nhị phân
  - `DECIMAL(5,2)`, `DECIMAL(5,4)`, `INT` bảo toàn độ chính xác
  - Toàn bộ ràng buộc `CHECK (role IN ('admin','teacher','student'))`, `CHECK (status IN ...)` và Foreign Keys có hành vi `ON DELETE CASCADE` / `SET NULL` rõ ràng.

### 3. Tầng chuyển đổi tương thích truy vấn (`sqlConverter.js` & `pool.js`)

Để đảm bảo không gây gián đoạn logic ứng dụng và vượt qua 100% kiểm thử tích hợp (195/195 tests pass):
- **Prepared Statement Converter**: Tự động chuyển đổi placeholder kiểu positional `?` của MySQL sang positional `$1, $2, ...` của PostgreSQL.
- **Bulk Insert Expansion**: Hỗ trợ mở rộng mảng tham số 2 chiều `VALUES ?` thành danh sách tuple chuẩn của PostgreSQL `VALUES ($1, $2), ($3, $4)`.
- **Preserve Aliases**: Giữ nguyên định dạng chữ hoa/thường (camelCase) cho các bí danh cột (`AS "totalQuestions"`).
- **Auto Returning ID**: Tự động gắn mệnh đề `RETURNING id` cho các câu lệnh `INSERT` và trích xuất kết quả `insertId` tương thích định dạng `mysql2`.
- **Dialect Upsert Compatibility**: Chuyển đổi các câu lệnh `ON DUPLICATE KEY UPDATE` sang cú pháp `ON CONFLICT (...) DO UPDATE SET` tương ứng cho từng bảng nghiệp vụ (`users`, `quiz_categories`, `quiz_settings`, `quiz_questions`, `attempt_answers`, `user_subscriptions`, `profiles`).
- **Data Type Parsers**: Đăng ký parser kiểu dữ liệu `BIGINT` (oid 20) và `NUMERIC` (oid 1700) sang JavaScript Number/Float.

### 4. Migration Runner & Quản trị dữ liệu

- Bảng ghi nhận migration `schema_migrations` hoạt động trên PostgreSQL với `TIMESTAMPTZ` và `SERIAL`.
- Runner `server/scripts/db-migrate.js` và `server/src/infrastructure/database/migrator.js` kết nối trực tiếp PostgreSQL bằng `pg.Client`.
- Script sao lưu `server/scripts/backup-database.js` hỗ trợ tạo bản dump chuẩn PostgreSQL qua lệnh `pg_dump` nội bộ hoặc tự động fallback qua Docker container `ezquizz-postgres`.
- Script khởi tạo dữ liệu mẫu `server/scripts/seed_demo_data.js` sử dụng connection pool PostgreSQL và khởi tạo đầy đủ immutable delivery snapshots cho các attempt mẫu.

## Quy trình vận hành

| Tình huống | Lệnh thực hiện |
|---|---|
| Khởi động PostgreSQL Docker | `docker start ezquizz-postgres` (hoặc `docker compose up -d`) |
| Chạy migrations | `npm run db:migrate --prefix server` |
| Kiểm tra trạng thái migrations | `npm run db:migrate:status --prefix server` |
| Xác minh migration trên DB sạch | `npm run db:migrate:verify-clean --prefix server` |
| Seed dữ liệu mẫu demo | `npm run db:seed:demo --prefix server` |
| Sao lưu cơ sở dữ liệu | `npm run db:backup --prefix server` |
| Chạy kiểm thử tự động (195 tests) | `npm run test:integration --prefix server` |

## Hệ quả & Lợi ích

1. **Chất lượng mã nguồn**: Hệ thống đạt 100% tỉ lệ pass kiểm thử (195/195 tests trong 24 test suites).
2. **Nghiệp vụ CLO/PLO**: Sẵn sàng kiến trúc cơ sở dữ liệu mạnh mẽ để thiết kế các bảng quan hệ phức tạp, ma trận đánh giá chuẩn đầu ra học phần và thống kê năng lực học viên.
3. **Hiệu năng & An toàn**: Khả năng chịu tải đồng thời cao hơn, giao dịch ACID chặt chẽ, tối ưu lưu trữ JSONB snapshot bài thi chống gian lận.
