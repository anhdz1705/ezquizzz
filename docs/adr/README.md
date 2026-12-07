# Nhật ký Quyết định Kiến trúc (ADR — Architecture Decision Records)

Thư mục này lưu giữ các quyết định kiến trúc quan trọng đã được thảo luận và chốt trong quá trình phát triển **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi**.

## Danh mục ADR

| Mã | Tài liệu | Tóm tắt quyết định |
| --- | --- | --- |
| **ADR-0001** | [ADR-0001-target-architecture.md](./ADR-0001-target-architecture.md) | Kiến trúc mục tiêu Modular Monolith cho Backend và Feature-Sliced Design (FSD) cho Frontend. |
| **ADR-0002** | [ADR-0002-db-engine-migrations.md](./ADR-0002-db-engine-migrations.md) | Quy trình quản lý lược đồ CSDL có phiên bản qua migration tuần tự (`schema_migrations`). |
| **ADR-0003** | [ADR-0003-migrate-to-postgresql.md](./ADR-0003-migrate-to-postgresql.md) | Chuyển đổi chuẩn hóa toàn bộ hệ quản trị CSDL sang **PostgreSQL 16** để hỗ trợ transaction nghiêm ngặt, JSONB và truy vấn thống kê phức tạp. |
| **ADR-0004** | [ADR-0004-course-learning-outcomes.md](./ADR-0004-course-learning-outcomes.md) | Thiết kế mô hình đo lường Chuẩn đầu ra Học phần (OBE/CLO), thành phần đánh giá và thang Rubric 4 mức. |
