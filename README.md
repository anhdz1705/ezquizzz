# EZQuizz - Hệ Thống Khảo Thí Trực Tuyến & Chuẩn Đầu Ra Môn Học (CLO - OBE)

<p align="center">
  <img src="public/logo.png" alt="EZQuizz Logo" width="120" height="120" style="border-radius: 20px; box-shadow: 0 8px 24px rgba(0,0,0,0.12);" />
</p>

<p align="center">
  <strong>Nền tảng tổ chức thi trắc nghiệm trực tuyến tập trung, giám sát chống gian lận đa tầng và đo lường chuẩn đầu ra môn học (Outcome-Based Education) dành cho Trường Đại học, Khoa và Bộ môn.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/TailwindCSS-4.2-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Gemini_AI-2.5_Flash-4285F4?logo=google&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Vitest-4.1-6E9F18?logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Test_Suite-268%2F268_Pass-success" alt="Tests" />
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License" />
</p>

---

##  Mục lục

- [1. Giới thiệu Tổng quan](#1-giới-thiệu-tổng-quan)
- [2. Trụ cột Kiến trúc & Nghiệp vụ](#2-trụ-cột-kiến-trúc--nghiệp-vụ)
- [3. Tính năng Chi tiết theo Cổng (Portals)](#3-tính-năng-chi-tiết-theo-cổng-portals)
  - [3.1. Cổng Sinh viên (Student Portal)](#31-cổng-sinh-viên-student-portal)
  - [3.2. Cổng Giảng viên (Teacher Portal)](#32-cổng-giảng-viên-teacher-portal)
  - [3.3. Cổng Quản trị viên & Khảo thí (Admin Portal)](#33-cổng-quản-trị-viên--khảo-thí-admin-portal)
- [4. Công nghệ & Thư viện sử dụng](#4-công-nghệ--thư-viện-sử-dụng)
- [5. Cấu trúc Dự án (Architecture Directory)](#5-cấu-trúc-dự-án-architecture-directory)
- [6. Hướng dẫn Khởi chạy Nhanh (Quickstart)](#6-hướng-dẫn-khởi-chạy-nhanh-quickstart)
  - [6.1. Yêu cầu hệ thống](#61-yêu-cầu-hệ-thống)
  - [6.2. Cài đặt Dependencies](#62-cài-đặt-dependencies)
  - [6.3. Khởi động PostgreSQL 16](#63-khởi-động-postgresql-16)
  - [6.4. Thiết lập biến môi trường (.env)](#64-thiết-lập-biến-môi-trường-env)
  - [6.5. Chạy Migrations & Seed Dữ liệu Demo](#65-chạy-migrations--seed-dữ-liệu-demo)
  - [6.6. Chạy Development](#66-chạy-development)
- [7. Tài khoản Demo & Kiểm thử Nhanh](#7-tài-khoản-demo--kiểm-thử-nhanh)
- [8. Đảm bảo Chất lượng & Kiểm thử Tự động](#8-đảm-bảo-chất-lượng--kiểm-thử-tự-động)
- [9. Hệ thống Tài liệu Kỹ thuật (Technical Docs)](#9-hệ-thống-tài-liệu-kỹ-thuật-technical-docs)
- [10. Bản quyền & Đóng góp](#10-bản-quyền--đóng-góp)

---

## 1. Giới thiệu Tổng quan

**EZQuizz** là hệ thống tổ chức thi trắc nghiệm trực tuyến được thiết kế chuyên biệt cho môi trường giáo dục đại học (GDHV). Khác với các nền tảng trắc nghiệm trực tuyến B2C thông thường, EZQuizz giải quyết trọn vẹn chu trình đào tạo và khảo thí theo chuẩn quốc tế:

1. **Quản trị học vụ tích hợp:** Quản lý theo cấu trúc thực tế của trường đại học gồm Niên khóa/Học kỳ, Học phần (Môn học), Lớp học phần và Phân công giảng viên giảng dạy.
2. **Khảo thí chống gian lận đa tầng:** Phòng thi trực tuyến áp dụng cơ chế khóa toàn màn hình, bắt sự kiện mất tiêu điểm (blur/tab change), snapshot đề thi bất biến chống sửa đổi và khôi phục trạng thái làm bài chống mất kết nối.
3. **Đo lường Chuẩn đầu ra (CLO / OBE):** Tự động bóc tách từng câu hỏi thi theo ma trận Chuẩn đầu ra môn học (Course Learning Outcomes), trực quan hóa năng lực của sinh viên và lớp qua biểu đồ đa giác mạng nhện (Radar Chart).
4. **Trợ lý AI Gemini hỗ trợ Khảo thí:** RAG-lite phân tích đề cương/tài liệu dài đến 150 trang, sinh câu hỏi theo phân loại nhận thức (Bloom), loại trừ câu hỏi siêu dữ liệu rác, tích hợp công thức Toán LaTeX và sơ đồ vector SVG.

---

## 2. Trụ cột Kiến trúc & Nghiệp vụ

```mermaid
flowchart TD
    subgraph Academic [" Quản Trị Đào Tạo (Academic Admin)"]
        Semesters["Học kỳ / Niên khóa"] --> Courses["Môn học & Trọng số CLO"]
        Courses --> Classes["Lớp học phần"]
        Classes --> BatchImport["Import SV hàng loạt qua Excel"]
    end

    subgraph TeacherHub [" Giảng Viên (Teacher Portal)"]
        QB["Ngân hàng câu hỏi<br/>(LaTeX / SVG / CLO)"] --> AI["AI Gemini 2.5 Flash<br/>(RAG-lite sinh đề)"]
        QB --> ExamGen["Biên soạn Đề thi"]
        ExamGen --> JoinCode["Join Code xoay vòng & QR"]
        Roster["Quản lý Lớp & Điểm số"] --> CLOAttain["Đo lường Chuẩn đầu ra CLO"]
    end

    subgraph Security [" Khảo Thí Bảo Mật (Anti-Cheat & Exam Engine)"]
        Snapshot["Immutable Attempt Snapshot<br/>(Đóng băng đề tại thời điểm thi)"]
        Shuffle["Xáo trộn câu & đáp án ngẫu nhiên<br/>(Cố định theo sinh viên)"]
        FullLock["Khóa toàn màn hình<br/>+ Giám sát rời tab"]
        Resilience["Tự lưu đáp án (Auto-save)<br/>+ Khôi phục phiên khi F5"]
    end

    subgraph StudentExp [" Sinh Viên (Student Portal)"]
        EnterRoom["Vào phòng thi qua Mã/QR"] --> Doing["Làm bài thi có giám sát"]
        Doing --> Result["Xem điểm & Review giải thích"]
        Result --> Gradebook["Sổ điểm & Radar Chart CLO"]
    end

    Classes -.-> Roster
    ExamGen ==> Snapshot
    Snapshot ==> Shuffle
    Shuffle ==> Doing
    Doing ==> FullLock
    Doing ==> Resilience
    Result ==> CLOAttain
```

---

## 3. Tính năng Chi tiết theo Cổng (Portals)

### 3.1. Cổng Sinh viên (Student Portal)
- **Đăng nhập & Xác thực an toàn:** Đăng nhập bằng Mã số sinh viên (MSSV) hoặc Email trường cấp; hỗ trợ Google OAuth 2.0. Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên đối với tài khoản được import.
- **Vào thi nhanh bằng nhiều phương thức:**
  - Nhập **Mã tham gia (Join Code)** 6 ký tự tại giao diện Cổng sinh viên.
  - Mở liên kết trực tiếp định dạng `/join/:code`.
  - Quét **Mã QR** hiển thị trên màn chiếu phòng thi.
- **Phòng thi trực tuyến hiện đại:**
  - Bắt buộc kích hoạt chế độ **Toàn màn hình (Full-screen)** trước khi làm bài.
  - Giao diện Bento Card chia tách danh sách câu hỏi, đồng hồ đếm ngược đồng bộ server và khu vực tương tác.
  - Tự động lưu đáp án sau mỗi lượt chọn (Auto-save) và cảnh báo khi mất kết nối mạng.
  - Hỗ trợ công thức Toán học chuẩn LaTeX (KaTeX) và sơ đồ vector SVG thu phóng sắc nét.
- **Xem điểm & Ôn tập thông minh:**
  - Điểm số thang 10 hiển thị trực quan qua đồng hồ điểm số (Score Dial Gauge).
  - Tra cứu đáp án chi tiết và đọc lời giải thích nếu đề thi được cấu hình cho phép.
  - Tính năng **Smart Review (Ôn tập thông minh)** gợi ý câu hỏi sinh viên từng làm sai để rèn luyện lại.
- **Sổ điểm & Chuẩn đầu ra học phần:**
  - Theo dõi danh sách các môn học đã đăng ký trong học kỳ.
  - Xem bảng điểm thành phần (chuyên cần, giữa kỳ, cuối kỳ).
  - Biểu đồ **Đa giác năng lực CLO (Radar Chart)** hiển thị mức độ làm chủ từng chuẩn đầu ra môn học.

---

### 3.2. Cổng Giảng viên (Teacher Portal)
- **Quản lý Lớp học phần & Sinh viên:**
  - Xem danh sách lớp học phần được phân công giảng dạy trong từng học kỳ.
  - **Import danh sách sinh viên bằng file Excel (`.xlsx`)**: Tự động nhận diện MSSV, họ tên, email; tự động kích hoạt tài khoản hoặc cấp mã voucher vào lớp.
  - Cấp phát thông tin đăng nhập ban đầu và xuất danh sách tài khoản ra Excel gửi cho lớp.
- **Ngân hàng câu hỏi bộ môn:**
  - Hỗ trợ 4 định dạng câu hỏi: *Trắc nghiệm 1 đáp án, Trắc nghiệm nhiều đáp án, Đúng/Sai, Điền khuyết vào chỗ trống*.
  - Gắn nhãn phân loại: Chủ đề, Mức độ nhận thức (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao), Chuẩn đầu ra CLO tương ứng.
  - Soạn thảo công thức Toán học LaTeX với live-preview và nhúng mã vector SVG.
  - Import câu hỏi hàng loạt từ file Excel/CSV chuẩn mẫu.
- **Trợ lý AI Gemini 2.5 Flash sinh đề thi tự động:**
  - Tải lên giáo trình, slide bài giảng hoặc tài liệu môn học (hỗ trợ văn bản dài đến 300.000 ký tự).
  - Cơ chế **RAG-lite:** Tự động chia đoạn (chunking), lọc bỏ trang bìa/mục lục, xếp hạng độ tương đồng ngữ cảnh (TF-IDF relevance).
  - Ma trận đề thi phân bổ thông minh, phát hiện và loại bỏ câu hỏi trùng lặp.
  - Giảng viên kiểm tra, chỉnh sửa câu hỏi nháp trước khi lưu chính thức vào ngân hàng câu hỏi.
- **Tổ chức Khảo thí & Cấu hình Giám sát:**
  - Đặt lịch thi: Thời gian bắt đầu, thời gian kết thúc, thời lượng làm bài.
  - Thiết lập an toàn thi cử: Bật/tắt xáo trộn câu hỏi, xáo trộn đáp án, ẩn/hiện lời giải thích.
  - Cấu hình chống gian lận: Giới hạn số lần thoát toàn màn hình (vi phạm tối đa sẽ tự động nộp bài và khóa thi).
  - **Mã phòng thi xoay vòng (Rotating Join Code):** Cho phép giảng viên đổi mã phòng ngay tức thì khi phát hiện lộ mã ra ngoài.
- **Báo cáo Khảo thí & Báo cáo Vi phạm (Security Audit):**
  - Thống kê phổ điểm, tỷ lệ đạt, thời gian làm bài trung bình, câu hỏi phân hóa tốt/kém.
  - **Báo cáo chống gian lận chi tiết từng thí sinh:** Thời điểm rời tab, số lần thoát toàn màn hình, thời gian mất tiêu điểm, lý do kết thúc bài thi.
  - Xuất báo cáo điểm thi và phân tích câu hỏi chuẩn file Excel (`.xlsx`).
- **Đo lường Chuẩn đầu ra CLO (Outcome Attainment):**
  - Tính toán tỷ lệ phần trăm đạt từng chuẩn CLO dựa trên kết quả thi thực tế của sinh viên.
  - So sánh năng lực giữa các lớp học phần cùng môn để cải tiến phương pháp giảng dạy.

---

### 3.3. Cổng Quản trị viên & Khảo thí (Admin Portal)
- **Tổng quan Hệ thống (Overview Dashboard):**
  - KPI tổng số người dùng, giảng viên, sinh viên, môn học, lớp học phần và lượt thi trong hệ thống.
  - Biểu đồ biến động hoạt động học tập và khảo thí thời gian thực.
- **Quản lý Người dùng & Phân quyền chặt chẽ (RBAC):**
  - Quản lý danh sách tài khoản theo vai trò: Admin, Giảng viên, Sinh viên.
  - Tạo tài khoản, khóa/mở khóa tài khoản ngay lập tức, đặt lại mật khẩu người dùng.
  - Import danh sách sinh viên cấp trường qua file Excel mẫu.
- **Quản trị Học phần & Đào tạo (`AdminAcademicPanel`):**
  - Quản lý Niên khóa & Học kỳ (Kỳ 1, Kỳ 2, Kỳ Hè, năm học).
  - Quản lý Danh mục Môn học (Mã môn, tên môn học, số tín chỉ).
  - Quản lý Lớp học phần: Phân công giảng viên giảng dạy, liên kết môn học và học kỳ tương ứng.
- **Nhật ký Kiểm toán Bảo mật (Audit Log):**
  - Ghi nhận chi tiết mọi hành vi trọng yếu: Đăng nhập, thay đổi quyền, tạo người dùng, khóa tài khoản, phân công giảng viên, cấu hình thi.
  - Gắn nhãn mức độ nghiêm trọng (Info, Warning, Danger), địa chỉ IP, User-Agent và định danh mục tiêu.
- **Bảo mật Nâng cao:**
  - **Xác thực hai yếu tố (2FA TOTP):** Bắt buộc đối với tài khoản Admin. Thiết lập qua mã QR quét bằng Google Authenticator / Authy / Microsoft Authenticator.
  - Quản lý phiên đăng nhập: Xem các phiên làm việc đang hoạt động và thu hồi phiên từ xa khi nghi ngờ xâm nhập.

---

## 4. Công nghệ & Thư viện sử dụng

| Tầng | Công nghệ / Thư viện | Vai trò trong hệ thống |
| :--- | :--- | :--- |
| **Frontend** | **React 19.2** | Framework UI hiện đại, quản lý state và luồng render hiệu năng cao |
| | **Vite 7.3** | Build tool siêu tốc, code-splitting tự động theo từng trang |
| | **Tailwind CSS 4.2** | Tiện ích CSS hiện đại, thiết kế responsive và theme chuẩn khảo thí |
| | **React Router 7.18** | Điều hướng SPA với các Guard bảo vệ phân quyền (Admin, Teacher, Student) |
| | **Recharts 3.7** | Vẽ biểu đồ phổ điểm, xu hướng khảo thí và Radar Chart chuẩn đầu ra CLO |
| | **KaTeX 0.18** | Render công thức Toán học, Vật lý, Xác suất thống kê LaTeX chuẩn học thuật |
| | **Lucide React** | Bộ icon giao diện hiện đại, trực quan |
| | **Joi Browser** | Validation dữ liệu form và dữ liệu nhập client-side |
| **Backend** | **Node.js 20+ & Express 4.21** | Nền tảng máy chủ RESTful API ổn định, chịu tải cao |
| | **PostgreSQL 16** | Cơ sở dữ liệu quan hệ mạnh mẽ, hỗ trợ JSONB, Transaction toàn vẹn |
| | **pg (node-postgres)** | Driver giao tiếp PostgreSQL hiệu năng cao với Connection Pooling |
| | **JWT & Bcrypt.js** | Xác thực Token không trạng thái (Access 15m, Refresh 30d có xoay vòng) và băm mật khẩu bảo mật |
| | **Google Generative AI SDK** | Tích hợp mô hình ngôn ngữ lớn **Gemini 2.5 Flash** sinh câu hỏi học thuật |
| | **ExcelJS** | Đọc và xuất các báo cáo khảo thí, bảng điểm và import sinh viên bằng file `.xlsx` |
| | **Helmet & Express Rate Limit** | Tăng cường bảo mật HTTP Headers, chống brute-force và phòng thủ DoS |
| | **Node-cron** | Lập lịch tác vụ bảo trì định kỳ (dọn dẹp phiên hết hạn, nén nhật ký) |
| **Kiểm thử** | **Vitest 4.1 + React Testing Library** | Kiểm thử giao diện và smoke test frontend (92 tests) |
| | **Node Test Runner + Supertest** | Kiểm thử tích hợp backend, bảo mật, RBAC và toàn vẹn dữ liệu (176 tests) |

---

## 5. Cấu trúc Dự án (Architecture Directory)

Dự án được tổ chức theo cấu trúc Feature-Driven Architecture (Frontend) và Layered Domain Module (Backend), phân tách rành mạch:

```text
ezquizzz/
├── .github/
│   └── workflows/ci.yml                  # GitHub Actions CI tự động (Lint, Test, Build)
├── deploy/
│   └── nginx.conf                        # Cấu hình reverse proxy Nginx cho deployment
├── docs/                                 # Hệ thống tài liệu kỹ thuật & kiến trúc
│   ├── adr/                              # Architectural Decision Records (ADR 0001 - 0004)
│   ├── authorization-matrix.md           # Ma trận phân quyền RBAC chi tiết
│   ├── CODING_GUIDE.md                   # Quy chuẩn viết mã và xử lý lỗi
│   ├── DATA_INTEGRITY_MODEL.md           # Mô hình đảm bảo toàn vẹn dữ liệu
│   ├── DEPLOYMENT.md                     # Hướng dẫn triển khai Docker / Production
│   └── EXAM_ANTICHEAT_MODEL.md           # Đặc tả kỹ thuật mô hình chống gian lận
├── public/                               # Static assets (logo.png, assets minh họa)
├── samples/                              # File CSV/Excel mẫu phục vụ import
│   ├── ezquizzz-question-import-template.csv
│   └── teacher_import_questions_sample.csv
├── scripts/
│   └── clean-local.cjs                   # Script dọn dẹp artifact/log phát triển cục bộ
├── server/                               # Backend Node.js / Express
│   ├── database/
│   │   ├── migrations/                   # Các migration file độc lập (.sql, .js)
│   │   │   └── manifest.js               # Sổ cái thứ tự thực thi migration
│   │   └── schema/
│   │       └── database_schema_postgres.sql # Snapshot schema PostgreSQL 16 chính thức
│   ├── scripts/
│   │   ├── backup-database.js            # Script sao lưu DB tự động (pg_dump)
│   │   ├── db-migrate.js                 # Runner thực thi migrations
│   │   ├── seed_demo_data.js             # Seed dữ liệu mẫu bcrypt an toàn
│   │   └── verify-clean-migrations.js    # Xác minh tính toàn vẹn trên DB trắng
│   ├── src/
│   │   ├── config/                       # Nạp và xác thực biến môi trường (Joi)
│   │   ├── http/                         # Routes, Middleware (Auth, RateLimit), Joi Schemas
│   │   ├── infrastructure/               # Database pool, Gemini AI, Email, Scheduler
│   │   ├── modules/                      # Domain Modules (academic, attempts, auth,
│   │   │                                 # outcomes, questions, quizzes, reports, users...)
│   │   └── shared/                       # Anti-cheat utils, Logger, Activity Log, SSE
│   ├── test/                             # Bộ kiểm thử tích hợp backend (176 tests)
│   ├── .env.example                      # Cấu hình môi trường mẫu cho server
│   ├── Dockerfile                        # Dockerfile container backend
│   └── index.js                          # Điểm khởi động máy chủ API (Port 5000)
├── src/                                  # Frontend React 19 + Vite
│   ├── app/                              # Providers toàn cục và Router Guards
│   ├── assets/                           # Vector/WebP hình ảnh tối ưu
│   ├── features/                         # Chia theo module tính năng (admin, auth,
│   │                                     # student, teacher, notifications...)
│   ├── pages/                            # Trang theo portal (admin, auth, public, student, teacher)
│   ├── shared/                           # UI primitives, API Client, KaTeX/SVG Renderers
│   ├── test/                             # Bộ kiểm thử giao diện Vitest (92 tests)
│   ├── widgets/                          # Navigation Shell cho từng cổng người dùng
│   ├── App.jsx                           # Root Component
│   ├── index.css                         # CSS Foundation & Design Tokens
│   └── main.jsx                          # React Entrypoint
├── docker-compose.yml                    # Khởi động PostgreSQL 16 cục bộ nhanh chóng
├── eslint.config.js                      # Quy chuẩn linter cho toàn bộ frontend
├── package.json                          # Scripts và dependencies của root/frontend
└── vite.config.js                        # Cấu hình Vite bundler & path aliases (@/*)
```

---

## 6. Hướng dẫn Khởi chạy Nhanh (Quickstart)

### 6.1. Yêu cầu hệ thống
- **Node.js**: Phiên bản `20.x` trở lên (Khuyến nghị dùng bản LTS mới nhất).
- **PostgreSQL**: Phiên bản `16` (Có thể dùng trực tiếp qua Docker hoặc bản cài đặt local).
- **Docker**: Khuyến nghị cài đặt Docker Desktop để chạy container Database nhanh nhất.

### 6.2. Cài đặt Dependencies
Cài đặt package cho cả Frontend và Backend:

```bash
# Cài đặt frontend (tại thư mục gốc)
npm install

# Cài đặt backend
cd server
npm install
cd ..
```

### 6.3. Khởi động PostgreSQL 16
Sử dụng `docker-compose` đã cấu hình sẵn ở thư mục gốc:

```powershell
# Khởi động container cơ sở dữ liệu nền
docker compose up -d
```

*(Hoặc chạy lệnh Docker độc lập:)*
```powershell
docker run -d --name ezquizz-postgres -e POSTGRES_PASSWORD=ezquizz_secret_local -e POSTGRES_DB=ezquizz -p 5432:5432 postgres:16-alpine
```

### 6.4. Thiết lập biến môi trường (.env)
Tạo file `.env` cho server từ file mẫu:

```powershell
# Sao chép cấu hình mẫu
copy server\.env.example server\.env
```

Mở `server/.env` và cập nhật các thông số cần thiết:
```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=ezquizz_secret_local
DB_NAME=ezquizz
JWT_SECRET=ezquizz_super_secret_jwt_key_at_least_32_characters_long
GEMINI_API_KEY=your_gemini_api_key_here # Cần thiết nếu muốn dùng AI sinh câu hỏi
FRONTEND_URL=http://localhost:5173
```

### 6.5. Chạy Migrations & Seed Dữ liệu Demo
Khởi tạo cấu trúc bảng và nạp dữ liệu mẫu ban đầu:

```powershell
# Chạy từ thư mục gốc
npm run db:migrate --prefix server

# Nạp dữ liệu mẫu (Tài khoản, Môn học, Ngân hàng câu hỏi, Đề thi có Join Code)
npm run db:seed:demo --prefix server
```

### 6.6. Chạy Development
Khởi động đồng thời cả Backend và Frontend chỉ với một câu lệnh:

```bash
npm run dev:full
```

Hoặc chạy độc lập ở 2 cửa sổ terminal:
- **Backend API:** `npm run dev:server` (Lắng nghe tại `http://localhost:5000`)
- **Frontend App:** `npm run dev:client` (Khởi chạy tại `http://localhost:5173`)

Mở trình duyệt truy cập: **`http://localhost:5173`**

---

## 7. Tài khoản Demo & Kiểm thử Nhanh

Sau khi chạy lệnh `npm run db:seed:demo`, bạn có thể đăng nhập ngay vào các cổng:

| Vai trò | Cổng truy cập | Email đăng nhập | Mật khẩu | Chức năng thử nghiệm |
| :--- | :--- | :--- | :--- | :--- |
| **Quản trị viên** | `/admin/login` | `admin@ezquizzz.local` | `admin123` | Quản lý học kỳ, môn học, lớp học phần, duyệt nhật ký kiểm toán, quản lý tài khoản |
| **Giảng viên** | `/teacher/login` | `teacher@ezquizzz.local` | `teacher123` | Ngân hàng câu hỏi, sinh đề AI Gemini, quản lý lớp học phần, xem báo cáo chống gian lận, đo lường CLO |
| **Sinh viên** | `/login` | `student@ezquizzz.local` | `student123` | Vào phòng thi qua mã, trải nghiệm chế độ toàn màn hình, xem sổ điểm và Radar Chart năng lực CLO |

**Mã phòng thi có sẵn để thử nghiệm thi ngay:**
- Mã: **`SQL101`** (Bài kiểm tra Cơ sở dữ liệu 15 phút)
- Mã: **`JAVA01`** (Bài kiểm tra Lập trình hướng đối tượng Java)

---

## 8. Đảm bảo Chất lượng & Kiểm thử Tự động

Dự án duy trì quy chuẩn kiểm thử nghiêm ngặt trước khi merge bất kỳ thay đổi nào. Toàn bộ kịch bản kiểm thử được tích hợp trong quy trình CI/CD qua GitHub Actions.

Chạy lệnh xác minh toàn diện (All-in-one check):
```bash
npm run verify
```

Lệnh trên sẽ tuần tự thực thi 4 bước kiểm định:
1. **Kiểm tra chuẩn code (ESLint):**
   ```bash
   npm run lint
   ```
2. **Kiểm thử đơn vị & Giao diện Frontend (Vitest):**
   ```bash
   npm test
   # Kết quả: 26 test suites | 92 tests PASSED (100%)
   ```
3. **Kiểm thử Build Production (Vite):**
   ```bash
   npm run build
   # Kết quả: Build thành công trong ~10s, 0 lỗi TypeScript/JSX/Rollup
   ```
4. **Kiểm thử Tích hợp Backend & Bảo mật (Node Test Runner trên DB PostgreSQL cô lập):**
   ```bash
   npm run test:backend
   # Kết quả: 18 test suites | 176 tests PASSED (100%)
   ```

---

## 9. Hệ thống Tài liệu Kỹ thuật (Technical Docs)

Dự án lưu trữ các tài liệu phân tích và kiến trúc chi tiết trong thư mục [`docs/`](docs/):

- [docs/authorization-matrix.md](docs/authorization-matrix.md): Ma trận phân quyền chi tiết cho tất cả API endpoints theo vai trò (Guest, Student, Teacher, Admin).
- [docs/EXAM_ANTICHEAT_MODEL.md](docs/EXAM_ANTICHEAT_MODEL.md): Đặc tả kiến trúc bảo mật phòng thi, máy trạng thái bài làm (Attempt State Machine) và sự kiện chống gian lận.
- [docs/DATA_INTEGRITY_MODEL.md](docs/DATA_INTEGRITY_MODEL.md): Quy chuẩn snapshot bất biến, ràng buộc khóa ngoại và bảo toàn dữ liệu điểm thi học viên.
- [docs/CODING_GUIDE.md](docs/CODING_GUIDE.md): Quy ước đặt tên, thiết kế REST API, cấu trúc Joi schemas và quản lý transaction.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Hướng dẫn thiết lập môi trường Production, biến môi trường, backup/restore PostgreSQL và reverse proxy Nginx.
- [docs/adr/](docs/adr/): Các biên bản quyết định kiến trúc:
  - `ADR-0001`: Kiến trúc đích Frontend Feature-Sliced & Backend Modular Monolith.
  - `ADR-0002`: Sổ cái migration độc lập và cơ chế baseline database.
  - `ADR-0003`: Chuyển đổi toàn diện hệ quản trị cơ sở dữ liệu sang PostgreSQL 16.
  - `ADR-0004`: Mô hình đo lường Chuẩn đầu ra Môn học (CLO) và biểu đồ năng lực OBE.

---

## 10. Bản quyền & Đóng góp

- **Đồ án Tốt nghiệp Đại học:** Hệ thống Khảo thí Trực tuyến & Đo lường Chuẩn đầu ra Môn học (EZQuizz).
- **Tác giả:** Lê Ngọc Ánh (MSSV: 2251220067)
- **Giấy phép (License):** Mã nguồn được phát hành dưới giấy phép [MIT License](LICENSE).
