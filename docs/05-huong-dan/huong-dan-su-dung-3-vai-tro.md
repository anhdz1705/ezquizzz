# Hướng dẫn Sử dụng Hệ thống theo 3 Vai trò

> Quy trình chuẩn phản ánh chính xác giao diện và nghiệp vụ mới nhất của **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi**.

---

## 1. Quản trị viên (Admin / Phòng Khảo thí)

1. **Thiết lập Học kỳ & Học phần (`Quản lý Học vụ`)**:
   - Tạo học kỳ mới và kích hoạt (`Đang mở`). Khi kết thúc học kỳ, bấm **Khóa học kỳ** — học kỳ đã khóa vẫn hiện tại bảng Quản lý Học kỳ để tra cứu hoặc mở lại, nhưng sẽ **tự động ẩn khỏi toàn bộ bộ lọc** trên toàn hệ thống.
   - Tạo học phần, thiết lập **Ngưỡng đạt sinh viên (`student_threshold`, VD: 50% hoặc 60%)** và **Chỉ tiêu đạt học phần (`course_target`, VD: 70%)**.
   - Khai báo Chuẩn đầu ra (`CLO1`, `CLO2`…) và các Thành phần đánh giá (Giữa kỳ, Cuối kỳ…).
2. **Tổ chức Lớp học phần & Tài khoản**:
   - Tạo hoặc nhập danh sách sinh viên/giảng viên từ file Excel (`.xlsx`) kèm xuất phiếu tài khoản.
   - Tạo lớp học phần theo học kỳ đang mở, phân công giảng viên phụ trách và nhập danh sách sinh viên lớp.
3. **Giám sát, Báo cáo Toàn trường & Công bố điểm (`Báo cáo & Thống kê`)**:
   - Màn hình Báo cáo mặc định hiển thị theo chế độ **Theo môn** giúp đối chiếu nhanh giữa các lớp học phần.
   - Xem chi tiết từng bài thi: danh sách Đã thi, **Vắng thi**, **Bị cấm thi** (đầy đủ Họ tên, MSSV, lý do), biểu đồ CLO, phổ Rubric 4 mức và phân tích câu hỏi ($p$, $D$).
   - **Công bố điểm & đáp án**: Admin có thể trực tiếp bấm **Trả điểm & đáp án** ngay trên báo cáo bài thi hoặc từ hàng đợi việc cần xử lý ở trang Tổng quan.
   - Xuất báo cáo tổng hợp, báo cáo chi tiết và **Nhật ký kiểm toán (Audit Log)** ra file **Excel (`.xlsx`)**.

---

## 2. Giảng viên (Teacher)

1. **Quản lý Ngân hàng Câu hỏi & AI Sinh câu hỏi**:
   - Thêm câu hỏi thủ công (hỗ trợ công thức toán **KaTeX** và hình ảnh), nhập hàng loạt từ mẫu Excel, gắn độ khó, bậc Bloom và **CLO**.
   - Sử dụng tab **AI Sinh câu hỏi**: tải tài liệu học tập (`PDF`, `DOCX`, `TXT`) hoặc dán nội dung bài giảng, chọn CLO/Bloom/số lượng câu, để **Gemini 2.5 Flash** sinh bộ câu hỏi kèm giải thích, sau đó biên tập và lưu trực tiếp vào ngân hàng.
2. **Tạo Đề thi & Cấu hình Ca thi (`Tạo bài thi mới`)**:
   - Chọn Học phần → hệ thống tự động tải danh sách Thành phần đánh giá tương ứng.
   - Thiết lập thời lượng làm bài (`duration`) và khung giờ mở – đóng ca thi (`open_at` → `close_at`). Lưu ý: **khoảng thời gian mở ca thi bắt buộc phải lớn hơn thời gian làm bài**.
   - Chọn câu hỏi cố định hoặc thiết lập **Ma trận rút đề động theo CLO & độ khó** để trộn nhiều mã đề.
   - Hệ thống tự động căn chỉnh mức 1 thang Rubric 4 mức theo ngưỡng đạt của học phần.
3. **Quản lý Lớp, Giám sát Thi & Báo cáo**:
   - Quản lý sinh viên lớp, đánh dấu **Cấm thi** kèm lý do nếu sinh viên vi phạm quy chế học vụ.
   - Theo dõi phòng thi trực tiếp (Live Monitor), nhận cảnh báo chuyển tab / mở nhiều thiết bị theo thời gian thực.
   - Bấm **Trả điểm & đáp án** để công bố điểm cho sinh viên (cả Giảng viên và Admin đều thực hiện được).
   - Xem báo cáo **Đạt CLO học phần** và xuất báo cáo Excel (`.xlsx`).

---

## 3. Sinh viên (Student)

1. **Theo dõi Lịch thi & Vào phòng thi**:
   - Xem các bài thi sắp tới / đang mở trên trang Tổng quan hoặc mục **Bài thi của tôi**, hoặc nhập mã tham gia nhanh nếu giảng viên cấp.
   - Nếu bị cấm thi ở lớp học phần, hệ thống thông báo rõ trạng thái và lý do.
2. **Làm bài thi Trực tuyến**:
   - Đề thi được trộn câu hỏi và phương án độc lập cho từng sinh viên.
   - Đáp án được **lưu nháp tự động** sau mỗi thao tác chọn; có thể đánh dấu cờ câu hỏi cần xem lại và theo dõi đồng hồ đếm ngược đồng bộ từ máy chủ.
   - Hạn chế chuyển tab/cửa sổ để không bị ghi nhận cảnh báo giám sát.
3. **Xem kết quả, Bảng điểm & Lịch sử thi**:
   - Sau khi Giảng viên hoặc Admin **công bố điểm**, sinh viên xem được điểm tổng, xếp loại Rubric 4 mức, đáp án đúng kèm lời giải chi tiết và biểu đồ Radar CLO từng môn.
   - Tra cứu tập trung tại tab **Bảng điểm & Lịch sử** và lọc nhanh theo học kỳ đang mở.
