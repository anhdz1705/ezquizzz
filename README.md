# HỆ THỐNG THI TRẮC NGHIỆM TRỰC TUYẾN TÍCH HỢP AI SINH CÂU HỎI

<p align="center">
  <img src="public/logo.png" alt="Logo Hệ thống Thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi" width="92" height="92" style="border-radius: 18px;" />
</p>

<p align="center">
  <strong>Nền tảng tổ chức thi trắc nghiệm trực tuyến dành cho bậc Đại học — tích hợp AI (Gemini RAG-lite) sinh câu hỏi từ tài liệu học thuật, quy trình phản biện ngân hàng đề hai bước, giám sát chống gian lận thời gian thực (SSE) và đo lường Chuẩn đầu ra (CLO) – Rubric theo mô hình OBE.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white" alt="React 19.2" />
  <img src="https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white" alt="Vite 7.3" />
  <img src="https://img.shields.io/badge/TailwindCSS-4.2-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind CSS 4.2" />
  <img src="https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white" alt="Express 4.21" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Gemini_AI-RAG--lite-4285F4?logo=google&logoColor=white" alt="Gemini AI" />
</p>

---

## 1. Giới thiệu Đề tài

**HỆ THỐNG THI TRẮC NGHIỆM TRỰC TUYẾN TÍCH HỢP AI SINH CÂU HỎI** được xây dựng nhằm số hóa và khép kín toàn bộ quy trình khảo thí tại trường Đại học, giải quyết 4 bài toán trọng tâm:

1. **Quản trị học vụ & phân quyền 3 cổng tách bạch (`Admin` · `Giảng viên` · `Sinh viên`)**:
   - Tổ chức theo phân cấp chuẩn đại học: **Học kỳ & Năm học (hỗ trợ khóa/mở) → Học phần & Chuẩn đầu ra (CLO) → Thành phần đánh giá & Trọng số → Hội đồng Ngân hàng đề (`Biên soạn` / `Phản biện`) → Lớp học phần (`Giảng viên giảng dạy`) → Ca thi & Mã đề cố định (`MĐ-01`, `MĐ-02`, ...)**.
   - Kiểm soát xung đột lợi ích: giảng viên biên soạn không tự phê duyệt câu hỏi của chính mình; học kỳ đã khóa tự động ẩn khỏi toàn bộ bộ lọc tác nghiệp.
2. **Tích hợp AI sinh câu hỏi học thuật từ tài liệu (Gemini RAG-lite)**:
   - Hỗ trợ trích xuất trực tiếp tài liệu `.pdf` (`pdfjs-dist`), `.docx` (`mammoth`) lên tới 300.000 ký tự (~100–150 trang).
   - Tự động nhận diện ngôn ngữ (Tiếng Việt / Tiếng Anh / Song ngữ), áp dụng phân bố độ khó hỗn hợp, chuẩn hóa công thức toán học LaTeX, hậu kiểm chống ảo giác (citation grounding), lọc câu rác mục lục/tác giả và hỗ trợ sinh 4 dạng câu hỏi (*Một đáp án*, *Nhiều đáp án*, *Đúng/Sai*, *Điền khuyết*).
   - Hỗ trợ soạn thảo đa phương tiện: công thức toán học **KaTeX**, khối **code**, **hình ảnh minh họa** (tải lên hoặc dán trực tiếp `Ctrl+V`) và nhập hàng loạt bằng **Excel (`.xlsx`)**.
3. **Tổ chức thi trực tuyến an toàn & Giám sát thời gian thực (SSE)**:
   - Cấp phát cân bằng mã đề cố định (chênh lệch giữa các mã đề $\le 1$), xáo trộn câu hỏi/đáp án, đóng băng bản chụp đề thi (`attempt_*_snapshots`) để đảm bảo tính bất biến điểm số.
   - Ràng buộc nghiệp vụ chặt chẽ: khoảng thời gian mở ca thi phải lớn hơn thời gian làm bài; hỗ trợ cấm thi theo từng lớp học phần; tự động lưu bài và chống gian lận (rời tab, thoát toàn màn hình, mất tín hiệu, phát hiện đa thiết bị) kèm phòng giám sát **Server-Sent Events (SSE)** cho phép cộng bù giờ, mở khóa, cấp mã cứu hộ 1 lần hoặc thu bài cưỡng bức.
4. **Đo lường OBE (CLO – Rubric) & Phân tích Tâm trắc học (Psychometrics)**:
   - Thang điểm hệ 10 thống nhất toàn hệ thống (không dùng điểm chữ), tính điểm trung bình học phần theo **trọng số thành phần đánh giá**.
   - Tự động đánh giá Phổ Rubric 4 mức theo tiêu chí, tỷ lệ đạt CLO ($R$ vs chỉ tiêu lớp $\tau$ và ngưỡng cá nhân $\theta$), lọc nhanh sinh viên chưa đạt CLO, danh sách vắng thi / bị cấm thi và công bố điểm linh hoạt (cả Admin và Giảng viên).
   - Phân tích chất lượng đề thi bằng hệ số tin cậy **KR-20**, độ khó thực tế ($p$) đối chiếu thiết kế, độ phân biệt ($D$ — nhóm 27% trên/dưới), phân tích phương án nhiễu và biểu đồ **Tương quan Thời gian – Điểm số**; Phòng Khảo thí (Admin) xem chi tiết câu hỏi cần chú ý và chỉnh sửa trực tiếp vào ngân hàng đề, trong khi Giảng viên phụ trách lớp chỉ xem thống kê tổng hợp chất lượng đề (ẩn nguyên văn câu hỏi/đáp án để bảo mật kho đề).
   - Toàn bộ xuất/nhập dữ liệu thống nhất định dạng **Excel (`.xlsx` via ExcelJS)**: bảng điểm chi tiết kèm danh sách vắng/cấm thi & 3 chữ ký biên bản, báo cáo tổng hợp khảo thí, bảng điểm lớp, phiếu bàn giao tài khoản, nhật ký kiểm toán.

---

## 2. Công nghệ sử dụng

| Tầng | Công nghệ chính |
|---|---|
| **Frontend** | React 19.2, Vite 7.3, React Router 7, Tailwind CSS 4.2, Recharts 3.7, KaTeX 0.18, Lucide React, PDF.js, Mammoth, React Toastify |
| **Backend** | Node.js 20+, Express 4.21, Joi 18.2, Helmet 8, Express Rate Limit 8, JWT (Access + Refresh Session + 2FA TOTP Admin), Nodemailer, Node-cron, ExcelJS 4.4 |
| **AI Pipeline** | Google GenAI SDK (`@google/genai` — Gemini 2.5 Flash), RAG-lite chunking & grounding, Concurrency Guard |
| **Cơ sở dữ liệu** | PostgreSQL 16 (`pg` Pool + bộ chuyển đổi tương thích tham số hóa + hệ thống Migration quản lý phiên bản) |
| **Kiểm thử & Chất lượng** | Vitest 4.1 + Testing Library (Frontend), Node Test Runner Integration Suite 196 test trên CSDL cô lập (Backend), ESLint 9 |

---

## 3. Cấu trúc thư mục dự án

```text
ezquizzz/
├── public/                 # Tài nguyên tĩnh (logo, favicon)
├── src/                    # Mã nguồn Frontend (Feature-Sliced Design)
│   ├── app/                # Router, Providers, Guard theo vai trò
│   ├── pages/              # Các trang cấp cổng (Admin, Teacher, Student, Auth) + CSS theo module
│   ├── widgets/            # Shell điều hướng (Sidebar, Topbar, Notification bell)
│   ├── features/           # Các phân hệ nghiệp vụ tách biệt (admin/, teacher/, student/, auth/)
│   ├── shared/             # API client, SSE helper, MathRenderer (KaTeX/Code/Image), UI dùng chung
│   └── test/               # Bộ test giao diện Vitest
├── server/                 # Mã nguồn Backend (Modular Monolith)
│   ├── migrations/         # Lịch sử schema PostgreSQL (idempotent)
│   ├── scripts/            # Migration runner, backup DB, seed demo, eval AI
│   ├── src/
│   │   ├── config/         # Cấu hình môi trường & bảo mật
│   │   ├── http/           # Cổng routes (admin, teacher, student, auth, notifications), middleware, Joi schemas
│   │   ├── infrastructure/ # PostgreSQL pool, SQL converter, mail, cron jobs
│   │   ├── modules/        # 12+ module nghiệp vụ (academic, outcomes, questions, ai, quizzes, attempts, reports, dashboards, activity, users, auth, notifications)
│   │   └── shared/         # Helper chung, activity log, uploads
│   └── test/               # 196 integration & contract tests (apiRouteManifest)
├── docs/                   # Bộ tài liệu kỹ thuật đầy đủ theo chuẩn thư mục
└── package.json            # Scripts chạy dev, lint, build, test
```

---

## 4. Cài đặt & Khởi chạy nhanh

### Yêu cầu môi trường
- **Node.js** `>= 20.x` và **npm** `>= 10.x`
- **PostgreSQL** `>= 15` (khuyến nghị PostgreSQL 16)
- *(Tùy chọn cho tính năng AI)*: **Google Gemini API Key** (`GEMINI_API_KEY`)

### Các bước cài đặt
```bash
# 1. Cài đặt phụ thuộc Frontend & Backend
npm install
npm install --prefix server

# 2. Cấu hình biến môi trường Backend
# Tạo file server/.env dựa trên server/.env.example (điền DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, GEMINI_API_KEY)

# 3. Chạy migration khởi tạo cơ sở dữ liệu PostgreSQL
npm run db:migrate --prefix server

# 4. Khởi chạy đồng thời Backend (http://localhost:5000) và Frontend (http://localhost:5173)
npm run dev:full
```

### Kiểm thử & Build kiểm chứng
```bash
npm run lint           # Kiểm tra quy tắc ESLint toàn dự án
npm run test           # Chạy bộ test Frontend (Vitest)
npm run build          # Đóng gói bản production Frontend (Vite)
npm run test:backend   # Chạy 196 integration & contract tests trên DB test cô lập
npm run verify         # Chạy tuần tự toàn bộ lint -> test -> build -> test:backend
```

---

## 5. Tài liệu hệ thống chi tiết

Toàn bộ tài liệu kỹ thuật được tổ chức trong thư mục [`docs/`](docs/README.md):

| Thư mục / Tài liệu | Nội dung |
|---|---|
| [`docs/README.md`](docs/README.md) | Mục lục tổng quan toàn bộ tài liệu dự án |
| [`docs/TIEN-DO-DU-AN.md`](docs/TIEN-DO-DU-AN.md) | Tiến độ hoàn thành các phân hệ & kiểm chứng chất lượng |
| [`docs/01-phan-tich/`](docs/01-phan-tich/README.md) | Phân tích yêu cầu nghiệp vụ, luồng tổ chức kỳ thi, ma trận phân quyền |
| [`docs/02-tong-quan/`](docs/02-tong-quan/README.md) | Kiến trúc tổng thể hệ thống, mô hình 3 cổng & luồng dữ liệu |
| [`docs/03-database/`](docs/03-database/README.md) | Thiết kế CSDL PostgreSQL (36 bảng), ERD & chiến lược Snapshot bất biến |
| [`docs/04-api/`](docs/04-api/README.md) | Đặc tả 160 REST/SSE endpoints theo từng cổng nghiệp vụ |
| [`docs/05-huong-dan/`](docs/05-huong-dan/README.md) | Hướng dẫn cài đặt chi tiết & tài liệu sử dụng cho Admin, Giảng viên, Sinh viên |
| [`docs/06-deployment/`](docs/06-deployment/README.md) | Hướng dẫn triển khai Production, bảo mật, biến môi trường & sao lưu |
| [`docs/07-algorithms/`](docs/07-algorithms/README.md) | Thuật toán OBE (CLO – Rubric – Trọng số), Tâm trắc học (KR-20, $p$, $D$), Cân bằng mã đề & Pipeline AI RAG-lite |
| [`docs/08-frontend/`](docs/08-frontend/README.md) | Kiến trúc Frontend (FSD), định tuyến, MathRenderer (KaTeX/Code/Image), biểu đồ & kiểm thử UI |
| [`docs/adr/`](docs/adr/README.md) | Nhật ký quyết định kiến trúc (Architecture Decision Records) |
