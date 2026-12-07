# Tiến độ Dự án — HỆ THỐNG THI TRẮC NGHIỆM TRỰC TUYẾN TÍCH HỢP AI SINH CÂU HỎI

**Trạng thái tổng thể**: Hoàn thiện toàn bộ nghiệp vụ lõi, giao diện 3 cổng, tích hợp AI sinh câu hỏi, báo cáo OBE – Tâm trắc học, xuất/nhập Excel toàn hệ thống và vượt qua 100% kiểm thử tự động.

---

## 1. Bảng tổng hợp tiến độ theo phân hệ

| STT | Phân hệ | Tính năng cốt lõi đã hoàn thành | Trạng thái |
|---:|---|---|---|
| 1 | **Xác thực & Bảo mật** | JWT Access/Refresh Session, đăng xuất thiết bị khác, Google OAuth, quên/đặt lại mật khẩu qua Email, 2FA TOTP cho Admin, Rate-limit & Helmet | Hoàn thành |
| 2 | **Quản trị Học vụ (Admin)** | Quản lý Học kỳ (mở/khóa — ẩn học kỳ đã khóa khỏi toàn bộ bộ lọc), Học phần & CLO, Thành phần đánh giá & Trọng số, Phân công Hội đồng đề (`author`/`reviewer`), Quản lý Lớp học phần & nạp danh sách SV/GV từ Excel | Hoàn thành |
| 3 | **Ngân hàng câu hỏi & Phản biện** | 4 định dạng câu hỏi, RichText hỗ trợ công thức KaTeX, khối code, tải/dán ảnh minh họa, gắn CLO & Bloom, nhập từ Excel, quy trình thẩm định 2 bước tách bạch tác giả – phản biện | Hoàn thành |
| 4 | **Tích hợp AI sinh câu hỏi** | Gemini 2.5 Flash + RAG-lite trích xuất PDF/DOCX (≤ 300.000 ký tự), nhận diện ngôn ngữ Anh/Việt/Song ngữ, ma trận độ khó, chuẩn hóa LaTeX, hậu kiểm grounding & lọc câu rác | Hoàn thành |
| 5 | **Tổ chức thi & Đề thi cố định** | Wizard tạo đề theo ma trận CLO/Bloom, tự đồng bộ ngưỡng Rubric theo học phần, ràng buộc khoảng mở ca thi > thời gian làm bài, sinh nhiều mã đề cố định (`MĐ-01`, `MĐ-02`, ...), cấp phát cân bằng mã đề, kiểm soát cấm thi & mã tham gia xoay vòng | Hoàn thành |
| 6 | **Làm bài thi & Chống gian lận** | Giao diện thi responsive, tự lưu đáp án, đánh dấu phân vân, đóng băng snapshot câu hỏi/đáp án, ghi nhận rời tab/toàn màn hình/mất kết nối/đa thiết bị, Phòng thi trực tiếp SSE (cộng bù giờ, mở khóa, mã cứu hộ, thu bài cưỡng bức) | Hoàn thành |
| 7 | **Chấm điểm, Công bố & Bảng điểm SV** | Chấm tự động hệ 10, công bố điểm linh hoạt (Admin & Giảng viên), Bảng điểm tổng hợp theo trọng số thành phần, in phiếu điểm A4, biểu đồ năng lực CLO (khi học phần cho phép) | Hoàn thành |
| 8 | **Báo cáo OBE & Tâm trắc học** | Dashboard điều hành theo học kỳ, Đối sánh điểm TB giữa các lớp cùng học phần, Phổ Rubric 4 mức theo tiêu chí, Đo lường CLO ($R$ vs $\tau$, lọc SV chưa đạt), Danh sách vắng/cấm thi, Phân tích câu hỏi (KR-20, độ khó $p$, độ phân biệt $D$, phương án nhiễu, tương quan Thời gian–Điểm số), ẩn nội dung câu hỏi cho Admin | Hoàn thành |
| 9 | **Xuất/Nhập Excel toàn hệ thống** | ExcelJS `.xlsx` cho: Bảng điểm ca thi & CLO (kèm DS vắng/cấm thi & 3 chữ ký), Báo cáo tổng hợp khảo thí, Bảng điểm lớp học phần, Báo cáo OBE học phần, Nhật ký kiểm toán, Phiếu bàn giao tài khoản & Mẫu nhập câu hỏi/danh sách | Hoàn thành |
| 10 | **Kiểm thử & Tài liệu** | ESLint (0 lỗi), Vitest Frontend Tests, Vite Production Build, 196 Backend Integration & Contract Tests, Bộ tài liệu `docs/` & `README.md` | Hoàn thành |

---

## 2. Kết quả kiểm chứng gần nhất

- **ESLint (`npm run lint`)**: Đạt (0 lỗi, 0 cảnh báo).
- **Frontend Unit/Integration Tests (`vitest`)**: Đạt 100% các suite trọng yếu (Student Gradebook, Teacher Reports Overview, Report Detail Components, Rubric & Ban, Admin Dashboard Smoke).
- **Backend Integration & Contract Tests (`npm run test:backend`)**: **196 / 196 passed** trên cơ sở dữ liệu PostgreSQL test cô lập (`ezquizz_test`), xác thực toàn bộ 162 route trong `apiRouteManifest.js`.
- **Production Build (`npm run build`)**: Đóng gói thành công bằng Vite 7.3.
