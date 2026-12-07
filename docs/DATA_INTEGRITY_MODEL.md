# DATA integrity model

Tài liệu này ghi lại các quy tắc vòng đời dữ liệu khảo thí được áp dụng trong hệ thống EZQuizzz. Mục tiêu là bảo đảm việc chỉnh sửa ngân hàng câu hỏi, đề thi hoặc danh sách lớp không làm sai lệch lịch sử bài thi và dữ liệu đo lường chuẩn đầu ra (CLO / OBE).

## Quiz, attempt và phiên bản nội dung (Immutable Snapshot)

- `quizzes.content_version` là phiên bản nội dung dùng cho mọi bài thi.
- Thay đổi tập câu hỏi, nội dung câu hỏi hoặc đáp án làm tăng `content_version`.
- `quiz_attempts.quiz_version` được chốt bằng `content_version` khi sinh viên bắt đầu làm bài.
- Snapshot câu hỏi (`attempt_question_snapshots`), phương án (`attempt_option_snapshots`) và cấu hình đề (`attempt_config_snapshots`) được chụp bất biến tại thời điểm bắt đầu lượt thi — bao gồm cả `clo_id`, điểm số và thứ tự xáo trộn. Khi giảng viên sửa hoặc xóa câu hỏi gốc sau đó, bài làm của sinh viên và số liệu đo lường CLO lịch sử hoàn toàn không bị ảnh hưởng.
- Câu hỏi `inactive` (xóa mềm) không được đưa vào attempt mới. Attempt đã bắt đầu vẫn đọc từ snapshot đã chụp.
- Bài thi đã có bất kỳ attempt nào không được xóa cứng (hard-delete). API trả `409 QUIZ_HAS_ATTEMPTS`; thao tác hợp lệ là chuyển bài thi sang trạng thái `archived`.
- Báo cáo lượt làm được phân nhóm theo `quiz_version`; danh sách chi tiết phân trang tối đa 100 dòng mỗi request.

## Chính sách khóa ngoại `ON DELETE`

| Quan hệ | Chính sách | Lý do |
| --- | --- | --- |
| `quiz_attempts.quiz_id -> quizzes.id` | `RESTRICT` | Lịch sử thi chặn xóa cứng bài thi đã có dữ liệu làm bài |
| `quiz_attempts.user_id -> users.id` | `CASCADE` | Xóa tài khoản theo chính sách hệ thống sẽ xóa dữ liệu cá nhân của attempt |
| `quiz_attempts.invalidated_by -> users.id` | `SET NULL` | Giữ attempt khi tài khoản người xử lý không còn |
| Snapshot / answer / session / event -> `quiz_attempts` | `CASCADE` | Dữ liệu con thuộc vòng đời của từng lượt thi |
| `quiz_questions.quiz_id -> quizzes.id` | `CASCADE` | Chỉ chạy khi quiz chưa có attempt và được phép xóa cứng |
| `quiz_questions.question_id -> questions.id` | `CASCADE` | Runtime dùng xóa mềm câu hỏi (`status = 'inactive'`); cascade dành cho dọn dẹp có chủ đích |
| `quiz_settings`, `quiz_participants` -> `quizzes` | `CASCADE` | Cấu hình và danh sách tham gia thuộc quyền sở hữu của bài thi |
| `quizzes.category_id -> quiz_categories.id` | `RESTRICT` | Không cho phép xóa danh mục đang được bài thi tham chiếu |
| `quizzes.created_by -> users.id` | `SET NULL` | Giữ bài thi và lịch sử khảo thí khi tài khoản nhân sự thay đổi |
| `course_classes.course_id -> courses.id` | `CASCADE` | Lớp học phần gắn trực tiếp với học phần trong học kỳ |
| `class_enrollments.class_id -> course_classes.id` | `CASCADE` | Danh sách đăng ký lớp thuộc vòng đời lớp học phần |
| `exam_bypass_codes.attempt_id -> quiz_attempts.id` | `SET NULL` | Giữ nhật ký cấp mã cứu hộ ngay cả khi lượt thi được dọn dẹp |
