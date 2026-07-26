# ADR-0002: Engine CSDL chính thức và migration ledger

- Trạng thái: Đã chấp nhận (2026-07-26)
- Người quyết định: Chủ dự án
- Liên quan: ADR-0001 (kiến trúc đích), PR ARCH-005 (migration ledger)

## Bối cảnh

- 19 file `server/database/migrations/migrate_*.sql` không có tiền tố thứ tự, không có bảng ledger, được chạy tay theo README — trạng thái "đã chạy migration nào" hoàn toàn phụ thuộc trí nhớ người vận hành.
- `database/schema/database_schema.sql` là snapshot bị trễ: **thiếu 5 bảng** chỉ tồn tại trong migrations (`subscription_plans`, `user_subscriptions`, `ai_credit_balances`, `ai_credit_transactions`, `payment_transactions`). Test DB được dựng từ schema nên 12 endpoint billing/payment không thể test trong CI. File schema cũng mở đầu bằng `DROP DATABASE IF EXISTS ezquizz;` (dòng 6) — **tuyệt đối không chạy lên database đang có dữ liệu**.
- CI chạy `mysql:8.0` nhưng local dev dùng XAMPP/MariaDB, và 2 migration billing chứa cú pháp MariaDB-only (`ADD COLUMN/INDEX IF NOT EXISTS`) — lỗi parse trên MySQL 8.
- `migrate_category_scope.sql` dùng `DELIMITER` + stored procedure — mysql2 không thực thi được.

## Quyết định

### 1. MySQL 8 là engine chính thức

- CI giữ nguyên image `mysql:8.0`; đây là môi trường tham chiếu.
- Mọi migration MỚI phải chạy được qua mysql2 trên MySQL 8: **cấm** `DELIMITER`/stored procedure (runner từ chối), **cấm** cú pháp MariaDB-only (`ADD COLUMN IF NOT EXISTS`…). Dùng guard qua `information_schema` hoặc câu lệnh idempotent thuần.
- Database MariaDB (XAMPP) hiện hữu vẫn dùng được: chúng **không chạy lại** migration cũ — chỉ cần `npm run db:migrate:baseline` một lần để ghi nhận trạng thái, sau đó `db:migrate` cho các migration mới (viết bằng cú pháp chung của cả hai engine).
- 2 file billing được sửa tương thích MySQL 8 bằng **edit delete-only** (xóa các khối ALTER thừa — `CREATE TABLE` của chính chúng đã có đủ cột/index; đã kiểm chứng từng cột). Đây là lần duy nhất được sửa file migration cũ, thực hiện TRƯỚC khi ledger ghi checksum đầu tiên.

### 2. Migration ledger + runner (không thêm dependency)

- Bảng `schema_migrations` (`name` UNIQUE, `checksum` sha256 — chuẩn hóa CRLF→LF trước khi băm để ổn định giữa Windows/Linux, `status` = `applied` | `baselined`, `execution_ms`, `applied_at`).
- Thứ tự thực thi nằm ở **`server/database/migrations/manifest.js`** (không đổi tên file .sql để giữ lịch sử git/README/2 test đang tham chiếu). Runner từ chối file .sql không có trong manifest và entry không có file trên đĩa.
- Cờ `inSchemaSnapshot: true` = hiệu ứng đã nằm trong `database_schema.sql`. 16/19 file mang cờ này; 3 file chưa vào schema: `migrate_teacher_subscription_ai_credits.sql`, `migrate_zalopay_subscription_payment.sql`, `migrate_subscription_entitlements.sql`.
- Lệnh (`server/`):
  - `npm run db:migrate` → `up`: chạy mọi migration chưa ghi trong ledger, theo thứ tự manifest.
  - `node scripts/db-migrate.js up --baseline-from-schema` → cho DB **vừa dựng từ schema**: entry có cờ snapshot được ghi `baselined` (không chạy SQL), phần còn lại được thực thi.
  - `npm run db:migrate:baseline` → cho DB **đang chạy tay từ trước** (đã đủ bảng): ghi cả 19 entry là `baselined`; từ chối nếu ledger không rỗng.
  - `npm run db:migrate:status` → bảng trạng thái + cảnh báo checksum drift + file ngoài manifest.

### 3. Test database dựng đủ như production

`createTestDatabase()` sau khi nạp schema (đã lọc DROP/CREATE DATABASE) gọi `migrator.up({ baselineFromSchema: true })` → test DB có đủ 5 bảng billing + 3 gói seed, và CI liên tục xác minh các migration pending chạy được trên MySQL 8. `billingSmoke.test.js` khóa hành vi này.

### 4. Những gì KHÔNG làm

- Không sửa `database_schema.sql` (giữ nguyên cả dòng DROP DATABASE — hazard được ghi chú ở README; file này chỉ dành cho dựng database MỚI).
- Không đổi tên/đánh số lại 19 file migration cũ.
- Không đưa `migrate_category_scope.sql` qua runner ở dạng thực thi (luôn nằm trong nhóm baselined; mọi DB thật đều đã chạy nó bằng mysql CLI từ trước).

## Quy trình vận hành chuẩn

| Tình huống | Lệnh |
|---|---|
| DB mới hoàn toàn | `mysql < database_schema.sql` → `node scripts/db-migrate.js up --baseline-from-schema` |
| DB đang dùng, chưa có ledger | (tự xác nhận DB đã đủ bảng) → `npm run db:migrate:baseline` |
| Có migration mới | `npm run db:migrate` |
| Kiểm tra trạng thái | `npm run db:migrate:status` |

## Hệ quả

- 12 endpoint billing/payment lần đầu tiên được test trong CI; các PR ARCH-016/021 (subscriptions, payments) có lưới an toàn trước khi di chuyển code.
- Checksum drift phát hiện việc sửa file migration cũ — quy tắc từ nay: chỉ thêm migration mới, không sửa file đã ghi ledger.
- README cần cập nhật phần cài đặt DB để trỏ vào quy trình trên (làm trong cùng PR ARCH-005).
