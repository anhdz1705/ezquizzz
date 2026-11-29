# Hệ Thống Khảo Thí Trực Tuyến & Đo Lường Chuẩn Đầu Ra Học Phần (OBE / CLO)

<p align="center">
  <img src="public/logo.png" alt="Logo Hệ thống Khảo thí" width="96" height="96" style="border-radius: 18px;" />
</p>

<p align="center">
  <strong>Nền tảng tổ chức thi trắc nghiệm trực tuyến tập trung, thẩm định ngân hàng câu hỏi và đo lường mức đạt Chuẩn đầu ra (CLO) theo mô hình Giáo dục dựa trên chuẩn đầu ra (OBE) dành cho Trường Đại học, Khoa và Bộ môn.</strong>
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

Đồ án tốt nghiệp xây dựng **Hệ thống Khảo thí Trực tuyến & Đo lường Chuẩn đầu ra Học phần** theo mô hình **OBE (Outcome-Based Education)**, giải quyết 4 bài toán cốt lõi trong công tác khảo thí đại học:

1. **Quản trị Học vụ & Phân quyền Chuyên môn Chặt chẽ:**
   - Tổ chức xuyên suốt theo phân cấp: **Học kỳ & Năm học ➔ Học phần & Chuẩn đầu ra (CLO) ➔ Hội đồng Ngân hàng Đề (Biên soạn / Phản biện) ➔ Lớp học phần (01 Giảng viên đứng lớp) ➔ Ca thi học phần**.
   - Tách bạch rõ vai trò **Hội đồng Ngân hàng Câu hỏi cấp Học phần** (`author` / `reviewer`) và **Giảng viên Giảng dạy theo Lớp học phần**, kèm cơ chế kiểm soát xung đột lợi ích (*tác giả không tự thẩm định câu hỏi do chính mình biên soạn*).
2. **Ngân hàng Câu hỏi CLO & Trợ lý AI Học thuật (Gemini RAG-lite):**
   - Quản lý câu hỏi theo từng kho **CLO** độc lập, chuẩn hóa theo **6 bậc nhận thức Bloom (`C1` – `C6`)** và **3 mức độ khó (`Dễ` / `Trung bình` / `Khó`)**.
   - Hỗ trợ 4 định dạng câu hỏi (*Một đáp án, Nhiều đáp án, Đúng/Sai, Điền khuyết*), công thức Toán học **LaTeX (KaTeX)** và sơ đồ vector **SVG**.
   - Tích hợp **AI sinh câu hỏi theo CLO** từ giáo trình/bài giảng (PDF, DOCX, TXT) với ma trận phân bổ độ khó tự động và cảnh báo câu hỏi trùng lặp/tương đồng.
3. **Khảo thí Bảo mật & Chống gian lận Thời gian thực:**
   - Đóng băng đề thi tại thời điểm bắt đầu làm bài (**Immutable Attempt Snapshot**), sinh mã đề xáo trộn cố định theo từng sinh viên, tự động lưu đáp án tức thì (Auto-save) và khôi phục phiên thi khi mất kết nối.
   - Giám sát chế độ Toàn màn hình (Full-screen), phát hiện chuyển tab/mất tiêu điểm, khóa đăng nhập đồng thời trên 1 thiết bị duy nhất và hỗ trợ **Mã cứu hộ phòng thi 1 lần (6 chữ số, hiệu lực 15 phút)** khi sinh viên quên mật khẩu tại phòng thi.
4. **Đo lường Chuẩn đầu ra (OBE / CLO) & Rubric 4 Mức:**
   - Tự động tính toán mức độ đạt từng CLO của cá nhân sinh viên ($\theta$) và tỷ lệ đạt mục tiêu của lớp học phần ($\tau$), phân loại theo **Rubric 4 mức năng lực** (*Mức 1 - Chưa đạt, Mức 2 - Đạt tối thiểu, Mức 3 - Đạt chuẩn, Mức 4 - Xuất sắc*).
   - Phân tích chất lượng câu hỏi theo Lý thuyết khảo thí cổ điển (**CTT**: Chỉ số độ khó $P$ và độ phân cách $D$), cảnh báo sớm sinh viên chưa đạt chuẩn đầu ra và xuất báo cáo học vụ chuẩn `.xlsx`.

---

## 2. Tính năng Chính theo 3 Phân hệ (Portals)

### 2.1. Cổng Sinh viên (`/login` & `/dashboard`)
- **Xác thực định danh học vụ:** Đăng nhập bằng **MSSV hoặc Email trường**, bắt buộc kích hoạt mật khẩu cá nhân ở lần đăng nhập đầu tiên hoặc sử dụng **Mã cứu hộ phòng thi 6 số** trong ca thi.
- **Tổng quan & Bài thi học phần:** Theo dõi lịch thi sắp diễn ra, ca thi đang mở theo từng Lớp học phần, tra cứu quy chế phòng thi và vào thi trực tuyến.
- **Bảng điểm & CLO:** Tra cứu bảng điểm theo từng học phần và từng bài thi (Hệ 10), xem xếp loại **Rubric 4 mức**, biểu đồ so sánh điểm bài thi, **Đa giác năng lực chuẩn đầu ra (CLO Radar)** và in phiếu điểm học phần.
- **Lịch sử nộp bài:** Xem lại chi tiết từng lượt làm bài, thời gian hoàn thành, đáp án đã chọn và lời giải học thuật khi giảng viên công bố kết quả.

### 2.2. Cổng Giảng viên (`/teacher/login` & `/teacher/dashboard`)
- **Tổng quan Giảng viên:** Theo dõi nhanh số học phần & lớp phụ trách, tiến độ ngân hàng câu hỏi CLO, tỷ trọng độ khó và danh sách ca thi các lớp giảng dạy.
- **Đề cương & CLO:** Tra cứu cấu trúc Chuẩn đầu ra (CLO), thang đo Bloom, ngưỡng đạt cá nhân ($\theta$), chỉ tiêu lớp ($\tau$), bảng kết quả OBE cấp học phần và danh sách Hội đồng Giảng viên & Lớp học phần.
- **Ngân hàng câu hỏi & Thẩm định phản biện:**
  - Biên soạn câu hỏi theo từng kho CLO, nhập hàng loạt từ file mẫu Excel (`.xlsx`) hoặc sử dụng **AI sinh câu hỏi theo ma trận độ khó trong CLO**.
  - Quy trình thẩm định độc lập: *Phê duyệt đưa vào ngân hàng đề*, *Yêu cầu chỉnh sửa kèm nhận xét*, hoặc *Từ chối*.
- **Đề thi & Ca thi:** Thiết kế đề thi từ ma trận CLO (Blueprint), kiểm tra độ phủ ngân hàng câu hỏi đã duyệt, lên lịch ca thi cho từng lớp học phần và cấu hình giám sát chống gian lận.
- **Lớp học phần:** Quản lý danh sách sinh viên, nạp danh sách lớp từ Excel (`.xlsx`) kèm kiểm tra chống xung đột danh tính MSSV toàn trường, xuất phiếu bàn giao tài khoản, cấp mã cứu hộ phòng thi 6 số và theo dõi **Bảng điểm & Đạt chuẩn CLO** kèm cảnh báo học vụ.
- **Kết quả & Thống kê OBE:** Phân tích phổ điểm ca thi, bảng điểm bài thi & mức đạt CLO, nhật ký chống gian lận chi tiết, phân tích chỉ số câu hỏi CTT ($P$, $D$) và xuất báo cáo Excel.

### 2.3. Cổng Quản trị viên — Phòng Đào tạo & Khảo thí (`/admin/login` & `/admin/dashboard`)
- **Tổng quan Hệ thống:** Giám sát quy mô người dùng, học kỳ đang mở, biểu đồ quy mô Ngân hàng câu hỏi & Đề thi theo từng Học phần và luồng sự kiện vận hành.
- **Quản trị Học vụ (4 phân mục):**
  - *Học kỳ & Năm học:* Thiết lập niên khóa, thời gian áp dụng và trạng thái kích hoạt học kỳ.
  - *Học phần & CLO:* Quản lý danh mục học phần toàn trường, cấu hình số tín chỉ, ngưỡng đạt CLO và định nghĩa chuẩn đầu ra theo thang đo Bloom & Rubric 4 mức.
  - *Lớp học phần:* Mở lớp học phần theo học kỳ, phân công/điều chuyển 01 giảng viên đứng lớp và giám sát sĩ số sinh viên ghi danh.
  - *Phân công ngân hàng đề:* Phân công giảng viên vào Hội đồng Biên soạn (`author`) và Hội đồng Phản biện (`reviewer`) ngân hàng câu hỏi của từng học phần.
- **Quản trị Người dùng:** Quản lý tài khoản Quản trị viên, Giảng viên (hỗ trợ nạp danh sách giảng viên hàng loạt từ Excel và xuất phiếu bàn giao) và Sinh viên (tra cứu theo lớp niên khóa, trạng thái kích hoạt, khóa/mở khóa và đặt lại mật khẩu).
- **Nhật ký Kiểm toán & Bảo mật:** Tra cứu lịch sử thao tác toàn hệ thống (**Audit Log**) và thiết lập xác thực 2 lớp (**2FA TOTP** qua Google Authenticator), quản lý phiên đăng nhập đang hoạt động.

---

## 3. Công nghệ & Kiến trúc Hệ thống

| Tầng kiến trúc | Công nghệ sử dụng |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 4, React Router 7, Recharts, KaTeX (LaTeX Math), Lucide React, Joi |
| **Backend** | Node.js 20+, Express 4 (Modular Monolith), PostgreSQL 16 (`pg`), JWT (Access + Refresh Token rotation), Bcrypt.js |
| **AI & Xử lý Tài liệu** | Google Gemini API (`@google/genai`), RAG-lite TF-IDF Chunking, PDF.js, Mammoth (`.docx`), ExcelJS (`.xlsx`) |
| **Bảo mật & Kiểm thử** | Helmet, Express Rate Limit (Draft-7), TOTP 2FA, Vitest + React Testing Library (100 tests), Node Integration Test Runner (179 tests) |

### Cấu trúc thư mục
```text
ezquizzz/
├── .github/workflows/           # Pipeline CI tự động (Frontend Build/Test + Clean Migrations + Backend Integration Tests)
├── docs/                        # Tài liệu kiến trúc (RBAC, Anti-cheat Model, Data Integrity, Deployment)
├── public/                      # Tài nguyên tĩnh (logo, icons)
├── src/                         # Frontend (Feature-Sliced Architecture)
│   ├── app/                     # Providers & Router Guards
│   ├── features/                # Nghiệp vụ theo phân hệ (admin, auth, student, teacher)
│   ├── pages/                   # Các trang giao diện & hệ thống CSS responsive
│   ├── shared/                  # API client, UI components dùng chung, MathRenderer (KaTeX), SvgRenderer
│   ├── widgets/                 # Khung điều hướng (Admin / Teacher / Student Dashboard Shells)
│   └── test/                    # Bộ kiểm thử giao diện & nghiệp vụ Frontend (Vitest)
└── server/                      # Backend (Modular Monolith)
    ├── database/                # Schema PostgreSQL 16 & 31 bản Migrations tuần tự
    ├── scripts/                 # Công cụ chạy migration, kiểm tra clean schema, backup DB và seed dữ liệu
    ├── src/
    │   ├── config/              # Quản lý cấu hình & biến môi trường
    │   ├── http/                # Routes theo Portal, Middleware bảo mật & Joi validation schemas
    │   ├── infrastructure/      # Kết nối PostgreSQL Pool, Gemini AI Service, Mailer, Cronjobs
    │   ├── modules/             # Module nghiệp vụ (academic, attempts, auth, dashboards, outcomes, questions, quizzes, reports, users)
    │   └── shared/              # Tiện ích chống gian lận, Audit Log, SSE
    └── test/                    # Bộ kiểm thử tích hợp Backend & hợp đồng API (179 integration tests)
```

---

## 4. Hướng dẫn Cài đặt & Khởi chạy

### Bước 1: Cài đặt thư viện
```bash
npm install
cd server && npm install && cd ..
```

### Bước 2: Khởi động PostgreSQL 16 & Cấu hình `.env`
Khởi chạy container PostgreSQL 16 qua Docker Compose (hoặc sử dụng PostgreSQL 16 cài đặt sẵn trên máy):
```bash
docker compose up -d
```

Sao chép file môi trường mẫu và cập nhật cấu hình kết nối cơ sở dữ liệu, `JWT_SECRET` và `GEMINI_API_KEY`:
```powershell
copy server\.env.example server\.env
```

### Bước 3: Chạy Migration & Khởi tạo Dữ liệu Mẫu (Seed)
```bash
npm run db:migrate --prefix server
npm run db:seed:demo --prefix server
```
> **Lưu ý:** Script [`server/scripts/seed_demo_data.js`](server/scripts/seed_demo_data.js) sử dụng cơ chế **Idempotent Upsert** trên PostgreSQL 16: tự động khởi tạo đầy đủ 2 học kỳ, 2 học phần (`[DBS201] Hệ cơ sở dữ liệu`, `[BAE10123] Tiếng Anh cơ bản 1`), 6 chuẩn đầu ra CLO kèm Rubric 4 mức, 5 phân công Hội đồng Ngân hàng Đề, 3 lớp học phần (`22CT1`, `22CT2`, `22TA1`), 27 câu hỏi CLO (đủ 4 loại câu hỏi, công thức LaTeX, sơ đồ SVG và trạng thái thẩm định) cùng ca thi mẫu và kết quả bài làm của sinh viên. Nếu tài khoản đã tồn tại trong DB, script giữ nguyên mật khẩu hiện tại (có thể truyền cờ `--reset-passwords` nếu muốn đặt lại mật khẩu mặc định).

### Bước 4: Khởi chạy ứng dụng
```bash
# Chạy đồng thời cả Frontend (port 5173) và Backend (port 5000)
npm run dev:full
```
Truy cập ứng dụng tại: **`http://localhost:5173`**

---

## 5. Tài khoản Mẫu (Sau khi chạy `db:seed:demo`)

| Vai trò | Đường dẫn đăng nhập | Tài khoản (Email / MSSV) | Mật khẩu mặc định (khi tạo mới) | Ghi chú vai trò |
| :--- | :--- | :--- | :--- | :--- |
| **Quản trị viên** | `/admin/login` | `admin@gmail.com` | `Admin@123456` | Phòng Đào tạo & Khảo thí |
| **Giảng viên 1** | `/teacher/login` | `teacher@gmail.com` | `Teacher@123456` | GV giảng dạy `22CT1`, `22CT2`, `22TA1`; Biên soạn & Phản biện `DBS201`; Phản biện `BAE10123` |
| **Giảng viên 2** | `/teacher/login` | `cuongntp@dau.edu.vn` | `Teacher@123456` | ThS Nguyễn Tất Phú Cường — Biên soạn ngân hàng đề `DBS201` & `BAE10123` |
| **Sinh viên 1** | `/login` | `2251220067` *(hoặc `anh_2251220067@dau.edu.vn`)* | `Student@123456` | Lê Ngọc Ánh — Lớp `22CT2` (Đã hoàn thành bài thi mẫu `DBS201`) |
| **Sinh viên 2** | `/login` | `2251220053` *(hoặc `hau_2251220053@dau.edu.vn`)* | `Student@123456` | Lê Văn Hậu — Lớp `22CT2` (Đã hoàn thành bài thi mẫu `DBS201`) |
| **Sinh viên 3** | `/login` | `2251220068` *(hoặc `an_2251220068@dau.edu.vn`)* | `Student@123456` | Nguyễn Văn An — Lớp `22CT2` & `22TA1` |
| **Sinh viên 4** | `/login` | `2251220099` *(hoặc `anh_2251220099@dau.edu.vn`)* | `Student@123456` | Lê Tuấn Anh — Lớp `22CT2` |

---

## 6. Kiểm thử & Đảm bảo Chất lượng (CI / Verification)

Hệ thống được bảo vệ bởi pipeline kiểm thử tự động toàn diện:

```bash
# 1. Kiểm tra quy chuẩn mã nguồn (ESLint)
npm run lint

# 2. Chạy bộ kiểm thử giao diện & nghiệp vụ Frontend (Vitest - 27 suites / 100 tests)
npm run test

# 3. Kiểm tra khởi tạo sạch 31 bản Migrations trên PostgreSQL
npm run db:migrate:verify-clean --prefix server

# 4. Chạy bộ kiểm thử tích hợp Backend & Database (179 integration tests)
npm run test:backend

# 5. Chạy toàn bộ quy trình xác minh (Lint + Frontend Tests + Build + Backend Integration Tests)
npm run verify
```

---

## 7. Thông tin Đồ án Tốt nghiệp

- **Đề tài:** Xây dựng Hệ thống Khảo thí Trực tuyến và Đo lường Chuẩn đầu ra Học phần (CLO / OBE)
- **Sinh viên thực hiện:** Lê Ngọc Ánh — **MSSV:** `2251220067`
