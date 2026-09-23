# DATA integrity model

Tài liệu này ghi lại các quy tắc vòng đời dữ liệu được áp dụng trong đợt
`DATA-001`. Mục tiêu là để việc sửa hoặc xóa dữ liệu không làm mất lịch sử thi,
không duyệt nhầm nội dung và không tạo lại AI Credits.

## Quiz, attempt và phiên bản nội dung

- `quizzes.content_version` là phiên bản nội dung dùng cho mọi loại quiz.
- Thay đổi tập câu hỏi, nội dung câu hỏi hoặc đáp án làm tăng
  `content_version`.
- `quiz_attempts.quiz_version` được chốt bằng `content_version` khi bắt đầu.
  Snapshot câu hỏi/đáp án của attempt không đổi khi giáo viên sửa nguồn.
- Câu hỏi `inactive` không được đưa vào attempt mới. Attempt đã bắt đầu vẫn đọc
  snapshot cũ.
- Quiz đã có bất kỳ attempt nào không được hard-delete. API trả `409
  QUIZ_HAS_ATTEMPTS`; thao tác hợp lệ là chuyển quiz sang `archived`.
- Báo cáo lượt làm được phân nhóm theo `quiz_version`; danh sách chi tiết phân
  trang tối đa 100 dòng mỗi request.

## Snapshot kiểm duyệt cộng đồng

- Khi giáo viên gửi duyệt, hệ thống chụp nội dung vào `quiz_versions` và ghi
  phiên bản tại `quizzes.community_submission_version`.
- Màn hình admin đọc snapshot này, không đọc câu hỏi đang thay đổi trực tiếp.
- Yêu cầu approve phải gửi lại đúng `community_submission_version` đã xem.
- Nếu quiz hoặc câu hỏi bị sửa trong lúc `pending`/`approved`, trạng thái chuyển
  sang `rejected`, bản gửi duyệt bị vô hiệu và giáo viên phải gửi lại.
- `community_version` chỉ chuyển sang phiên bản snapshot sau khi approve thành
  công.

## AI Credits

- `monthly_remaining_credits`: quota tháng còn lại, reset về quota của gói.
- `bonus_credits`: bonus còn lại, không reset và không được cấp lại ở tháng sau.
- `remaining_credits`: tổng tương thích API, luôn bằng monthly còn lại cộng bonus
  còn lại sau mỗi giao dịch.
- Trước khi gọi Gemini, credits được giữ chỗ trong
  `ai_credit_reservations`. Gemini thành công thì quyết toán số câu thực nhận;
  lỗi, fallback cục bộ hoặc kết quả rỗng thì hoàn phần giữ chỗ.
- Chỉ kết quả thực sự do Gemini sinh mới tạo giao dịch `consume`.
- Các CHECK constraint chặn số dư monthly, bonus và tổng bị âm.

## Audit chính sách `ON DELETE`

| Quan hệ | Chính sách | Lý do |
| --- | --- | --- |
| `quiz_attempts.quiz_id -> quizzes.id` | `RESTRICT` | Lịch sử thi chặn hard-delete quiz |
| `quiz_attempts.user_id -> users.id` | `CASCADE` | Xóa tài khoản theo chính sách hệ thống sẽ xóa dữ liệu cá nhân của attempt |
| `quiz_attempts.invalidated_by -> users.id` | `SET NULL` | Giữ attempt khi tài khoản người xử lý không còn |
| Snapshot/answer/session/event -> attempt | `CASCADE` | Dữ liệu con không có nghĩa khi attempt bị xóa theo chính sách tài khoản |
| `quiz_questions.quiz_id -> quizzes.id` | `CASCADE` | Chỉ chạy khi quiz chưa có attempt và được phép hard-delete |
| `quiz_questions.question_id -> questions.id` | `CASCADE` | Runtime dùng soft-delete câu hỏi; cascade dành cho cleanup có chủ đích |
| `quiz_settings`, `quiz_participants` -> quiz | `CASCADE` | Cấu hình và quyền tham gia là dữ liệu sở hữu bởi quiz |
| `quiz_versions`, `community_quiz_reviews` -> quiz | `CASCADE` | Chỉ chạy khi quiz chưa có attempt; luồng thường dùng archive |
| `quizzes.category_id -> quiz_categories.id` | `RESTRICT` | Không xóa danh mục đang được dùng |
| `quizzes.created_by`, `community_reviewed_by` -> users | `SET NULL` | Giữ quiz và dấu vết duyệt khi tài khoản nhân sự không còn |
| Balance/transaction/reservation AI -> user | `CASCADE` | Ledger thuộc vòng đời tài khoản |

Migration dọn orphan `quiz_attempts` đã tồn tại trước khi thêm FK. Không thay đổi
unique key của payment order hoặc `exam_sessions(attempt_id)` vì hai ràng buộc
này đã đúng với mô hình nghiệp vụ.
