# EZQuizz — Hệ Thống Khảo Thí Trực Tuyến & Đo Lường Chuẩn Đầu Ra (CLO / OBE)

<p align="center">
  <img src="public/logo.png" alt="EZQuizz Logo" width="100" height="100" style="border-radius: 18px;" />
</p>

<p align="center">
  <strong>Nền tảng tổ chức thi trắc nghiệm trực tuyến tập trung, giám sát chống gian lận và đánh giá chuẩn đầu ra môn học dành cho Trường Đại học, Khoa và Bộ môn.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/TailwindCSS-4.2-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Gemini_AI-2.5_Flash-4285F4?logo=google&logoColor=white" alt="Gemini AI" />
</p>

---

## 1. Tổng quan Hệ thống

**EZQuizz** là đồ án tốt nghiệp xây dựng hệ thống khảo thí đại học theo hướng giáo dục dựa trên chuẩn đầu ra (**OBE - Outcome-Based Education**), giải quyết 4 bài toán trọng tâm:

- **Quản trị đào tạo đồng bộ:** Tổ chức theo cấu trúc Học kỳ ➔ Học phần (Môn học) ➔ Lớp học phần ➔ Phân công giảng viên.
- **Khảo thí bảo mật & Chống gian lận:** Khóa toàn màn hình (Full-screen), giám sát chuyển tab/mất focus, đóng băng đề thi (Immutable Attempt Snapshot), xáo trộn đề ngẫu nhiên cố định theo từng thí sinh và tự động lưu đáp án chống mất kết nối.
- **Đo lường chuẩn đầu ra (CLO):** Gắn câu hỏi với ma trận CLO, tự động thống kê mức độ đạt chuẩn của sinh viên và lớp học phần qua biểu đồ Radar.
- **Trợ lý AI Gemini (RAG-lite):** Phân tích tài liệu học phần dài, sinh câu hỏi theo ma trận nhận thức, lọc trùng lặp, hỗ trợ công thức Toán LaTeX và hình vẽ vector SVG.

---

## 2. Tính năng Chính theo Cổng (Portals)

### Cổng Sinh viên (`/login`)
- Đăng nhập bằng **MSSV / Email** hoặc Google; bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.
- Vào phòng thi qua **Mã tham gia (Join Code)** 6 ký tự, liên kết `/join/:code` hoặc quét **QR Code**.
- Làm bài chế độ toàn màn hình, tự động lưu đáp án (auto-save), khôi phục phiên thi khi tải lại trang hoặc rớt mạng.
- Xem kết quả thi, sổ điểm học phần, biểu đồ **Radar năng lực CLO** và ôn tập thông minh (**Smart Review**) từ các câu từng làm sai.

### Cổng Giảng viên (`/teacher/login`)
- **Lớp học phần:** Quản lý danh sách lớp, import sinh viên từ file Excel (`.xlsx`), tự động cấp phát tài khoản và xuất danh sách thông tin đăng nhập.
- **Ngân hàng câu hỏi:** Hỗ trợ 4 loại câu hỏi (*1 đáp án, nhiều đáp án, Đúng/Sai, Điền khuyết*), gắn chuẩn CLO, công thức LaTeX (KaTeX), sơ đồ SVG và import Excel/CSV.
- **Sinh câu hỏi bằng AI:** Tải tài liệu môn học để AI Gemini trích xuất ngữ cảnh (RAG-lite) và tạo bộ câu hỏi nháp theo mức độ khó.
- **Tổ chức thi & Báo cáo:** Thiết lập lịch thi, giới hạn số lần vi phạm quy chế, xoay vòng mã phòng thi, xem báo cáo chống gian lận chi tiết và xuất bảng điểm/báo cáo CLO ra Excel.

### Cổng Quản trị viên (`/admin/login`)
- **Quản trị Học vụ:** Quản lý Học kỳ, Môn học, Lớp học phần và phân công giảng viên phụ trách.
- **Quản trị Người dùng:** Quản lý tài khoản theo vai trò (Admin, Giảng viên, Sinh viên), khóa/mở khóa, đặt lại mật khẩu và import sinh viên hàng loạt.
- **Bảo mật & Kiểm toán:** Bắt buộc xác thực 2 lớp (**2FA TOTP** qua Google Authenticator), quản lý phiên đăng nhập và tra cứu Nhật ký kiểm toán hệ thống (**Audit Log**).

---

## 3. Công nghệ Sử dụng

| Phân hệ | Công nghệ chính |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 4, React Router 7, Recharts, KaTeX, Lucide React, Joi |
| **Backend** | Node.js 20+, Express 4, PostgreSQL 16 (`pg`), JWT (Access + Refresh Token rotation), Bcrypt.js |
| **AI & Tiện ích** | Google Gemini API (`@google/genai`), ExcelJS (`.xlsx`), Mammoth / PDF.js, Nodemailer, Node-cron |
| **Bảo mật & Test** | Helmet, Express Rate Limit, TOTP 2FA, Vitest + React Testing Library, Node Test Runner |

---

## 4. Cấu trúc Thư mục

```text
ezquizzz/
├── docs/                        # Tài liệu kiến trúc (ADRs, Anti-cheat, RBAC, Deployment)
├── public/                      # Tài nguyên tĩnh (logo, hình ảnh minh họa)
├── samples/                     # File mẫu CSV/Excel import câu hỏi
├── scripts/                     # Tiện ích dọn dẹp môi trường local
├── src/                         # Frontend (Feature-Sliced Architecture)
│   ├── app/                     # Providers & Router Guards
│   ├── features/                # Nghiệp vụ theo phân quyền (admin, auth, student, teacher)
│   ├── pages/                   # Các trang giao diện (public, auth, student, teacher, admin)
│   ├── shared/                  # API client, UI components dùng chung, LaTeX/SVG renderers
│   ├── widgets/                 # Khung điều hướng (Dashboard Shells, Navbar)
│   └── test/                    # Bộ kiểm thử giao diện (Vitest)
└── server/                      # Backend (Modular Monolith)
    ├── database/                # Schema PostgreSQL 16 & danh mục Migrations
    ├── scripts/                 # Script chạy migration, backup DB và seed dữ liệu mẫu
    ├── src/
    │   ├── config/              # Cấu hình và kiểm tra biến môi trường
    │   ├── http/                # Routes, Middleware bảo mật & Joi validation schemas
    │   ├── infrastructure/      # Kết nối PostgreSQL, tích hợp Gemini AI, Mailer, Cronjob
    │   ├── modules/             # Các module nghiệp vụ (academic, attempts, outcomes, quizzes...)
    │   └── shared/              # Tiện ích chống gian lận, ghi log kiểm toán, SSE
    └── test/                    # Bộ kiểm thử tích hợp Backend & Database
```

---

## 5. Hướng dẫn Cài đặt & Khởi chạy

### Bước 1: Cài đặt thư viện
```bash
npm install
cd server && npm install && cd ..
```

### Bước 2: Khởi động PostgreSQL 16 & Cấu hình `.env`
Khởi chạy container PostgreSQL bằng Docker Compose:
```bash
docker compose up -d
```

Sao chép file môi trường mẫu và cập nhật thông tin (như `JWT_SECRET`, `GEMINI_API_KEY`):
```powershell
copy server\.env.example server\.env
```

### Bước 3: Chạy Migration & Tạo dữ liệu mẫu (Demo)
```bash
npm run db:migrate --prefix server
npm run db:seed:demo --prefix server
```

### Bước 4: Khởi chạy ứng dụng
```bash
# Chạy đồng thời cả Frontend (port 5173) và Backend (port 5000)
npm run dev:full
```
Truy cập ứng dụng tại: **`http://localhost:5173`**

---

## 6. Tài khoản Demo

Sau khi chạy lệnh `db:seed:demo`, sử dụng các tài khoản sau để trải nghiệm:

| Vai trò | Đường dẫn đăng nhập | Tài khoản | Mật khẩu |
| :--- | :--- | :--- | :--- |
| **Quản trị viên** | `/admin/login` | `admin@ezquizzz.local` | `admin123` |
| **Giảng viên** | `/teacher/login` | `teacher@ezquizzz.local` | `teacher123` |
| **Sinh viên** | `/login` | `student@ezquizzz.local` | `student123` |

- **Mã phòng thi mẫu:** `SQL101` (Cơ sở dữ liệu) và `JAVA01` (Lập trình hướng đối tượng Java).

---

## 7. Kiểm thử & Tài liệu Kỹ thuật

Chạy toàn bộ quy trình kiểm tra chất lượng mã nguồn (Lint + Unit Test + Build + Backend Integration Test):
```bash
npm run verify
```

**Tài liệu kỹ thuật chi tiết trong thư mục [`docs/`](docs/):**
- [Ma trận phân quyền RBAC](docs/authorization-matrix.md)
- [Mô hình chống gian lận phòng thi](docs/EXAM_ANTICHEAT_MODEL.md)
- [Mô hình toàn vẹn dữ liệu khảo thí](docs/DATA_INTEGRITY_MODEL.md)
- [Quy chuẩn mã nguồn & Kiến trúc](docs/CODING_GUIDE.md)
- [Hướng dẫn triển khai Production](docs/DEPLOYMENT.md)

---

## 8. Thông tin Đồ án

- **Đề tài:** Hệ thống Khảo thí Trực tuyến & Đo lường Chuẩn đầu ra Môn học (EZQuizz)
- **Sinh viên thực hiện:** Lê Ngọc Ánh — MSSV: `2251220067`
