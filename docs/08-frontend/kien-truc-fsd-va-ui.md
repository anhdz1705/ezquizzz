# Kiến trúc Frontend (FSD) & Hệ thống Giao diện (UX/UI)

> Phản ánh kiến trúc thực tế tại thư mục `src/` sử dụng **React 19.2**, **Vite 7.3**, **React Router 7.18**, **Tailwind CSS 4.2**, **Recharts 3.7** và **KaTeX 0.18.9**.

---

## 1. Cấu trúc thư mục theo Feature-Sliced Design (FSD)

```text
src/
├── app/            # Khởi tạo ứng dụng, Providers (Auth, Toast, Theme), Router trung tâm
├── pages/          # Các trang hoàn chỉnh theo vai trò (admin/, teacher/, student/, auth/, public/)
│   ├── admin/      # Cổng Quản trị viên (AdminDashboardPage + CSS module)
│   ├── teacher/    # Cổng Giảng viên (TeacherDashboardPage + 26 stylesheet phân lớp)
│   └── student/    # Cổng Sinh viên (StudentDashboardPage, Phòng thi trực tuyến, Xem lại bài)
├── features/       # Các tính năng nghiệp vụ độc lập (UI + hooks + logic)
│   ├── admin/      # overview/, academic/, users/, activity-logs/, security-2fa/
│   ├── teacher/    # overview/, quiz-builder/, quiz-management/, question-bank/, ai-generator/,
│   │               # reports/, course-outcomes/, classes/, monitor/
│   └── student/    # dashboard-overview/, exam-room/, gradebook/, smart-review/
├── entities/       # Thực thể dùng chung & kiểu dữ liệu miền nghiệp vụ
├── shared/         # API client (Axios/Fetch + auto refresh token), UI primitives, hooks, utils
└── test/           # Bộ kiểm thử giao diện & nghiệp vụ Frontend (Vitest + Testing Library)
```

---

## 2. Thiết kế 3 Cổng Người dùng (Portals)

| Cổng | Đường dẫn chính | Thành phần nổi bật |
| --- | --- | --- |
| **Admin Portal** | `/admin/*` | Tổng quan KPI toàn trường & Hàng đợi hành động (`Công bố điểm`), Quản lý Học vụ (Học kỳ / Học phần / Lớp / Phân công), Quản lý Tài khoản + Import Excel, Báo cáo Thống kê toàn trường (mặc định chế độ **Theo môn**), Nhật ký kiểm toán (Audit Log + Export `.xlsx`), Bảo mật 2FA. |
| **Teacher Portal** | `/teacher/*` | Tổng quan giảng dạy, Quản lý Học phần & CLO, Ngân hàng Câu hỏi + **AI Sinh câu hỏi (Gemini)**, Trình tạo Đề thi theo bước (`TeacherQuizWizard`), Giám sát phòng thi thời gian thực (SSE), Báo cáo Chi tiết bài thi (CLO, Rubric 4 mức, Phân tích câu hỏi $p$/$D$, Danh sách Đã thi/Vắng/Cấm thi), Báo cáo Đạt CLO Học phần. |
| **Student Portal** | `/student/*` | 4 tab học vụ tinh gọn: Tổng quan & Lịch thi, Bài thi của tôi, Bảng điểm & Lịch sử (gộp sổ điểm, lịch sử thi, lọc học kỳ đang mở & biểu đồ Radar CLO), Hồ sơ cá nhân; kết hợp Phòng thi Trực tuyến (đồng hồ đếm ngược, auto-save, cảnh báo rời tab, hỗ trợ KaTeX) và Xem lại bài làm. |

---

## 3. Các chuẩn UX/UI & Tinh chỉnh Trải nghiệm đã hoàn thiện

1. **Tải trang mượt mà không chớp chữ thô (Skeleton Loading)**:
   - Khi tải lại trang (F5) tại **Báo cáo & Thống kê**, hệ thống hiển thị khối Skeleton chuyển động thay vì chữ `"Đang tải báo cáo..."` trần, đồng thời mặc định chế độ **Theo môn** cho cả Admin và Giảng viên.
2. **Tránh nháy cảnh báo giả khi tải dữ liệu bất đồng bộ**:
   - Trong trình tạo bài thi (`TeacherQuizWizard`), khi chọn Học phần, hệ thống giữ trạng thái tải mượt (`Đang tải thành phần đánh giá...`) trước khi hiển thị thông báo trung tính nếu học phần thực sự chưa khai báo thành phần đánh giá — loại bỏ hoàn toàn hiện tượng nháy khung cảnh báo vàng gây khó chịu.
3. **Tooltip bảng phân tích không chồng chéo chữ**:
   - Các cột chỉ số trắc nghiệm **Độ khó ($p$)** và **Độ phân biệt ($D$)** trong `ItemAnalysisSection` sử dụng tooltip mở phía dưới tiêu đề (`z-index` cao, căn gọn không cắt mép) giải thích rõ thang đo.
4. **Nhất quán bộ lọc Học kỳ toàn hệ thống**:
   - Mọi dropdown/bộ lọc học kỳ ở Admin, Giảng viên và Sinh viên chỉ hiển thị học kỳ **đang mở** (`is_active = true`); học kỳ đã khóa chỉ xuất hiện trong bảng Quản lý Học kỳ của Admin.
5. **Tối ưu mật độ thông tin trên Báo cáo**:
   - Lược bỏ bảng trùng lặp tiêu chí Rubric bằng cách tích hợp thẳng tỷ lệ đạt `%` lên thanh chuyển tab tiêu chí của Rubric Strip.
   - Thu gọn tinh tế lưu ý phương pháp luận cỡ mẫu ($n < 30$) thành nút mở/đóng gọn gàng để không làm nhiễu bảng điểm chính.
6. **Xuất dữ liệu chuyên nghiệp**:
   - Thống nhất toàn hệ thống sử dụng định dạng **Excel (`.xlsx`)** có định dạng bảng biểu, không xuất file CSV thô.
