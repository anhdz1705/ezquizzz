# Thiết kế Cơ sở dữ liệu PostgreSQL (36 bảng)

> Phản ánh chính xác schema PostgreSQL 16 hiện đang chạy trên nhánh chính của **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi**.

---

## 1. Sơ đồ quan hệ tổng quát (ERD)

```mermaid
erDiagram
    users ||--o| student_profiles : "ho_so_sv"
    users ||--o| teacher_profiles : "ho_so_gv"
    users ||--o{ auth_sessions : "phien_dang_nhap"
    users ||--o| admin_two_factor : "bao_mat_2fa"

    academic_semesters ||--o{ course_classes : "mo_lop"
    courses ||--o{ course_classes : "thuoc_mon"
    courses ||--o{ course_clos : "co_clo"
    courses ||--o{ assessment_components : "co_thanh_phan"
    assessment_components ||--o{ component_clo_allocations : "phan_bo"
    course_clos ||--o{ component_clo_allocations : "duoc_do"

    course_classes ||--o{ class_enrollments : "ds_sinh_vien"
    users ||--o{ class_enrollments : "dang_ky"
    course_classes ||--o{ course_teacher_assignments : "phan_cong_gv"
    users ||--o{ course_teacher_assignments : "giang_day"

    courses ||--o{ questions : "ngan_hang_cau_hoi"
    questions ||--o{ question_options : "phuong_an"
    questions ||--o{ question_clos : "gan_clo"
    course_clos ||--o{ question_clos : "anh_xa"

    courses ||--o{ quizzes : "bai_thi"
    assessment_components ||--o{ quizzes : "thuoc_dau_diem"
    quizzes ||--|| quiz_settings : "cau_hinh"
    quizzes ||--o{ quiz_questions : "cau_hoi_co_dinh"
    quizzes ||--o{ quiz_blueprint_rules : "ma_tran_rut_de"
    quizzes ||--o{ quiz_participants : "pham_vi_lop"
    quizzes ||--o{ quiz_attempts : "luot_lam_bai"

    quiz_attempts ||--o| attempt_config_snapshots : "snapshot_cau_hinh"
    quiz_attempts ||--o{ attempt_question_snapshots : "snapshot_cau_hoi"
    attempt_question_snapshots ||--o{ attempt_option_snapshots : "snapshot_dap_an"
    quiz_attempts ||--o{ attempt_answers : "bai_lam_sv"
    quiz_attempts ||--o{ exam_sessions : "phien_giam_sat"
    exam_sessions ||--o{ exam_session_events : "su_kien_vi_pham"
```

---

## 2. Danh mục đầy đủ 36 bảng theo 7 nhóm nghiệp vụ

### Nhóm 1 — Người dùng, Xác thực & Bảo mật (5 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 1 | `users` | Tài khoản toàn hệ thống (`admin`, `teacher`, `student`), mật khẩu băm `bcryptjs`, trạng thái kích hoạt. |
| 2 | `student_profiles` | Hồ sơ mở rộng sinh viên: MSSV (`student_code`), lớp hành chính, khóa, ngành học. |
| 3 | `teacher_profiles` | Hồ sơ mở rộng giảng viên: mã giảng viên, khoa/bộ môn, học vị. |
| 4 | `auth_sessions` | Quản lý Refresh Token, thiết bị đăng nhập, thời hạn và cờ thu hồi phiên. |
| 5 | `admin_two_factor` | Lưu bí mật TOTP (đã mã hóa) và mã khôi phục dự phòng cho xác thực 2 bước Admin. |

### Nhóm 2 — Tổ chức Đào tạo & Chuẩn đầu ra OBE (8 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 6 | `academic_semesters` | Học kỳ (`code`, `name`, `start_date`, `end_date`, `is_active`). Học kỳ có `is_active = FALSE` là học kỳ đã khóa và bị ẩn khỏi toàn bộ bộ lọc tác nghiệp. |
| 7 | `courses` | Học phần (`code`, `name`, `credits`, `student_threshold`, `course_target`). Ngưỡng đạt sinh viên đồng bộ trực tiếp với mức 1 của thang Rubric. |
| 8 | `course_clos` | Chuẩn đầu ra học phần (`code`, `description`, `bloom_level`). |
| 9 | `assessment_components` | Thành phần đánh giá của học phần (Giữa kỳ, Cuối kỳ, Thường xuyên…) và trọng số. |
| 10 | `component_clo_allocations` | Phân bổ tỷ trọng đo lường từng CLO trong từng thành phần đánh giá. |
| 11 | `course_classes` | Lớp học phần mở theo Học kỳ và Học phần (`class_code`, `semester_id`, `course_id`). |
| 12 | `course_teacher_assignments` | Phân công giảng viên giảng dạy theo học phần / lớp học phần. |
| 13 | `class_enrollments` | Danh sách sinh viên thuộc lớp học phần, kèm trạng thái cấm thi (`is_banned`, `ban_reason`). |

### Nhóm 3 — Ngân hàng Câu hỏi & AI Sinh câu hỏi (6 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 14 | `quiz_categories` | Danh mục/chủ đề phân loại câu hỏi & đề thi. |
| 15 | `questions` | Câu hỏi trong ngân hàng (nội dung hỗ trợ KaTeX, loại câu hỏi, độ khó, bậc Bloom, lời giải thích). |
| 16 | `question_options` | Danh sách các phương án lựa chọn và cờ đáp án đúng (`is_correct`). |
| 17 | `question_clos` | Bảng nối nhiều-nhiều giữa câu hỏi và chuẩn đầu ra CLO. |
| 18 | `ai_question_generations` | Nhật ký các phiên sinh câu hỏi bằng Gemini AI (nguồn tài liệu, cấu hình, số câu sinh, trạng thái duyệt). |
| 19 | `question_access_logs` | Nhật ký kiểm soát truy cập câu hỏi (ai xem/sửa/xuất câu hỏi vào thời điểm nào). |

### Nhóm 4 — Đề thi, Ca thi & Ma trận đề (5 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 20 | `quizzes` | Thông tin bài thi / kỳ thi chung (`title`, `course_id`, `component_id`, `duration`, `open_at`, `close_at`, `passing_score`, `is_result_released`, cấu hình Rubric). |
| 21 | `quiz_settings` | Cài đặt chi tiết ca thi: trộn câu hỏi, trộn đáp án, số lượt thi tối đa, giới hạn vi phạm chống gian lận, chính sách hiển thị điểm/đáp án. |
| 22 | `quiz_questions` | Danh sách câu hỏi cố định của đề thi (khi biên soạn thủ công). |
| 23 | `quiz_blueprint_rules` | Quy tắc ma trận rút đề động theo CLO, độ khó và số lượng câu hỏi. |
| 24 | `quiz_participants` | Phạm vi lớp học phần / thí sinh được phép tham gia bài thi (đặc biệt cho kỳ thi chung nhiều lớp). |

### Nhóm 5 — Phiên làm bài & Snapshot bất biến (5 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 25 | `quiz_attempts` | Lượt làm bài của sinh viên: mã đề, thời gian bắt đầu/nộp, điểm số, trạng thái (`in_progress`, `submitted`, `auto_submitted`), điểm chuẩn hóa CLO. |
| 26 | `attempt_config_snapshots` | Bản chụp bất biến cấu hình đề thi & thang Rubric tại thời điểm sinh viên bắt đầu làm bài. |
| 27 | `attempt_question_snapshots` | Bản chụp bất biến từng câu hỏi, thứ tự hiển thị và CLO gắn kèm của riêng lượt thi đó. |
| 28 | `attempt_option_snapshots` | Bản chụp bất biến các phương án trả lời theo đúng thứ tự đã trộn cho thí sinh. |
| 29 | `attempt_answers` | Câu trả lời đã lưu (auto-save / nộp cuối) và kết quả chấm đúng/sai của sinh viên. |

### Nhóm 6 — Giám sát Chống gian lận & Ôn tập thông minh (3 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 30 | `exam_sessions` | Phiên giám sát thi trực tuyến (`concurrent_session_count`, trạng thái kết nối, heartbeat cuối). |
| 31 | `exam_session_events` | Chi tiết từng sự kiện bất thường (`tab_switch`, `window_blur`, `fullscreen_exit`, `copy_attempt`…). |
| 32 | `smart_review_cards` | Bảng lưu trữ mở rộng cho thẻ ôn tập ngắt quãng (SM-2) ở tầng CSDL (hiện đã tinh gọn khỏi giao diện 4 tab học vụ chính của Cổng Sinh viên). |

### Nhóm 7 — Thông báo, Liên hệ & Quản trị Hệ thống (4 bảng)
| STT | Tên bảng | Mô tả vai trò |
| --- | --- | --- |
| 33 | `notifications` | Thông báo trong hệ thống gửi tới giảng viên và sinh viên. |
| 34 | `activity_logs` | Nhật ký kiểm toán (Audit Log) toàn hệ thống, hỗ trợ tìm kiếm, lọc và xuất Excel (`.xlsx`). |
| 35 | `contact_messages` | Tin nhắn liên hệ / hỗ trợ gửi từ trang chủ tới quản trị viên. |
| 36 | `schema_migrations` | Lịch sử các file migration SQL đã áp dụng cho cơ sở dữ liệu. |

---

## 3. Các ràng buộc toàn vẹn nghiệp vụ quan trọng

1. **Ràng buộc cửa sổ ca thi**: Với mọi bài thi có `open_at`, `close_at` và `duration`, hệ thống kiểm soát `close_at - open_at > duration * 60s` ở cả lớp validation API và giao diện.
2. **Bất biến lịch sử thi**: Báo cáo, điểm số, phân tích câu hỏi ($p$, $D$) và đo lường CLO luôn tính dựa trên bảng `attempt_*_snapshots`, đảm bảo chỉnh sửa ngân hàng câu hỏi không làm thay đổi điểm đã thi.
3. **Đồng bộ ngưỡng Rubric**: Điểm đạt của bài thi (`passing_score`) và ngưỡng ranh giới Mức 1/Mức 2 của thang Rubric 4 mức được đồng bộ với `courses.student_threshold`.
