# Ma trận Phân quyền (RBAC)

> Tài liệu tổng hợp quyền truy cập và phạm vi dữ liệu giữa 3 vai trò (`admin`, `teacher`, `student`) trong **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi**. Xem thêm chi tiết kỹ thuật tại [authorization-matrix.md](../authorization-matrix.md).

---

## 1. Nguyên tắc phân quyền

1. **Xác thực bắt buộc**: Mọi API nghiệp vụ yêu cầu Bearer JWT hợp lệ (`authMiddleware`) kèm kiểm tra phiên hoạt động trong `auth_sessions`.
2. **Phân quyền theo vai trò (`requireRole`)**: Tách biệt rõ các nhóm đường dẫn `/api/admin/*`, `/api/teacher/*`, `/api/student/*`.
3. **Phân quyền theo phạm vi sở hữu dữ liệu (Row-Level / Ownership Scope)**:
   - **Admin** có quyền quản trị toàn hệ thống, đồng thời kế thừa các nghiệp vụ điều phối thi và **công bố điểm** (`release-results`) trên mọi bài thi.
   - **Teacher** chỉ được xem/sửa ngân hàng câu hỏi, lớp học phần, bài thi và báo cáo thuộc các học phần/lớp được phân công (`course_teacher_assignments`) hoặc do chính mình tạo.
   - **Student** chỉ được truy cập lớp học phần đang theo học (`class_enrollments`), bài thi được giao cho lớp mình, và kết quả của chính mình (không xem bài của sinh viên khác).

---

## 2. Ma trận phân quyền theo chức năng

| Phân hệ / Chức năng | Admin | Giảng viên | Sinh viên | Ghi chú nghiệp vụ |
| --- | :---: | :---: | :---: | --- |
| **Đăng nhập / Quên mật khẩu / Hồ sơ cá nhân** | Có | Có | Có | Hỗ trợ 2FA TOTP cho Admin |
| **Quản lý Tài khoản (tạo, khóa, đổi vai trò, reset mật khẩu)** | Có | Không | Không | Có giới hạn bảo vệ tài khoản Admin gốc |
| **Quản lý Học kỳ (tạo, sửa, khóa/mở khóa)** | Có | Chỉ xem HK mở | Chỉ xem HK mở | Học kỳ đã khóa (`is_active = false`) bị ẩn ở mọi bộ lọc |
| **Quản lý Học phần, CLO, Thành phần đánh giá** | Toàn quyền | Xem / đề xuất theo phân công | Xem mô tả CLO môn học | Ngưỡng đạt (`student_threshold`) cấu hình ở Học phần |
| **Quản lý Lớp học phần & Phân công giảng dạy** | Toàn quyền | Xem lớp được phân công | Xem lớp đang học | Hỗ trợ import Excel (`.xlsx`) |
| **Quản lý Danh sách sinh viên lớp & Cấm thi** | Toàn quyền | Lớp được phân công | Không | Lưu lý do cấm thi (`ban_reason`), hiển thị trong Báo cáo |
| **Ngân hàng câu hỏi (CRUD, Import/Export `.xlsx`)** | Toàn quyền | Học phần được phân công | Không | Lưu lịch sử truy cập `question_access_logs` |
| **AI sinh câu hỏi (Gemini 2.5 Flash)** | Có | Có | Không | Lưu vết prompt/kết quả tại `ai_question_generations` |
| **Tạo / Chỉnh sửa Đề thi & Cấu hình ca thi** | Toàn quyền | Bài thi của mình / lớp phụ trách | Không | Ràng buộc bắt buộc `close_at - open_at > duration` |
| **Tổ chức Kỳ thi chung (`common_exam`)** | Toàn quyền | Theo cấu hình phân công | Tham gia làm bài | Hỗ trợ gộp nhiều lớp học phần |
| **Công bố điểm & đáp án (`release-results`)** | **Có** | **Có** | Không | **Cả Admin và Giảng viên đều có thể công bố/ẩn điểm** |
| **Làm bài thi trực tuyến & Lưu nháp tự động** | Không | Xem trước đề | **Có** | Bị chặn nếu bị cấm thi hoặc ngoài khung giờ ca thi |
| **Giám sát phòng thi trực tiếp (Live Monitor)** | Toàn bộ ca thi | Ca thi phụ trách | Không | Theo dõi trạng thái làm bài & cảnh báo vi phạm |
| **Xem Báo cáo thống kê, CLO, Rubric, Phân tích câu hỏi** | Toàn trường | Bài thi / lớp phụ trách | Chỉ xem kết quả cá nhân | Mặc định xem **Theo môn** (`grouped`), xuất `.xlsx` |
| **Bảng điểm & Lịch sử thi cá nhân** | Không | Không | **Có** | Thống kê điểm bài thi, chi tiết bài làm & mức đạt CLO cá nhân |
| **Nhật ký kiểm toán hệ thống (Audit Log + Export `.xlsx`)** | **Có** | Không | Không | Ghi nhận đầy đủ thao tác quản trị & học vụ |
