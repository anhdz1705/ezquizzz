# Hướng dẫn Cài đặt & Chạy Dự án Cục bộ

## 1. Yêu cầu môi trường

- **Node.js**: phiên bản `>= 20.x` (kèm `npm >= 10.x`).
- **PostgreSQL**: phiên bản `16.x` (đang chạy service trên máy hoặc qua Docker).
- **Khóa API Google Gemini**: để sử dụng tính năng AI sinh câu hỏi (`GEMINI_API_KEY`).

---

## 2. Cài đặt phụ thuộc

Tại thư mục gốc dự án (`ezquizzz/`):

```powershell
# 1. Cài đặt phụ thuộc Frontend
npm install

# 2. Cài đặt phụ thuộc Backend
cd server
npm install
cd ..
```

---

## 3. Cấu hình biến môi trường

Tạo file `server/.env` (tham khảo từ `server/.env.example`):

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# Kết nối PostgreSQL
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ezquiz

# JWT Secrets (nên dùng chuỗi ngẫu nhiên >= 32 ký tự)
JWT_SECRET=your_access_secret_key
JWT_REFRESH_SECRET=your_refresh_secret_key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Google Gemini AI (sinh câu hỏi tự động)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

# SMTP (tùy chọn cho gửi email xác thực & quên mật khẩu)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@example.com
SMTP_PASS=your_app_password
```

Nếu frontend cần trỏ sang API ngoài `http://localhost:5000`, cấu hình `VITE_API_URL` trong file `.env` tại thư mục gốc.

---

## 4. Khởi tạo Cơ sở dữ liệu

```powershell
# Tạo database ezquiz (nếu chưa có)
psql -U postgres -c "CREATE DATABASE ezquiz;"

# Chạy các migration khởi tạo 36 bảng & dữ liệu nền
cd server
npm run migrate
cd ..
```

---

## 5. Khởi chạy Ứng dụng

Mở 2 cửa sổ terminal song song (hoặc chạy script đồng thời từ thư mục gốc):

```powershell
# Terminal 1 — Backend Express API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
npm run dev
```

Truy cập trình duyệt tại `http://localhost:5173`.

---

## 6. Chạy kiểm thử & Kiểm tra chất lượng mã

```powershell
# Kiểm tra quy tắc mã nguồn ESLint
npm run lint

# Chạy kiểm thử Frontend (Vitest)
npm run test

# Kiểm thử build production Frontend
npm run build

# Chạy toàn bộ bộ kiểm thử tích hợp Backend (196 test cases)
npm run test:backend
```
