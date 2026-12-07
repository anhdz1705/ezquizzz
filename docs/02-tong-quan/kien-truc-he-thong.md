# Kiến trúc Hệ thống — EzQuiz

> Tài liệu mô tả kiến trúc phần mềm tổng thể, luồng dữ liệu cốt lõi và tổ chức mã nguồn của **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi**.

---

## 1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart TB
    subgraph Client["Trình duyệt người dùng (React 19 + Vite 7 SPA)"]
        UI_Admin["Portal Quản trị viên"]
        UI_Teacher["Portal Giảng viên"]
        UI_Student["Portal Sinh viên"]
        State["API Client + Auth Context + FSD Features"]
        UI_Admin --> State
        UI_Teacher --> State
        UI_Student --> State
    end

    subgraph Backend["Backend REST API (Node.js 20 + Express 4)"]
        MW["Security Layer (Helmet, CORS, Rate Limit, JWT Auth, RBAC, Joi)"]
        Modules["Domain Modules (auth, admin, academic, questions, ai, quizzes, student, reports, outcomes)"]
        Cron["Background Scheduler (node-cron: auto-submit expired attempts)"]
        Excel["ExcelJS Report Engine (.xlsx)"]
        MW --> Modules
        Modules --> Excel
        Cron --> Modules
    end

    subgraph Infra["Dịch vụ & Lưu trữ"]
        PG[("PostgreSQL 16 (36 bảng)")]
        Gemini["Google Gemini 2.5 Flash API"]
        SMTP["SMTP Mail Service (Nodemailer)"]
    end

    State -->|"HTTPS / JSON + Bearer JWT"| MW
    Modules -->|"pg Connection Pool (Parameterized SQL)"| PG
    Modules -->|"Prompt + Document Context"| Gemini
    Modules -->|"OTP / Notification Emails"| SMTP
```

---

## 2. Phân lớp Backend (Modular Monolith)

Mã nguồn backend nằm tại `server/src/`, tổ chức theo hướng **Modular Monolith** để đảm bảo ranh giới nghiệp vụ rõ ràng nhưng triển khai đơn giản, hiệu năng cao:

| Thư mục (`server/src/`) | Trách nhiệm chính |
| --- | --- |
| `app.js` / `server.js` | Khởi tạo Express app, gắn middleware bảo mật, đăng ký router, khởi động cron jobs và graceful shutdown. |
| `config/` | Đọc biến môi trường (`env.js`), kết nối PostgreSQL pool (`db.js`), cấu hình SMTP & AI client. |
| `middleware/` | `authMiddleware` (JWT + session check), `requireRole`, `validate` (Joi), `rateLimiter`, `errorHandler`, `activityLogger`. |
| `modules/auth/` | Đăng nhập, đăng ký, refresh token, 2FA TOTP cho Admin, quên/đặt lại mật khẩu, quản lý phiên đăng nhập. |
| `modules/admin/` | Quản lý tài khoản, nhật ký hoạt động (Audit Log + Export `.xlsx`), phản hồi liên hệ, thống kê tổng quan. |
| `modules/academic/` | Học kỳ (kèm cờ `is_active`), Học phần, CLO, Thành phần đánh giá, Lớp học phần, Sinh viên lớp, Phân công giảng dạy. |
| `modules/questions/` | Ngân hàng câu hỏi, ánh xạ CLO, bộ lọc đa tiêu chí, Import/Export Excel, ghi log truy cập câu hỏi. |
| `modules/ai/` | Trích xuất văn bản tài liệu, xây dựng prompt có cấu trúc, gọi Gemini 2.5 Flash sinh câu hỏi & kiểm chứng schema đầu ra. |
| `modules/quizzes/` | CRUD bài thi, Ma trận rút đề (`blueprint`), Rubric 4 mức, kiểm tra cửa sổ ca thi (`close - open > duration`), kỳ thi chung, công bố điểm. |
| `modules/student/` | Bắt đầu làm bài (tạo Snapshot bất biến), auto-save đáp án, nộp bài & chấm điểm tự động, ghi nhận sự kiện chống gian lận, Smart Review (SM-2). |
| `modules/reports/` | Báo cáo tổng hợp & chi tiết bài thi, danh sách Đã thi/Vắng/Cấm thi, phân tích câu hỏi CTT ($p$, $D$, Distractor), xuất báo cáo ExcelJS (`.xlsx`). |
| `modules/outcomes/` | Tổng hợp mức độ đạt CLO theo học phần (`CourseAttainment`), sổ điểm sinh viên (`StudentGradebook`), so sánh giữa các học kỳ mở. |
| `modules/notifications/` | Thông báo trong ứng dụng cho giảng viên & sinh viên. |
| `modules/dashboards/` | API tổng hợp KPI nhanh cho màn hình Tổng quan Admin, Giảng viên và Sinh viên. |

---

## 3. Luồng dữ liệu trọng tâm

### 3.1. Luồng tổ chức thi & chấm điểm bất biến

```mermaid
sequenceDiagram
    participant T as "Giảng viên / Admin"
    participant API as "Backend API"
    participant DB as "PostgreSQL"
    participant S as "Sinh viên"

    T->>API: "Tạo đề thi + Ma trận CLO + Lịch ca thi"
    API->>API: "Kiểm tra close_at - open_at > duration"
    API->>DB: "Lưu quizzes, quiz_settings, quiz_blueprint_rules"
    S->>API: "POST /api/student-dashboard/quiz/:id/start"
    API->>DB: "Kiểm tra enrollment, không bị cấm thi, trong giờ mở"
    API->>DB: "Tạo quiz_attempts + Snapshot câu hỏi & đáp án"
    API-->>S: "Trả đề thi đã trộn + thời gian còn lại"
    loop "Trong quá trình làm bài"
        S->>API: "Auto-save đáp án & ghi log sự kiện giám sát"
        API->>DB: "Cập nhật attempt_answers & exam_session_events"
    end
    S->>API: "POST /api/student-dashboard/quiz/:id/submit"
    API->>DB: "Chấm điểm trên Snapshot + tính Rubric & CLO"
    T->>API: "PUT /api/teacher/quizzes/:id/release-results"
    API->>DB: "Đánh dấu is_result_released = true"
    S->>API: "Xem điểm, đáp án & phản hồi CLO"
```

### 3.2. Luồng AI sinh câu hỏi từ tài liệu

1. Giảng viên tải lên tài liệu học tập (`PDF` qua `pdfjs-dist`, `DOCX` qua `mammoth`, hoặc `TXT`) hoặc dán nội dung đoạn văn.
2. Client gửi ngữ cảnh cùng ràng buộc sư phạm (Học phần, CLO, bậc Bloom, độ khó, số câu) lên `POST /api/teacher/ai/generate-questions`.
3. Backend chuẩn hóa prompt có cấu trúc JSON schema nghiêm ngặt, gọi **Google Gemini 2.5 Flash**.
4. Hệ thống hậu kiểm định dạng (số phương án, đúng 1 hoặc nhiều đáp án hợp lệ, có giải thích), lưu vết vào `ai_question_generations` và trả bản nháp về giao diện.
5. Giảng viên rà soát, chỉnh sửa nội dung/công thức KaTeX và xác nhận lưu vào Ngân hàng câu hỏi chính thức.

---

## 4. Kiến trúc bảo mật nhiều lớp

- **Lớp truyền tải & HTTP**: `helmet()`, cấu hình CORS chặt theo `FRONTEND_URL`, giới hạn kích thước payload JSON.
- **Lớp chống lạm dụng**: `express-rate-limit` riêng cho nhóm Auth (đăng nhập, quên mật khẩu), AI Generation và API chung.
- **Lớp xác thực**: Access Token ngắn hạn + Refresh Token lưu hash trong `auth_sessions` hỗ trợ thu hồi phiên từ xa; hỗ trợ 2FA TOTP cho Admin (`admin_two_factor`).
- **Lớp dữ liệu**: 100% truy vấn dùng parameterized queries (`$1, $2...`) chống SQL Injection; kiểm tra schema request bằng Joi trước khi vào tầng service.
