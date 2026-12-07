# Yêu cầu nghiệp vụ — Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi

> Tài liệu mô tả đặc tả yêu cầu chức năng và phi chức năng phản ánh đúng phiên bản hệ thống hiện tại.

---

## 1. Phạm vi và đối tượng sử dụng

Hệ thống phục vụ 3 nhóm người dùng chính trong môi trường giáo dục đại học theo chuẩn đào tạo **OBE (Outcome-Based Education)**:

| Vai trò | Mã vai trò | Trách nhiệm chính |
| --- | --- | --- |
| **Quản trị viên (Admin / Khảo thí)** | `admin` | Quản trị danh mục đào tạo (Học kỳ, Học phần, Lớp học phần, Sinh viên, Giảng viên, Phân công giảng dạy), thiết lập chuẩn đầu ra học phần (CLO) & Thành phần đánh giá, tổ chức kỳ thi chung, theo dõi báo cáo toàn trường, công bố điểm & kiểm tra nhật ký hệ thống (Audit Log), cấu hình bảo mật 2FA. |
| **Giảng viên (Teacher)** | `teacher` | Biên soạn & quản lý Ngân hàng câu hỏi theo học phần/CLO/mức độ Bloom, sử dụng AI (Gemini 2.5 Flash) sinh câu hỏi từ tài liệu PDF/DOCX/TXT, xây dựng Đề thi/Ca thi với Ma trận đề & Rubric 4 mức, giám sát thi thời gian thực, xem báo cáo thống kê – phân tích câu hỏi – CLO, công bố điểm & đáp án, xuất báo cáo Excel (`.xlsx`). |
| **Sinh viên (Student)** | `student` | Xem lịch thi & bài thi theo lớp học phần, làm bài thi trực tuyến có đồng hồ đếm ngược, lưu nháp tự động (auto-save), xem kết quả chi tiết (khi đã công bố), theo dõi Bảng điểm & Lịch sử thi, và xem mức độ đạt CLO cá nhân. |

---

## 2. Đặc tả các phân hệ nghiệp vụ chính

### 2.1. Quản lý Tổ chức Đào tạo & Học vụ (OBE Setup)
- **Học kỳ (`academic_semesters`)**: Tạo, chỉnh sửa, kích hoạt hoặc **khóa học kỳ** (`is_active = false`). Học kỳ đã khóa vẫn được lưu trữ để tra cứu lịch sử tại trang Quản lý Học kỳ (và có thể mở khóa khi cần), nhưng **tự động ẩn khỏi toàn bộ bộ lọc/dropdown chọn học kỳ** ở tất cả các màn hình Admin, Giảng viên và Sinh viên.
- **Học phần (`courses`)**: Mã học phần, tên học phần, số tín chỉ, ngưỡng đạt sinh viên (`student_threshold`, mặc định 50% hoặc tùy chỉnh theo môn như 60%) và chỉ tiêu đạt lớp/học phần (`course_target`, mặc định 70%).
- **Chuẩn đầu ra học phần (`course_clos`)**: Định nghĩa mã CLO (`CLO1`, `CLO2`…), mô tả, bậc nhận thức Bloom.
- **Thành phần đánh giá (`assessment_components`) & Phân bổ CLO (`component_clo_allocations`)**: Định nghĩa các đầu điểm (Giữa kỳ, Cuối kỳ, Kiểm tra thường xuyên…), trọng số và ánh xạ tỷ lệ đo lường từng CLO.
- **Lớp học phần (`course_classes`), Phân công giảng dạy (`course_teacher_assignments`), Danh sách lớp (`class_enrollments`)**: Hỗ trợ thêm đơn lẻ và nhập hàng loạt từ file Excel (`.xlsx`), cho phép đánh dấu **cấm thi** kèm lý do.

### 2.2. Ngân hàng Câu hỏi & AI Sinh câu hỏi
- Hỗ trợ câu hỏi trắc nghiệm 1 đáp án đúng, nhiều đáp án đúng, hỗ trợ định dạng toán học **KaTeX/LaTeX** và hình ảnh đính kèm.
- Gắn nhãn theo: Học phần, Độ khó (`easy`, `medium`, `hard`), Bậc nhận thức Bloom, và 1 hoặc nhiều **CLO** (`question_clos`).
- Nhập câu hỏi từ file Excel (`.xlsx`) theo biểu mẫu chuẩn và xuất ngân hàng câu hỏi ra `.xlsx`.
- **Tích hợp AI sinh câu hỏi (`POST /api/teacher/ai/generate-questions`)**:
  - Người dùng tải lên tài liệu học tập (`PDF`, `DOCX`, `TXT`) hoặc nhập trực tiếp nội dung văn bản.
  - Cấu hình số lượng câu hỏi, độ khó, bậc Bloom, CLO mục tiêu và ngôn ngữ.
  - Hệ thống trích xuất ngữ cảnh, gọi **Google Gemini 2.5 Flash** sinh câu hỏi có cấu trúc JSON kèm lời giải thích chi tiết.
  - Giảng viên kiểm duyệt, chỉnh sửa trực tiếp trước khi lưu vào Ngân hàng câu hỏi; mọi lượt sinh đều ghi nhận vào `ai_question_generations`.

### 2.3. Tạo Đề thi, Tổ chức Ca thi & Quy tắc thời gian
- Hỗ trợ 2 chế độ biên soạn đề thi:
  1. **Chọn thủ công** từ ngân hàng câu hỏi hoặc tạo mới trực tiếp.
  2. **Rút đề theo Ma trận (`quiz_blueprint_rules`)**: Quy định số câu theo từng CLO và độ khó, sinh nhiều mã đề trộn câu hỏi & trộn đáp án độc lập.
- **Ràng buộc cửa sổ thời gian ca thi**: Khi thiết lập khung giờ mở – đóng đề (`open_at`, `close_at`) và thời lượng làm bài (`duration` tính theo phút), hệ thống **bắt buộc** ở cả Frontend lẫn Backend:
  $$\text{close\_at} - \text{open\_at} > \text{duration} \times 60\,000\text{ ms}$$
  Nhằm đảm bảo sinh viên vào thi hợp lệ luôn có trọn vẹn thời gian làm bài lớn hơn thời lượng quy định, tránh lỗi mất giờ hoặc ca thi quá hẹp.
- **Kỳ thi chung (`common_exam`)**: Hỗ trợ gộp nhiều lớp học phần thi chung một đợt, lên lịch tập trung, phân quyền xem báo cáo theo lớp phụ trách hoặc toàn đợt thi.
- **Thang Rubric 4 mức**: Tự động đồng bộ mức 1 (Chưa đạt) với ngưỡng đạt của học phần (`course.student_threshold`), phân loại năng lực thành 4 mức (`Mức 1 - Chưa đạt`, `Mức 2 - Đạt yêu cầu`, `Mức 3 - Khá / Đạt chuẩn`, `Mức 4 - Giỏi / Xuất sắc`).

### 2.4. Phòng thi Trực tuyến & Chống gian lận (Anti-Cheat)
- **Snapshot bất biến**: Khi sinh viên bắt đầu làm bài (`POST /api/student-dashboard/quiz/:id/start`), hệ thống đóng băng toàn bộ câu hỏi (`attempt_question_snapshots`), đáp án (`attempt_option_snapshots`) và cấu hình đề (`attempt_config_snapshots`). Việc sửa ngân hàng câu hỏi về sau không làm sai lệch bài đã thi.
- **Lưu bài liên tục & Khôi phục phiên**: Ghi nhận đáp án theo thời gian thực, hỗ trợ tiếp tục làm bài nếu rớt mạng/F5 trong thời hạn phiên.
- **Giám sát vi phạm (`exam_sessions`, `exam_session_events`)**: Ghi nhận sự kiện rời tab/cửa sổ (`tab_switch`, `window_blur`), thoát toàn màn hình (`fullscreen_exit`), phát hiện đăng nhập đồng thời nhiều thiết bị (`concurrent_session_count`), tự động nộp bài khi quá giới hạn vi phạm hoặc hết giờ (qua bộ đếm server + cron job).

### 2.5. Công bố điểm, Báo cáo Thống kê & Đo lường CLO
- **Công bố điểm & đáp án (`PUT /api/teacher/quizzes/:id/release-results`)**: **Cả Giảng viên phụ trách và Quản trị viên (Admin)** đều có quyền công bố hoặc thu hồi hiển thị điểm & đáp án chi tiết cho sinh viên.
- **Báo cáo tổng hợp & chi tiết bài thi**:
  - Mặc định hiển thị chế độ **Theo môn (Grouped)** cho cả Admin và Giảng viên.
  - Thống kê danh sách Đã thi, **Vắng thi**, **Bị cấm thi** (hiển thị đầy đủ Họ tên, MSSV, Email, Lớp, Lý do cấm thi).
  - Biểu đồ phổ điểm, tương quan Thời gian làm bài & Điểm số, phân bổ 4 mức Rubric, tỷ lệ đạt từng CLO ($R$ so với chỉ tiêu $\tau$ và ngưỡng $\theta$).
  - Phân tích chất lượng câu hỏi theo Lý thuyết Trắc nghiệm Cổ điển (CTT): **Độ khó ($p$)**, **Độ phân biệt ($D$)** và phân tích phương án nhiễu (Distractor Analysis).
  - Xuất báo cáo **Excel (`.xlsx`)** chuyên nghiệp (nhiều sheet, tự động định dạng cột/màu sắc) cho: tổng hợp báo cáo, chi tiết từng bài thi, tổng hợp CLO học phần, và nhật ký hoạt động Audit Log.

---

## 3. Yêu cầu phi chức năng

| Nhóm | Yêu cầu cụ thể |
| --- | --- |
| **Bảo mật** | JWT Access Token + Refresh Token có xoay vòng phiên (`auth_sessions`), băm mật khẩu bằng `bcryptjs`, bắt buộc kiểm tra 2FA TOTP tùy chọn cho Admin (`admin_two_factor`), `Helmet` HTTP headers, Rate Limiting chống brute-force/spam, kiểm tra dữ liệu đầu vào bằng `Joi`. |
| **Toàn vẹn dữ liệu** | Sử dụng transaction PostgreSQL cho các nghiệp vụ nhạy cảm (nộp bài, snapshot đề, import danh sách), khóa khóa ngoại đầy đủ, lưu vết kiểm toán (`activity_logs`, `question_access_logs`). |
| **Hiệu năng & Trải nghiệm** | Giao diện SPA phản hồi mượt mà với Skeleton loading khi tải trang (F5), thông báo lỗi rõ ràng bằng tiếng Việt, hỗ trợ hiển thị trên cả màn hình máy tính và máy tính bảng. |
| **Khả năng kiểm thử** | Hợp đồng API gồm **160 endpoints** được kiểm soát tự động qua bộ kiểm thử tích hợp Backend (196 test cases) và kiểm thử đơn vị/giao diện Frontend bằng Vitest. |
