# EZQuizzz

EZQuizzz là hệ thống thi trắc nghiệm trực tuyến phục vụ đồ án tốt nghiệp. Dự án hỗ trợ giảng viên tạo và quản lý bài kiểm tra, học viên tham gia bằng mã/link/QR, học viên tự ôn tập qua thư viện quiz công khai, admin quản lý hệ thống, AI hỗ trợ sinh câu hỏi, anti-cheat report và xác minh email tài khoản.

Hai luồng học viên chính:

- Bài kiểm tra do giảng viên yêu cầu: học viên nhận mã, link hoặc QR để tham gia.
- Ôn tập miễn phí: học viên vào thư viện public practice quiz và tự luyện tập.

## Tính Năng Chính

### Student

- Đăng ký, đăng nhập, đăng nhập Google và đặt lại mật khẩu.
- Tham gia bài kiểm tra bằng mã tham gia.
- Tham gia bằng link `/join/:code`.
- Scan QR để mở link tham gia.
- Xem danh sách bài kiểm tra đã tham gia trong Student Portal.
- Làm bài, lưu câu trả lời, nộp bài, xem kết quả và review đáp án khi được phép.
- Ôn tập miễn phí bằng public practice quiz.
- Xem lịch sử làm bài.
- Cập nhật hồ sơ học viên, ảnh đại diện và mật khẩu.

### Teacher

- Đăng ký trực tiếp, xác minh email một lần rồi sử dụng Teacher Portal, không cần admin phê duyệt.
- Dashboard giảng viên với thống kê quiz, câu hỏi, lượt nộp và điểm.
- Quản lý ngân hàng câu hỏi.
- Import câu hỏi bằng CSV từ `samples/teacher_import_questions_sample.csv`.
- AI sinh câu hỏi nháp bằng Gemini, cho phép review/chỉnh sửa trước khi lưu.
- Subscription chỉ dành cho giảng viên: Free, Teacher Pro, Organization, AI Credits theo tháng, thanh toán ZaloPay sandbox và lịch sử billing.
- Tạo, sửa, xóa quiz.
- Bật/tắt join code, join link và QR.
- Công khai quiz thành bài ôn tập public practice.
- Xem report bài làm và anti-cheat report.
- Cập nhật hồ sơ giảng viên.

### Admin

- Quản lý user theo vai trò và trạng thái.
- Quản lý category hệ thống.
- Quản lý giao dịch thanh toán, doanh thu nhanh và chi tiết callback provider.
- Duyệt hoặc từ chối nội dung quiz cộng đồng.

## Công Nghệ Sử Dụng

### Frontend

- React
- Vite
- React Router
- React Toastify
- Lucide React
- Recharts
- Joi
- qrcode.react
- CSS file riêng theo page/component

### Backend

- Node.js
- Express
- PostgreSQL 16
- pg (node-postgres)
- JWT
- bcryptjs
- Nodemailer
- Google Auth Library
- Gemini API qua `@google/genai`

## Cấu Trúc Thư Mục

```text
ezquizzz/
├── src/                                  # Frontend React + Vite
│   ├── components/                       # Component dùng chung
│   ├── contexts/                         # Auth context
│   ├── pages/                            # Public, Student, Teacher, Admin
│   └── services/                         # API clients
├── server/                               # Backend Express
│   ├── controllers/                      # Business controllers
│   ├── middlewares/                      # Auth/error middleware
│   ├── routes/                           # API routes
│   ├── services/                         # AI/service helpers
│   ├── utils/                            # Notification/anti-cheat helpers
│   ├── scripts/                          # DB utility scripts
│   │   └── seed_demo_data.js             # Seed demo bằng bcrypt
│   ├── uploads/                          # Runtime uploads, chỉ giữ .gitkeep
│   └── database/
│       ├── schema/
│       │   └── database_schema.sql
│       ├── migrations/
│       └── seeds/
│           └── seed_demo_data.sql         # Guard/no-op, dùng Node script để seed demo
├── scripts/                              # Script tiện ích frontend/root
├── samples/
│   └── teacher_import_questions_sample.csv
├── public/
└── docs/
```

## Cấu Hình Môi Trường

Không ghi secret thật vào README hoặc commit lên repository. Chỉ commit `.env.example` và `server/.env.example`.

Frontend `.env` ở thư mục gốc:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_API_URL=http://localhost:5000/api
VITE_BACKEND_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your_google_client_id_here
```

Backend `server/.env`:

```env
PORT=5000
DB_CLIENT=postgres
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=ezquizz_secret_local
DB_NAME=ezquizz

JWT_SECRET=replace_with_a_strong_secret

FRONTEND_URL=http://localhost:5173
EMAIL_VERIFICATION_TTL_HOURS=24

EMAIL_USER=your_email@example.com
EMAIL_PASS=your_email_app_password_here

GOOGLE_CLIENT_ID=your_google_client_id_here

AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
AI_QUESTION_MAX_COUNT=10
AI_QUESTION_MAX_CONTENT_LENGTH=8000
```

## Cài Đặt Dependencies

Root:

```bash
npm install
```

Server:

```bash
cd server
npm install
```

## Chạy Project

Chạy cả backend và frontend từ root:

```bash
npm run dev:full
```

Chạy riêng backend:

```bash
cd server
npm run dev
```

Chạy riêng frontend:

```bash
npm run dev
```

Backend mặc định: `http://localhost:5000`

Frontend mặc định: `http://localhost:5173`

Kiểm tra API gốc: `http://localhost:5000/api`

## Database Setup (PostgreSQL 16)

Schema chính thức nằm tại:

```text
server/database/schema/database_schema_postgres.sql
```

Hệ thống chạy trên PostgreSQL 16 qua Docker container `ezquizz-postgres` (hoặc PostgreSQL local).

Khởi động container cơ sở dữ liệu:

```powershell
docker run -d --name ezquizz-postgres -e POSTGRES_PASSWORD=ezquizz_secret_local -e POSTGRES_DB=ezquizz -p 5432:5432 postgres:16-alpine
```

(Nếu container đã tồn tại: `docker start ezquizz-postgres`)

Khởi tạo schema và seed dữ liệu demo:

```powershell
# Chạy migrations
npm run db:migrate --prefix server

# Hoặc khởi tạo dữ liệu mẫu (demo accounts, quizzes, questions, snapshots)
npm run db:seed:demo --prefix server
```

### Migration ledger & Quản trị

Migrations được quản lý bằng bảng `schema_migrations` và runner `server/scripts/db-migrate.js`; thứ tự thực thi nằm trong `server/database/migrations/manifest.js`. Engine chính thức là PostgreSQL 16 (xem [ADR-0003](file:///docs/adr/ADR-0003-migrate-to-postgresql.md)). Chạy các lệnh trong thư mục `server/`:

| Tình huống | Lệnh |
|---|---|
| Kiểm tra trạng thái migrations | `npm run db:migrate:status` |
| Áp dụng migrations mới | `npm run db:migrate` |
| Xác minh migration trên DB sạch | `npm run db:migrate:verify-clean` |
| Khởi tạo dữ liệu mẫu (Seed Demo) | `npm run db:seed:demo` |
| Sao lưu cơ sở dữ liệu (`pg_dump`) | `npm run db:backup` |
| Chạy kiểm thử tự động (195 tests) | `npm run test:integration` |

Hướng dẫn migration loại bỏ Teacher Verification/Institution:
`docs/teacher-verification-institution-removal.md`.

## Seed Demo Data

Seed demo chính dùng Node script để hash mật khẩu bằng `bcryptjs`. Không insert plain text vào cột `users.password`.

```bash
cd server
npm run db:seed:demo
```

File script:

```text
server/scripts/seed_demo_data.js
```

File `server/database/seeds/seed_demo_data.sql` chỉ là guard/no-op để nhắc không seed tài khoản demo bằng SQL plain text.

Seed demo tạo/cập nhật:

- 3 tài khoản demo: admin, teacher, student.
- 5 categories: Cơ sở dữ liệu, Lập trình Java, Mạng máy tính, Công nghệ phần mềm, Tiếng Anh cơ bản.
- 40 câu hỏi mẫu, mỗi câu có 4 options và đúng 1 option correct.
- 4 public practice quizzes.
- 2 exam quizzes có join code.
- Quiz settings cho từng quiz.
- Một vài attempt practice mẫu cho student demo.

### Demo Accounts

| Vai trò | Email | Password |
| --- | --- | --- |
| Admin | `admin@ezquizzz.local` | `admin123` |
| Teacher | `teacher@ezquizzz.local` | `teacher123` |
| Student | `student@ezquizzz.local` | `student123` |

### Demo Quizzes

Public practice quizzes:

- `On tap SQL JOIN co ban`
- `On tap Java OOP`
- `On tap Mang may tinh`
- `On tap Tieng Anh CNTT`

Exam quizzes có join code:

- `Kiem tra Co so du lieu 15 phut` với code `SQL101`
- `Kiem tra Java OOP chuong 1` với code `JAVA01`

## API Chính

Auth:

- `POST /api/auth/login`
- `POST /api/auth/register`
- `POST /api/auth/register/teacher`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`
- `POST /api/auth/google-login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

Student:

- `GET /api/student-dashboard/summary`
- `GET /api/student-dashboard/quizzes`
- `GET /api/student-dashboard/history`
- `POST /api/student-dashboard/join/lookup`
- `POST /api/student-dashboard/join`
- `GET /api/student-dashboard/my-quizzes`
- `GET /api/student-dashboard/practice-quizzes`
- `GET /api/student-dashboard/practice-quizzes/:id`
- `GET /api/student-dashboard/quiz/:id`
- `POST /api/student-dashboard/quiz/:id/start`
- `POST /api/student-dashboard/quiz/:id/submit`
- `POST /api/student-dashboard/quiz/save-answer`
- `POST /api/student-dashboard/quiz/security-event`
- `GET /api/student-dashboard/quiz/review/:attemptId`
- `GET /api/join/:code`

Teacher:

- `GET /api/teacher/dashboard`
- `GET /api/teacher/categories`
- `POST /api/teacher/categories`
- `GET /api/teacher/questions`
- `POST /api/teacher/questions`
- `POST /api/teacher/questions/bulk-create`
- `POST /api/teacher/ai/generate-questions`
- `GET /api/teacher/subscription/me`
- `GET /api/teacher/subscription/plans`
- `POST /api/teacher/subscription/payments/zalopay/create`
- `GET /api/teacher/subscription/payments/:orderId`
- `GET /api/teacher/subscription/payments`
- `GET /api/teacher/billing/overview`
- `GET /api/teacher/billing/payments`
- `GET /api/teacher/billing/credits`
- `GET /api/teacher/quizzes`
- `POST /api/teacher/quizzes`
- `POST /api/teacher/quizzes/:quizId/join-code`
- `PUT /api/teacher/quizzes/:quizId/join-code/disable`
- `PUT /api/teacher/quizzes/:quizId/publish-practice`
- `PUT /api/teacher/quizzes/:quizId/unpublish-practice`
- `GET /api/teacher/reports`
- `GET /api/teacher/reports/:quizId/security`
- `GET /api/teacher/reports/:quizId/security/:attemptId/events`

Admin:

- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id/status`
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `GET /api/admin/community-contributions`
- `PUT /api/admin/community-contributions/:quizId/approve`
- `PUT /api/admin/community-contributions/:quizId/reject`
- `GET /api/admin/payments/summary`
- `GET /api/admin/payments`
- `GET /api/admin/payments/:id`

Contact/notifications:

- `POST /api/contact`
- `GET /api/notifications`
- `GET /api/notifications/unread-count`

## Flow Demo Nhanh

Flow 1: Teacher tạo quiz, bật mã và QR

- Login `teacher@ezquizzz.local`.
- Vào dashboard giảng viên.
- Tạo quiz hoặc mở quiz demo.
- Bật mã tham gia.
- Copy code/link hoặc scan QR.

Flow 2: Student join quiz

- Login `student@ezquizzz.local`.
- Nhập code `SQL101` hoặc `JAVA01`, hoặc mở `/join/SQL101`.
- Tham gia bài kiểm tra.
- Làm bài.
- Nộp bài.
- Xem kết quả/review nếu setting cho phép.

Flow 3: Public Practice

- Teacher công khai quiz thành bài ôn tập.
- Student vào mục Ôn tập.
- Chọn quiz public practice.
- Làm bài và xem kết quả.

Flow 4: AI sinh câu hỏi

- Teacher vào ngân hàng câu hỏi.
- Chọn AI sinh câu hỏi.
- Nhập nội dung/chủ đề.
- Backend kiểm tra gói, max câu/lần và AI Credits trước khi gọi provider.
- Review và chỉnh sửa câu hỏi nháp.
- Lưu vào ngân hàng câu hỏi.

Flow 4.1: Teacher subscription + AI Credits

- Gói Free có 10 AI Credits/tháng và tối đa 5 câu/lần sinh.
- Gói Teacher Pro có 300 AI Credits/tháng và tối đa 20 câu/lần sinh.
- Gói Organization có 2.000 AI Credits/tháng và tối đa 50 câu/lần sinh.
- Teacher Pro và Organization thanh toán qua ZaloPay sandbox trong môi trường phát triển.
- Sau khi payment callback hợp lệ hoặc status query xác nhận thành công, backend kích hoạt subscription và cấp AI Credits theo gói.
- Teacher xem Billing & Usage để kiểm tra gói hiện tại, ngày hết hạn, credits còn lại, lịch sử thanh toán và lịch sử cộng/trừ AI Credits.
- Student không bị áp subscription; làm bài, join code/link/QR và ôn tập public practice vẫn miễn phí.

Flow 4.2: ZaloPay sandbox payment

- Chạy migration (qua migration runner — xem mục "Migration ledger" ở trên):

```powershell
cd server
npm run db:migrate
```

- Cấu hình `server/.env` từ `server/.env.example`:

```env
PAYMENT_PROVIDER=zalopay
ZALOPAY_APP_ID=2554
ZALOPAY_KEY1=your_zalopay_key1
ZALOPAY_KEY2=your_zalopay_key2
ZALOPAY_CREATE_ORDER_ENDPOINT=https://sb-openapi.zalopay.vn/v2/create
ZALOPAY_QUERY_ENDPOINT=https://sb-openapi.zalopay.vn/v2/query
ZALOPAY_CALLBACK_URL=http://localhost:5000/api/payments/zalopay/callback
ZALOPAY_REDIRECT_URL=http://localhost:5173/teacher/payment/result
```

- `ZALOPAY_CALLBACK_URL` cần là URL public khi test callback từ ZaloPay server. Khi chạy local, dùng:

```powershell
ngrok http 5000
```

- Sau đó đặt callback URL thành `https://<ngrok-domain>/api/payments/zalopay/callback`.
- Không commit `ZALOPAY_KEY1`, `ZALOPAY_KEY2` hoặc credential thật.

Payment endpoints:

- `POST /api/teacher/subscription/payments/zalopay/create`
- `POST /api/payments/zalopay/callback`
- `GET /api/teacher/subscription/payments/:orderId`
- `GET /api/teacher/subscription/payments`
- `GET /api/teacher/billing/overview`
- `GET /api/teacher/billing/payments`
- `GET /api/teacher/billing/credits`
- `GET /api/admin/payments/summary`
- `GET /api/admin/payments`
- `GET /api/admin/payments/:id`

Hướng dẫn test chi tiết: `docs/zalopay-sandbox-testing.md`.

Flow 4.3: Billing History + Admin Payment Management

- Teacher mở Billing & Usage trong dashboard để xem tổng quan gói, tổng đã thanh toán, payment history và AI credit usage.
- Admin mở tab Thanh toán để xem summary doanh thu, lọc giao dịch theo trạng thái/provider/gói/thời gian và xem chi tiết giao dịch.
- Raw request/response/callback chỉ hiển thị trong màn hình chi tiết của admin.

Flow 5: Đăng ký Teacher

- Người dùng đăng ký tại `/teacher/register`.
- Backend tự gán role `teacher` và gửi liên kết xác minh email một lần.
- Sau khi xác minh thành công, hệ thống tạo session và mở Teacher Portal.
- Không có bước chọn cơ sở giáo dục hoặc admin phê duyệt.

## Ghi Chú Bảo Mật

Không commit:

- `.env`
- `server/.env`
- `node_modules`
- `server/node_modules`
- `dist`
- `.edge-profile`
- logs
- upload thật trong `server/uploads`

Chỉ giữ trong repository:

- `.env.example`
- `server/.env.example`
- `server/uploads/.gitkeep`

Các điểm cần nhớ:

- Mật khẩu trong `users.password` phải là bcrypt hash.
- JWT secret, Gmail app password, Google Client ID và Gemini API key phải đặt trong `.env`.
- Không đưa file upload thật như avatar lên GitHub.
- API protected lấy danh tính từ JWT, không tin user id truyền từ client.

## Scripts Thường Dùng

Frontend/root:

```bash
npm run dev
npm run dev:full
npm run build
npm run lint
npm run preview
```

Backend:

```bash
cd server
npm start
npm run dev
npm run db:seed:demo
```

## Hướng Phát Triển Tiếp Theo

- Quiz Contribution + Admin Review.
- Payment production hardening, refund và invoice khi cần triển khai thương mại đầy đủ.
- Export report CSV.
- Learning Analytics.
- Upload PDF/DOCX cho AI sinh câu hỏi.
- QR nâng cao nếu cần.
- Refactor component/controller lớn sau khi ổn định tính năng.
