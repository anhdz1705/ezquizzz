# EzQuizzz

EzQuizzz là nền tảng thi trắc nghiệm trực tuyến phục vụ đồ án tốt nghiệp, tập trung vào quy trình tạo đề, tổ chức làm bài, chấm điểm tự động và phân tích kết quả học tập cho ba nhóm người dùng: học viên, giảng viên và quản trị viên.

Mục tiêu của dự án là xây dựng một hệ thống quiz có thể demo end-to-end: giảng viên quản lý ngân hàng câu hỏi và bài thi, học viên làm bài có lưu tiến độ, hệ thống chấm điểm và trả kết quả, quản trị viên kiểm soát người dùng và duyệt tài khoản giảng viên.

## Tính năng chính

### Học viên

- Đăng ký, đăng nhập, đăng nhập Google và đặt lại mật khẩu.
- Xem dashboard học tập, thống kê tiến độ, lịch sử làm bài và danh sách bài thi.
- Lọc bài thi theo danh mục, độ khó, trạng thái và từ khóa.
- Xem thông tin bài thi, số lượt làm, điểm đạt, lịch sử các lần nộp.
- Làm bài với bộ đếm thời gian, tự động lưu đáp án, cắm cờ câu hỏi cần xem lại.
- Tự động nộp khi hết giờ.
- Xem kết quả, leaderboard và review đáp án kèm giải thích.
- Cập nhật hồ sơ, đổi mật khẩu và upload ảnh đại diện.

### Giảng viên

- Dashboard thống kê số bài thi, câu hỏi, lượt nộp và điểm trung bình.
- Quản lý ngân hàng câu hỏi: tạo, sửa, xóa mềm, tìm kiếm, lọc và import nhanh.
- AI sinh câu hỏi nháp từ nội dung bài giảng, cho phép rà soát và lưu vào ngân hàng câu hỏi.
- Tạo danh mục cá nhân theo môn/học phần riêng; vẫn dùng được danh mục hệ thống do admin tạo.
- Quản lý bài thi: tạo/sửa/xóa, lưu nháp, xuất bản, cấu hình thời gian và điểm đạt.
- Wizard tạo bài thi gồm thông tin đề, chọn câu hỏi, cài đặt và preview giao diện học viên.
- Cấu hình shuffle câu hỏi, shuffle đáp án, giới hạn lượt làm và hiển thị giải thích.
- Xem báo cáo bài thi, danh sách lượt nộp và thống kê câu hỏi có tỷ lệ sai cao.
- Cập nhật hồ sơ giảng viên và đổi mật khẩu mặc định sau khi được duyệt.

### Quản trị viên

- Dashboard tổng quan người dùng, bài thi, câu hỏi, danh mục và lượt làm bài.
- Quản lý người dùng theo vai trò và trạng thái tài khoản.
- Khóa hoặc mở tài khoản học viên/giảng viên.
- Quản lý danh mục hệ thống dùng chung cho câu hỏi và bài thi.
- Duyệt yêu cầu trở thành giảng viên.
- Tạo tài khoản giảng viên sau khi duyệt và gửi email thông báo.
- Nhận cập nhật realtime khi có yêu cầu giảng viên mới thông qua Server-Sent Events.

### Trang công khai

- Trang chủ giới thiệu sản phẩm.
- Trang tính năng, bảng giá, FAQ và liên hệ.
- Form liên hệ lưu dữ liệu vào backend.
- Form đăng ký yêu cầu tài khoản giảng viên.

## Công nghệ sử dụng

### Frontend

- React 19
- Vite
- React Router
- React Toastify
- Lucide React
- Recharts
- Joi
- CSS thuần theo từng module giao diện

### Backend

- Node.js
- Express
- MySQL 8
- mysql2/promise
- JWT
- bcryptjs
- Nodemailer
- Google Auth Library
- Server-Sent Events cho realtime admin

### Database

Schema MySQL hiện có 19 bảng, bao gồm:

- `users`, `student_profiles`, `teacher_profiles`
- `teacher_requests`, `contact_messages`
- `quiz_categories`, `questions`, `question_options`
- `quizzes`, `quiz_questions`, `quiz_settings`
- `quiz_attempts`, `attempt_answers`
- `exam_sessions`, `question_reports`, `bookmarks`
- `notifications`, `activity_logs`, `ai_feedbacks`

Các bảng `exam_sessions` và `ai_feedbacks` đã được chuẩn bị để phát triển tiếp tính năng chống gian lận và phân tích học tập bằng AI.

Danh mục bài thi/câu hỏi được tách theo phạm vi:

- `system`: danh mục hệ thống do admin tạo, mọi giảng viên có thể sử dụng.
- `teacher`: danh mục cá nhân do giảng viên tạo, chỉ tài khoản giảng viên đó nhìn thấy và sử dụng.

## Cấu trúc thư mục

```text
ezquizzz/
├── src/                    # Frontend React
│   ├── components/         # Component dùng chung
│   ├── contexts/           # Auth context
│   ├── pages/              # Public, học viên, giảng viên, admin
│   └── services/           # API client
├── server/                 # Backend Express
│   ├── controllers/        # Xử lý nghiệp vụ
│   ├── middlewares/        # Auth và error handler
│   ├── routes/             # API routes
│   └── database_schema.sql # Schema và seed data MySQL
├── public/                 # Static assets
└── docs/                   # Tài liệu dự án
```

## Yêu cầu môi trường

- Node.js 20 trở lên
- npm
- MySQL 8 trở lên
- Tài khoản Gmail app password nếu muốn gửi email thật bằng Nodemailer
- Google OAuth Client ID nếu muốn bật đăng nhập Google

## Cấu hình môi trường

Tạo file `.env` ở thư mục gốc frontend:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_BACKEND_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

Tạo file `server/.env`:

```env
PORT=5000

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=ezquizz

JWT_SECRET=replace_with_a_strong_secret

FRONTEND_URL=http://localhost:5173
TEACHER_LOGIN_URL=http://localhost:5173/teacher/login

EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password

GOOGLE_CLIENT_ID=your_google_client_id
```

## Cài đặt và chạy dự án

### 1. Cài dependencies frontend

```bash
npm install
```

### 2. Cài dependencies backend

```bash
cd server
npm install
```

### 3. Khởi tạo database

Chạy file schema trong MySQL Workbench hoặc bằng terminal:

```bash
mysql -u root -p < server/database_schema.sql
```

File schema sẽ tạo database `ezquizz`, tạo bảng và thêm dữ liệu mẫu. Lưu ý: lệnh này có `DROP DATABASE IF EXISTS ezquizz`, vì vậy không chạy trên database đang chứa dữ liệu cần giữ.

Nếu database đã tồn tại từ phiên bản cũ, chạy migration sau một lần để bổ sung phạm vi danh mục:

```bash
mysql -u root -p ezquizz < server/migrate_category_scope.sql
```

Nếu database đã tồn tại trước bản nâng cấp trải nghiệm làm bài, chạy thêm migration bảo mật phiên thi:

```bash
mysql -u root -p ezquizz < server/migrate_quiz_security.sql
```

### Import CSV mẫu

File `teacher_import_questions_sample.csv` ở thư mục gốc dùng để test import câu hỏi. Trước khi import, đăng nhập giảng viên và tạo danh mục cá nhân tên `Triết học Mác-Lênin`, sau đó vào Ngân hàng câu hỏi và chọn Import CSV.

### AI sinh câu hỏi

Trong dashboard giảng viên, vào Ngân hàng câu hỏi và chọn `AI sinh câu hỏi`. Phiên bản hiện tại sinh câu hỏi nháp từ nội dung đầu vào và yêu cầu giảng viên rà soát trước khi lưu vào ngân hàng câu hỏi.

### 4. Chạy backend

```bash
cd server
npm start
```

Backend mặc định chạy tại:

```text
http://localhost:5000
```

Kiểm tra API:

```text
http://localhost:5000/api
```

### 5. Chạy frontend

Mở terminal khác tại thư mục gốc dự án:

```bash
npm run dev
```

Frontend mặc định chạy tại:

```text
http://localhost:5173
```

## Tài khoản demo

Nếu dùng seed data trong `server/database_schema.sql`, có thể đăng nhập bằng:

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Admin | `admin@quizzonline.vn` | `admin123` |
| Giảng viên | `minh@university.edu.vn` | `teacher123` |
| Học viên | `student@ezquizzz.vn` | `student123` |

## Scripts thường dùng

Frontend:

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

Backend:

```bash
cd server
npm start
npm run dev
```

## API chính

- `POST /api/auth/login`
- `POST /api/auth/register`
- `POST /api/auth/google-login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `GET /api/student-dashboard/summary`
- `GET /api/student-dashboard/quizzes`
- `POST /api/student-dashboard/quiz/:id/start`
- `POST /api/student-dashboard/quiz/:id/submit`
- `POST /api/student-dashboard/quiz/save-answer`
- `GET /api/student-dashboard/quiz/review/:attemptId`
- `GET /api/teacher/dashboard`
- `GET /api/teacher/questions`
- `POST /api/teacher/questions`
- `POST /api/teacher/ai/generate-questions`
- `GET /api/teacher/quizzes`
- `POST /api/teacher/quizzes`
- `GET /api/teacher/reports`
- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `GET /api/admin/categories`
- `GET /api/admin/teacher-requests`
- `POST /api/teacher-requests`
- `POST /api/contact`

## Định hướng phát triển tiếp theo

Các chức năng nên ưu tiên để tăng điểm khác biệt cho đồ án:

- AI Quiz Builder: giảng viên upload tài liệu hoặc nhập nội dung, hệ thống tạo câu hỏi trắc nghiệm có đáp án và giải thích.
- Learning Analytics: phân tích điểm yếu theo chủ đề, độ khó và đề xuất bài luyện tiếp theo cho học viên.
- Anti-cheat Lite: ghi nhận chuyển tab, copy, right click, thoát fullscreen vào `exam_sessions` và hiển thị cảnh báo trong báo cáo giảng viên.
- Notification Center: thay dữ liệu thông báo mock bằng bảng `notifications`.
- Question Reports: cho học viên báo lỗi câu hỏi và giảng viên xử lý phản hồi.

## Ghi chú bảo mật

- API học viên lấy danh tính từ JWT, không nhận `userId` từ query string để tránh truy cập dữ liệu của người dùng khác.
- Route học viên chỉ cho phép role `student`.
- Mật khẩu được hash bằng bcrypt.
- JWT secret, tài khoản email và thông tin database phải đặt trong `.env`, không commit lên repository.
