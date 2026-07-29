# Triển khai và vận hành EZQuizzz

## Chạy bản demo bằng Docker

Yêu cầu Docker Desktop/Compose v2. Từ thư mục gốc:

```powershell
$env:FRONTEND_URL = 'http://localhost:8080'
docker compose --env-file server/.env up --build -d
docker compose ps
```

Lệnh trên dùng các khóa đã cấu hình trong `server/.env` cho backend và Google
OAuth của frontend. Biến `FRONTEND_URL` được ép về cổng Docker `8080` để không
lấy nhầm origin `5173` của môi trường dev. Nếu chưa có `server/.env`, tạo từ
`server/.env.example` và thay toàn bộ placeholder/secret trước khi chạy.

Mở `http://localhost:8080`. Backend tự đợi MySQL healthy, chạy toàn bộ
migration theo manifest rồi mới khởi động. Kiểm tra trực tiếp:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
docker compose logs -f backend
```

`/api/health` chỉ trả `200` khi kết nối MySQL thành công; nếu DB lỗi endpoint
trả `503`. Log backend là JSON một dòng, có `requestId`, `userId`, `route`,
`statusCode` và `durationMs`, không ghi request body hoặc token.

## Biến môi trường bắt buộc khi deploy thật

- `JWT_SECRET`: chuỗi ngẫu nhiên tối thiểu 32 ký tự, không dùng giá trị demo.
- `MYSQL_ROOT_PASSWORD` (hoặc thay compose bằng một DB user riêng).
- `FRONTEND_URL`: origin HTTPS thật của frontend.
- `GOOGLE_CLIENT_ID`, email, Gemini và ZaloPay nếu bật các tính năng tương ứng.

MySQL và mysql2 đều chạy UTC. Chỉ đổi `OPS_CRON_SCHEDULE` khi có nhu cầu vận
hành cụ thể; job mặc định chạy mỗi 5 phút, không chồng lấn lần chạy trước.

## Migration

Ứng dụng chạy migration trước khi bind server trong Docker Compose. Khi chạy
ngoài Docker:

```powershell
npm run db:migrate --prefix server
npm run db:migrate:status --prefix server
```

Với DB mới đã nạp `database_schema.sql`, dùng:

```powershell
node server/scripts/db-migrate.js up --baseline-from-schema
```

Không chỉnh sửa migration đã áp dụng. Luôn thêm file mới vào cuối
`server/database/migrations/manifest.js`.

## Sao lưu và khôi phục

Máy chạy lệnh cần có `mysqldump` trong `PATH`. Script không đưa mật khẩu lên
dòng lệnh; nó truyền `MYSQL_PWD` riêng cho tiến trình con:

```powershell
npm run db:backup --prefix server
```

Mặc định file nằm trong `server/backups`. Có thể đặt `DB_BACKUP_DIR` và
`MYSQLDUMP_BIN`. Kiểm tra file backup định kỳ và diễn tập khôi phục trên DB
khác trước khi coi backup là hợp lệ:

```powershell
mysql -h localhost -P 3307 -u root -p ezquizz_restore_test `
  -e "source server/backups/ezquizz-<timestamp>.sql"
```

## Load test nộp bài

Cài [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), tạo một attempt
đang làm và chạy 50 lượt nộp đồng thời vào cùng attempt:

```powershell
$env:BASE_URL = 'http://localhost:5000'
$env:STUDENT_TOKEN = '<access-token>'
$env:QUIZ_ID = '<quiz-id>'
$env:ATTEMPT_ID = '<attempt-id>'
$env:ANSWERS_JSON = '[{"questionId":1,"selectedOptionId":2}]'
k6 run server/load/submit-attempt.k6.mjs
```

Kịch bản chấp nhận `200` hoặc `409` idempotent/concurrent-state, nhưng chặn mọi
phản hồi `5xx`, yêu cầu tỉ lệ lỗi HTTP dưới 2% và p95 dưới 2 giây.

## Kiểm tra dependency

Backend production phải vượt qua cổng audit trước khi merge:

```powershell
npm audit --prefix server --omit=dev --audit-level=high
```

Frontend dùng SPA client-side (`BrowserRouter`), không dùng React Server
Components, route action hay server action. Ở thời điểm khóa phiên bản, npm vẫn
báo advisory `GHSA-qwww-vcr4-c8h2` cho chế độ RSC của React Router mới nhất.
Không hạ xuống 7.11 để làm mất cảnh báo vì bản đó còn thiếu các bản vá XSS khác;
theo dõi upstream và nâng ngay khi có bản phát hành đã vá.

## Dừng và dọn bản demo

```powershell
docker compose down
```

Lệnh trên giữ volume DB/uploads. Chỉ dùng `docker compose down -v` khi chủ động
muốn xóa toàn bộ dữ liệu demo và đã xác nhận không cần khôi phục.
