# Hướng dẫn Triển khai Production

> Tài liệu triển khai cho **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi** (React 19 + Vite 7 Frontend, Node.js 20 + Express 4 Backend, PostgreSQL 16).

---

## 1. Sơ đồ triển khai khuyến nghị

```mermaid
flowchart LR
    User["Trình duyệt người dùng"] -->|"HTTPS 443"| Nginx["Nginx Reverse Proxy + Static SPA"]
    Nginx -->|"/ (dist/)"| Static["Frontend Build (Vite 7)"]
    Nginx -->|"/api/* (hỗ trợ SSE)"| Node["Node.js 20 + Express (PM2 / systemd)"]
    Node --> PG[("PostgreSQL 16")]
    Node --> Gemini["Google Gemini 2.5 Flash API"]
    Node --> SMTP["SMTP Mail Server"]
```

---

## 2. Quy trình đóng gói & khởi chạy

### 2.1. Build Frontend
```powershell
npm ci
npm run build
# Đầu ra nằm tại thư mục dist/ — phục vụ trực tiếp bằng Nginx / CDN
```

### 2.2. Chuẩn bị Backend & Migration
```powershell
cd server
npm ci --omit=dev
npm run migrate
NODE_ENV=production node src/server.js
```
Khuyến nghị quản lý tiến trình bằng **PM2** hoặc **systemd** với chế độ tự khởi động lại và ghi log xoay vòng.

---

## 3. Lưu ý cấu hình Reverse Proxy (Nginx)

Hệ thống sử dụng **Server-Sent Events (SSE)** cho:
- Luồng thông báo thời gian thực: `GET /api/notifications/stream`
- Luồng giám sát phòng thi trực tiếp: `GET /api/teacher/reports/:quizId/monitor/stream`

Do đó trong block `location /api/` của Nginx cần bật các thiết lập chống buffering:

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
}
```

---

## 4. Checklist Bảo mật & Vận hành Production

- Đặt `NODE_ENV=production` và `FRONTEND_URL=https://domain-cua-ban`.
- Sinh `JWT_SECRET` và `JWT_REFRESH_SECRET` ngẫu nhiên tối thiểu 64 ký tự (không dùng giá trị mặc định).
- Bật **2FA TOTP** cho toàn bộ tài khoản Quản trị viên (`admin_two_factor`).
- Bảo vệ khóa `GEMINI_API_KEY` bằng biến môi trường máy chủ, giới hạn quota trên Google AI Studio.
- Thiết lập lịch sao lưu tự động PostgreSQL hàng ngày (`pg_dump --format=custom`) và kiểm thử khôi phục định kỳ.
- Kiểm tra healthcheck endpoint và đảm bảo **Cron Job tự động nộp bài hết giờ** chạy duy nhất 1 thực thể nếu scale nhiều worker.
