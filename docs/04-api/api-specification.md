# Đặc tả REST API (160 Endpoints)

> Tổng hợp đầy đủ và đồng bộ 100% với `server/test/contracts/apiRouteManifest.js`.

---

## 1. Xác thực, Phiên đăng nhập & Bảo mật 2FA (`/api/auth`)

| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Đăng nhập email/mật khẩu (trả challenge 2FA nếu Admin đã bật 2FA). |
| `POST` | `/api/auth/register` | Đăng ký tài khoản sinh viên mới. |
| `POST` | `/api/auth/register/teacher` | Đăng ký tài khoản giảng viên. |
| `POST` | `/api/auth/refresh` | Làm mới Access Token bằng Refresh Token. |
| `POST` | `/api/auth/logout` | Đăng xuất & thu hồi phiên hiện tại. |
| `POST` | `/api/auth/verify-email` | Xác thực địa chỉ email bằng mã/token. |
| `POST` | `/api/auth/resend-verification` | Gửi lại email xác thực. |
| `POST` | `/api/auth/forgot-password` | Yêu cầu mã đặt lại mật khẩu qua SMTP. |
| `POST` | `/api/auth/reset-password` | Đặt lại mật khẩu mới. |
| `POST` | `/api/auth/change-password` | Đổi mật khẩu khi đã đăng nhập. |
| `GET` | `/api/auth/sessions` | Danh sách phiên đăng nhập đang hoạt động của người dùng. |
| `DELETE` | `/api/auth/sessions/:id` | Thu hồi một phiên đăng nhập cụ thể. |
| `DELETE` | `/api/auth/sessions/others` | Đăng xuất khỏi tất cả thiết bị khác. |
| `GET` | `/api/auth/2fa/status` | Kiểm tra trạng thái bật/tắt 2FA TOTP của Admin. |
| `POST` | `/api/auth/2fa/setup` | Khởi tạo secret & QR code TOTP cho Admin. |
| `POST` | `/api/auth/2fa/enable` | Xác nhận OTP để kích hoạt 2FA. |
| `POST` | `/api/auth/2fa/disable` | Tắt 2FA sau khi xác minh. |
| `POST` | `/api/auth/2fa/verify-login` | Xác minh mã OTP bước 2 khi đăng nhập. |

---

## 2. Quản trị Hệ thống & Học vụ (`/api/admin`)

### 2.1. Tổng quan & Audit Log
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | KPI tổng quan toàn hệ thống (chỉ trả học kỳ đang mở `is_active = TRUE` trong bộ lọc). |
| `GET` | `/api/admin/activity-logs` | Tra cứu nhật ký kiểm toán có lọc thời gian, vai trò, hành động, từ khóa. |
| `GET` | `/api/admin/activity-logs/export` | Xuất nhật ký kiểm toán ra file **Excel (`.xlsx`)**. |

### 2.2. Quản lý Người dùng & Import Hàng loạt
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/admin/users` | Danh sách tài khoản (lọc theo vai trò, trạng thái, tìm kiếm). |
| `POST` | `/api/admin/users` | Tạo mới tài khoản người dùng. |
| `PATCH` | `/api/admin/users/:id/status` | Khóa / mở khóa trạng thái tài khoản. |
| `POST` | `/api/admin/users/:id/reset-password` | Cấp lại mật khẩu tạm thời cho người dùng. |
| `GET` | `/api/admin/users/students/template` | Tải biểu mẫu Excel (`.xlsx`) nhập danh sách sinh viên. |
| `POST` | `/api/admin/users/students/import-preview` | Xem trước & kiểm tra lỗi file Excel sinh viên. |
| `POST` | `/api/admin/users/students/import-execute` | Thực thi nhập sinh viên hàng loạt trong transaction. |
| `POST` | `/api/admin/users/students/export-vouchers` | Xuất phiếu tài khoản sinh viên mới tạo ra `.xlsx`. |
| `GET` | `/api/admin/users/teachers/template` | Tải biểu mẫu Excel (`.xlsx`) nhập danh sách giảng viên. |
| `POST` | `/api/admin/users/teachers/import-preview` | Xem trước & kiểm tra lỗi file Excel giảng viên. |
| `POST` | `/api/admin/users/teachers/import-execute` | Thực thi nhập giảng viên hàng loạt. |
| `POST` | `/api/admin/users/teachers/export-vouchers` | Xuất phiếu tài khoản giảng viên ra `.xlsx`. |

### 2.3. Quản lý Học kỳ, Học phần, Lớp & Phân công
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/admin/semesters` | Danh sách tất cả học kỳ (gồm cả học kỳ đã khóa cho trang Quản lý Học kỳ). |
| `GET` | `/api/admin/semesters/:id` | Chi tiết một học kỳ. |
| `POST` | `/api/admin/semesters` | Tạo mới học kỳ. |
| `PATCH` | `/api/admin/semesters/:id` | Cập nhật học kỳ hoặc khóa/mở khóa (`is_active`). |
| `DELETE` | `/api/admin/semesters/:id` | Xóa học kỳ khi chưa có dữ liệu ràng buộc. |
| `GET` | `/api/admin/courses` | Danh sách học phần toàn trường. |
| `POST` | `/api/admin/courses` | Tạo học phần mới (kèm `student_threshold`, `course_target`). |
| `GET` | `/api/admin/courses/:courseId/assignments` | Danh sách giảng viên được phân công cho học phần. |
| `POST` | `/api/admin/courses/:courseId/assignments` | Phân công giảng viên phụ trách học phần. |
| `DELETE` | `/api/admin/academic/assignments/:id` | Hủy phân công giảng viên. |
| `GET` | `/api/admin/academic/teachers` | Danh sách giảng viên phục vụ dropdown phân công. |
| `GET` | `/api/admin/classes` | Danh sách lớp học phần toàn trường. |
| `PATCH` | `/api/admin/classes/:id/reassign` | Điều chuyển giảng viên phụ trách lớp học phần. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/admin/categories(/:id)` | Quản lý danh mục chủ đề. |

---

## 3. Phân hệ Giảng viên & Điều phối Thi (`/api/teacher`)

> Lưu ý: Quản trị viên (`admin`) cũng được ủy quyền gọi các endpoint quản lý bài thi, công bố điểm và báo cáo thuộc nhóm `/api/teacher/*`.

### 3.1. Tổng quan, Hồ sơ, Học kỳ & Danh mục
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/teacher/dashboard` | Thống kê nhanh cho dashboard Giảng viên. |
| `GET` | `/api/teacher/my-assignments` | Danh sách học phần được phân công giảng dạy. |
| `GET` | `/api/teacher/semesters` | Danh sách học kỳ **đang mở** (`is_active = TRUE`). |
| `GET` / `PATCH` | `/api/teacher/profile` | Xem & cập nhật hồ sơ giảng viên. |
| `POST` | `/api/teacher/profile/avatar` | Tải ảnh đại diện. |
| `GET` / `POST` | `/api/teacher/categories` | Xem & tạo danh mục câu hỏi. |

### 3.2. Học phần, CLO, Thành phần đánh giá & Lớp học phần
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` / `POST` | `/api/teacher/courses` | Danh sách & tạo mới học phần. |
| `GET` / `PATCH` / `DELETE` | `/api/teacher/courses/:id` | Chi tiết, cập nhật, xóa học phần. |
| `GET` / `POST` | `/api/teacher/courses/:courseId/clos` | Danh sách & thêm CLO của học phần. |
| `PATCH` / `DELETE` | `/api/teacher/clos/:id` | Cập nhật / xóa CLO. |
| `PUT` | `/api/teacher/courses/:courseId/clos/order` | Sắp xếp lại thứ tự CLO. |
| `GET` / `POST` | `/api/teacher/courses/:courseId/components` | Danh sách & tạo Thành phần đánh giá. |
| `PATCH` / `DELETE` | `/api/teacher/components/:id` | Cập nhật / xóa Thành phần đánh giá. |
| `GET` | `/api/teacher/courses/:courseId/alignment` | Kiểm tra ma trận liên kết Thành phần – CLO – Ngân hàng câu hỏi. |
| `GET` | `/api/teacher/courses/:courseId/clo-banks` | Thống kê độ phủ ngân hàng câu hỏi theo từng CLO. |
| `GET` | `/api/teacher/courses/:courseId/attainment` | Báo cáo tổng hợp mức độ đạt CLO cấp học phần. |
| `GET` | `/api/teacher/courses/:courseId/attainment/export` | Xuất báo cáo đạt CLO học phần ra `.xlsx`. |
| `GET` | `/api/teacher/courses/:courseId/classes-comparison` | So sánh mức độ đạt CLO giữa các lớp học phần. |
| `GET` / `POST` | `/api/teacher/classes` | Danh sách & tạo lớp học phần. |
| `GET` / `PATCH` / `DELETE` | `/api/teacher/classes/:id` | Chi tiết, cập nhật, xóa lớp học phần. |
| `GET` | `/api/teacher/classes/:id/attainment` | Báo cáo đạt CLO theo lớp học phần. |
| `GET` | `/api/teacher/classes/:id/gradebook/export` | Xuất bảng điểm tổng hợp lớp học phần ra `.xlsx`. |
| `GET` / `POST` | `/api/teacher/classes/:id/students` | Danh sách & thêm sinh viên vào lớp. |
| `PATCH` / `DELETE` | `/api/teacher/classes/:id/students/:enrollmentId` | Cập nhật trạng thái cấm thi (`is_banned`, `ban_reason`) hoặc xóa khỏi lớp. |
| `POST` | `/api/teacher/classes/:id/students/:enrollmentId/reset-password` | Đặt lại mật khẩu cho sinh viên trong lớp. |
| `GET` | `/api/teacher/classes/roster/template` | Tải file mẫu Excel nhập danh sách lớp. |
| `POST` | `/api/teacher/classes/:id/roster/import` | Nhập danh sách sinh viên vào lớp từ Excel. |
| `GET` | `/api/teacher/classes/:id/roster/credentials` | Xuất thông tin tài khoản sinh viên của lớp. |
| `GET` | `/api/teacher/classes/students/lookup` | Tra cứu sinh viên theo MSSV/email để thêm nhanh. |

### 3.3. Ngân hàng Câu hỏi & AI Sinh câu hỏi
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` / `POST` | `/api/teacher/questions` | Tra cứu (lọc môn, CLO, độ khó, Bloom) & tạo câu hỏi mới. |
| `GET` / `PATCH` / `DELETE` | `/api/teacher/questions/:id` | Chi tiết, sửa, xóa câu hỏi. |
| `POST` | `/api/teacher/questions/:id/review` | Phê duyệt / phản biện chất lượng câu hỏi. |
| `POST` | `/api/teacher/questions/bulk-create` | Lưu hàng loạt câu hỏi (dùng sau khi duyệt câu hỏi AI sinh). |
| `POST` | `/api/teacher/questions/bulk-assign-clo` | Gắn CLO hàng loạt cho nhiều câu hỏi. |
| `POST` | `/api/teacher/questions/bulk-review` | Duyệt chất lượng hàng loạt. |
| `POST` | `/api/teacher/questions/bulk-delete` | Xóa hàng loạt câu hỏi. |
| `GET` | `/api/teacher/questions/import-template` | Tải file mẫu `.xlsx` nhập ngân hàng câu hỏi. |
| `POST` | `/api/teacher/questions/import-excel` | Nhập ngân hàng câu hỏi từ file Excel. |
| `POST` | `/api/teacher/questions/upload-image` | Tải hình ảnh minh họa cho câu hỏi. |
| `POST` | `/api/teacher/ai/generate-questions` | **Gọi Gemini 2.5 Flash sinh câu hỏi tự động** từ nội dung/tài liệu + ràng buộc CLO & Bloom. |

### 3.4. Đề thi, Ca thi & Công bố điểm
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` / `POST` | `/api/teacher/quizzes` | Danh sách & tạo bài thi (bắt buộc `close_at - open_at > duration`). |
| `GET` / `PATCH` / `DELETE` | `/api/teacher/quizzes/:id` | Xem, cập nhật (kiểm tra cửa sổ ca thi), xóa bài thi. |
| `PUT` | `/api/teacher/quizzes/:id/questions` | Cập nhật danh sách câu hỏi cố định của đề thi. |
| `POST` | `/api/teacher/quizzes/:id/schedule-class` | Lên lịch ca thi cho từng lớp trong kỳ thi chung (bắt buộc `close_at - open_at > duration`). |
| `PUT` | `/api/teacher/quizzes/:id/release-results` | **Công bố / ẩn điểm & đáp án** (dùng được bởi **cả Giảng viên và Admin**). |
| `GET` | `/api/teacher/quizzes/:id/clo-matrix` | Xem ma trận phân bổ CLO của bài thi. |
| `GET` | `/api/teacher/quizzes/:quizId/clo-report` | Báo cáo phân tích CLO & Rubric 4 mức của bài thi. |
| `POST` | `/api/teacher/quizzes/blueprint/availability` | Kiểm tra tồn kho ngân hàng câu hỏi theo ma trận đề. |
| `POST` | `/api/teacher/quizzes/blueprint/sample-preview` | Sinh đề mẫu xem trước từ ma trận đề. |
| `GET` / `POST` | `/api/teacher/quizzes/:quizId/join-code` | Xem / sinh mã tham gia nhanh bài thi. |
| `PUT` | `/api/teacher/quizzes/:quizId/join-code/disable` | Vô hiệu hóa mã tham gia nhanh. |

### 3.5. Báo cáo Thống kê, Phân tích Câu hỏi & Giám sát Trực tiếp
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/teacher/reports` | Danh sách báo cáo tổng hợp (trả kèm cờ `semester_is_active` để lọc học kỳ mở). |
| `GET` | `/api/teacher/reports/export-summary` | Xuất bảng tổng hợp báo cáo ra **Excel (`.xlsx`)**. |
| `GET` | `/api/teacher/reports/:id/attempts` | Danh sách bài làm chi tiết kèm danh sách **Vắng thi** & **Bị cấm thi** (đầy đủ Họ tên, MSSV, lý do). |
| `GET` | `/api/teacher/reports/:id/question-stats` | Thống kê tỷ lệ đúng theo từng câu hỏi. |
| `GET` | `/api/teacher/reports/:quizId/item-analysis` | Phân tích trắc nghiệm cổ điển: **Độ khó ($p$)**, **Độ phân biệt ($D$)**, phân tích nhiễu. |
| `GET` | `/api/teacher/reports/:id/export` | Xuất báo cáo chi tiết bài thi (nhiều sheet) ra `.xlsx`. |
| `GET` | `/api/teacher/reports/:quizId/monitor` | Trạng thái giám sát phòng thi hiện tại. |
| `GET` | `/api/teacher/reports/:quizId/monitor/stream` | Luồng SSE cập nhật giám sát phòng thi theo thời gian thực. |
| `GET` | `/api/teacher/reports/:quizId/security` | Tổng hợp cảnh báo vi phạm của bài thi. |
| `GET` | `/api/teacher/reports/:quizId/security/:attemptId/events` | Dòng thời gian chi tiết sự kiện vi phạm của 1 lượt thi. |
| `POST` | `/api/teacher/reports/:quizId/attempts/:attemptId/invalidate` | Hủy kết quả lượt thi vi phạm nghiêm trọng. |
| `POST` | `/api/teacher/reports/:quizId/attempts/:attemptId/proctor-action` | Gửi thao tác giám thị (cảnh báo / buộc nộp bài). |

---

## 4. Phân hệ Sinh viên (`/api/student-dashboard`)

| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/student-dashboard/summary` | KPI tổng quan sinh viên & thống kê ôn luyện. |
| `GET` | `/api/student-dashboard/exam-timeline` | Lịch thi sắp tới và đang diễn ra. |
| `GET` | `/api/student-dashboard/quizzes` | Danh sách bài thi công khai / lớp học phần. |
| `GET` | `/api/student-dashboard/my-quizzes` | Bài thi thuộc các lớp sinh viên đang ghi danh. |
| `GET` | `/api/student-dashboard/quiz/:id` | Thông tin trước giờ vào thi (cấu hình, trạng thái cấm thi, thời gian mở). |
| `POST` | `/api/student-dashboard/quiz/:id/start` | Bắt đầu làm bài & tạo Snapshot đề bất biến. |
| `POST` | `/api/student-dashboard/quiz/save-answer` | Lưu nháp đáp án theo thời gian thực (auto-save). |
| `POST` | `/api/student-dashboard/quiz/heartbeat` | Duy trì phiên giám sát & phát hiện mở nhiều thiết bị. |
| `POST` | `/api/student-dashboard/quiz/security-event` | Báo cáo sự kiện rời tab / thoát fullscreen. |
| `POST` | `/api/student-dashboard/quiz/:id/submit` | Nộp bài & chấm điểm tự động. |
| `GET` | `/api/student-dashboard/history` | Lịch sử các bài thi đã làm. |
| `GET` | `/api/student-dashboard/quiz/review/:attemptId` | Xem lại bài làm, điểm Rubric & đáp án (sau khi bài thi đã công bố). |
| `GET` | `/api/student-dashboard/gradebook` | Sổ điểm học phần theo thành phần đánh giá (kèm `semesterIsActive` để lọc học kỳ đang mở). |
| `GET` | `/api/student-dashboard/courses/:courseId/clo-radar` | Biểu đồ radar mức độ đạt CLO cá nhân của học phần. |
| `POST` | `/api/student-dashboard/join/lookup` | Tra cứu thông tin mã tham gia nhanh. |
| `POST` | `/api/student-dashboard/join` | Tham gia bài thi/lớp bằng mã nhanh. |
| `PATCH` | `/api/student-dashboard/profile` | Cập nhật thông tin cá nhân sinh viên. |
| `PATCH` | `/api/student-dashboard/profile/password` | Đổi mật khẩu sinh viên. |
| `POST` | `/api/student-dashboard/profile/avatar` | Tải ảnh đại diện sinh viên. |

---

## 5. Thông báo, Tham gia nhanh & Liên hệ

| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/notifications/` | Danh sách thông báo của người dùng hiện tại. |
| `GET` | `/api/notifications/unread-count` | Số lượng thông báo chưa đọc. |
| `GET` | `/api/notifications/stream` | Luồng SSE đẩy thông báo mới thời gian thực. |
| `PATCH` | `/api/notifications/:id/read` | Đánh dấu đã đọc một thông báo. |
| `PATCH` | `/api/notifications/read-all` | Đánh dấu đã đọc toàn bộ thông báo. |
| `GET` | `/api/join/:code` | Kiểm tra mã tham gia bài thi công khai. |
| `POST` | `/api/contact/` | Gửi tin nhắn liên hệ từ trang chủ. |
