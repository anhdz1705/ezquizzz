# Quy ước module backend (ADR-0001)

Chuỗi phụ thuộc: `portal router → controller → service → (repository) → database`.

## Đặt tên file
- `<name>.controller.js` — một controller mỗi module; nếu module phục vụ nhiều portal
  thì tách `<portal>.controller.js` (vd `teacher.controller.js`, `admin.controller.js`).
- `<name>.service.js` — business rule + SQL + ranh giới transaction.
- Repository chỉ tạo khi thật cần (hiện chỉ dự kiến `attempts/attemptSnapshots.repository.js`).

## Quy tắc
1. **Controller chỉ làm HTTP**: parse/validate input, map output, status code — KHÔNG chứa SQL.
   Message tiếng Việt trả về client nằm ở controller và phải giữ nguyên văn khi di chuyển.
2. **Service nhận `connection = db` làm tham số cuối** ở mọi hàm chạm database, để tham gia
   transaction của caller. Dùng `withTransaction` (src/infrastructure/database) cho site mới.
3. **Import chéo module CHỈ qua `*.service.js`** — cấm controller→controller, cấm đụng
   SQL/repository của module khác. Mẫu chuẩn: `contact.service` gọi
   `notifications.service.safeNotifyAdmins`.
4. `modules/**` không được import `http/**` (chiều ngược route→controller là hợp lệ).
5. Route path/response giữ nguyên tuyệt đối — `test/contracts/apiRouteManifest.js` (92 route)
   là hợp đồng, không được sửa trong chuỗi refactor.

Pilot: `contact/` + `notifications/` (ARCH-013) — dùng làm mẫu cho các module sau.
