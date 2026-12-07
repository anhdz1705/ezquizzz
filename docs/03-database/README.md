# 03 — Thiết kế Cơ sở dữ liệu (PostgreSQL 16)

Thư mục này lưu trữ tài liệu thiết kế cơ sở dữ liệu quan hệ của **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi**.

## Danh mục tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [schema-postgresql.md](./schema-postgresql.md) | Danh mục đầy đủ **36 bảng PostgreSQL**, phân nhóm theo nghiệp vụ, sơ đồ quan hệ ERD và các quy tắc toàn vẹn dữ liệu. |
| [DATA_INTEGRITY_MODEL.md](../DATA_INTEGRITY_MODEL.md) | Mô hình toàn vẹn dữ liệu, cơ chế Snapshot đề thi bất biến và xử lý transaction khi nộp bài. |

## Điểm nổi bật của CSDL

- **36 bảng chuẩn hóa** được quản lý phiên bản thông qua `schema_migrations` (`server/sql/`).
- **Cơ chế Snapshot 3 tầng** (`attempt_config_snapshots`, `attempt_question_snapshots`, `attempt_option_snapshots`) đảm bảo bài thi đã làm hoàn toàn bất biến trước mọi chỉnh sửa ngân hàng câu hỏi về sau.
- **Đánh dấu trạng thái học kỳ (`academic_semesters.is_active`)**: Cho phép khóa học kỳ đã kết thúc để giữ toàn vẹn dữ liệu lịch sử nhưng ẩn khỏi toàn bộ bộ lọc tác nghiệp.
- **Lưu vết đầy đủ**: Nhật ký hành động quản trị (`activity_logs`), nhật ký truy cập câu hỏi (`question_access_logs`), nhật ký sinh câu hỏi AI (`ai_question_generations`), nhật ký giám sát phòng thi (`exam_session_events`).
