# Hướng dẫn viết code vào cấu trúc mới (sau refactor ARCH-003→025)

> Đọc kèm: `CLAUDE.md` (tổng quan dự án), `docs/adr/ADR-0001-target-architecture.md`
> (quyết định kiến trúc), `server/src/modules/README.md` (quy ước module backend).

---

## 1. FRONTEND — feature-first (`src/`)

### Hướng phụ thuộc (một chiều, vi phạm = sai kiến trúc)

```
app  →  pages  →  widgets | features  →  shared
```

- `features/<role>/**` KHÔNG import `app/`, `pages/`, `widgets/`.
- CẤM import chéo role: `features/student/**` ↛ `features/teacher|admin/**` (và ngược lại).
- Import cross-folder dùng alias `@/` (vd `@/features/auth`); file legacy chưa refactor giữ relative.

### Đặt file mới vào đâu?

| Bạn đang viết... | Đặt vào |
|---|---|
| Trang mới (routing + composition, 150–300 dòng) | `src/pages/<public\|auth\|student\|teacher\|admin>/TenPage.jsx` + đăng ký route trong `src/app/router/routes.jsx` (dashboard → `lazy()`) |
| UI/logic thuộc một nghiệp vụ của một role | `src/features/<role>/<feature>/` với các thư mục con **chỉ tạo khi cần**: `ui/` (component), `model/` (hook, schema, state), `lib/` (hàm thuần), `api/` (gọi backend) |
| Khối layout lớn dùng lại giữa nhiều page (sidebar/khung dashboard, navbar) | `src/widgets/<ten-widget>/` (ui/, model/, lib/, index.js) |
| Hàm/component dùng chung KHÔNG thuộc nghiệp vụ nào | `src/shared/` (`api/`, `ui/`, `lib/`, `validation/`) — không biến thành "thùng utils": chỉ bỏ vào khi ≥2 nơi khác role thật sự dùng |
| Guard/route/provider toàn app | `src/app/router/`, `src/app/providers/` |

Ví dụ feature hiện có để bắt chước: `src/features/teacher/question-bank/`,
`src/features/student/practice-quizzes/`, `src/widgets/navbar/`.

### Gọi API từ frontend

Luôn qua client dùng chung `src/shared/api/client.js`:

```js
// src/features/teacher/<feature>/api/xxxApi.js
import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;
const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,       // teacher/student: throw khi body không phải JSON
    requireToken: true,     // teacher/admin: luôn gửi Authorization
    ...options,
});

export const getSomething = (id) => req(`${API}/something/${id}`);
```

- Mỗi role có "khẩu vị" option riêng — nhìn file api cùng role đã có và làm giống.
- Upload file có tiến trình: dùng `uploadWithProgress` của client.
- `src/services/` ĐÃ XÓA (ARCH-025). Barrel tổng hợp mỗi role: `src/features/teacher/api.js`,
  `src/features/admin/api.js` — API mới thêm vào feature api module rồi re-export ở barrel
  nếu panel role đó đang dùng `import * as api`.

### CSS

- Stylesheet lớn của mỗi dashboard vẫn nạp Ở PAGE (`TeacherDashboard.css`,
  `AdminPortal.css`, `DashboardPage.css`, `StudentQuizExperience.css`). Từ ARCH-024
  các file này là aggregator `@import` các partial trong `css/` cạnh page — sửa style
  thì sửa TRONG partial, GIỮ NGUYÊN thứ tự @import (thứ tự là cascade); component
  KHÔNG tự import partial riêng.
- Component/page mới độc lập: tạo file CSS cạnh nó và side-effect import, hoặc dùng
  class Tailwind (public pages). Không CSS Modules.

### Test

- Smoke test đặt ở `src/test/`, mock ở TẦNG FETCH qua `renderWithProviders`/`mockApi`
  trong `src/test/testUtils.jsx` (KHÔNG mock module — test phải sống sót khi file
  di chuyển). Seed đăng nhập bằng `seedAuth('student'|'teacher'|'admin')`.

---

## 2. BACKEND — modular monolith (`server/src/`)

### Chuỗi phụ thuộc

```
http/portals/*.routes.js → modules/<domain>/*.controller.js → *.service.js → infrastructure/database
```

### Đặt file mới vào đâu?

| Bạn đang viết... | Đặt vào |
|---|---|
| Endpoint mới cho domain đã có module | Handler vào `server/src/modules/<domain>/<...>.controller.js`, SQL/business vào `<...>.service.js`, mount trong `src/http/portals/<portal>.routes.js` **và cập nhật `test/contracts/apiRouteManifest.js` trong cùng PR** |
| Domain mới | `server/src/modules/<domain>/{<domain>.controller.js, <domain>.service.js}`; nhiều portal → `teacher.controller.js`/`admin.controller.js`... |
| Adapter hệ thống ngoài (email, AI, payment, storage) | `server/src/infrastructure/<loai>/` |
| Hàm thuần dùng chung nhiều module | `server/src/shared/` (vd `antiCheatUtils`, `activityLog`) |
| Migration DB | File `.sql` mới trong `server/database/migrations/` + **append vào `manifest.js`** (`inSchemaSnapshot: false`); cú pháp MySQL 8 + mysql2: không `DELIMITER`, không `ADD COLUMN IF NOT EXISTS`; chạy `npm run db:migrate` |
| Integration test | `server/test/integration/xxx.test.js` + thêm vào `TEST_FILES` trong `test/run-integration-tests.js` |

### Quy tắc bắt buộc (chi tiết: `server/src/modules/README.md`)

1. **Controller 0 SQL** — chỉ parse input, validate, map response. Message tiếng Việt
   trả client nằm ở controller.
2. **Service nhận `connection = db` làm tham số CUỐI** ở mọi hàm chạm DB, để tham gia
   transaction của caller. Transaction mới → dùng `withTransaction` từ
   `src/infrastructure/database/withTransaction.js`.
3. **Gọi chéo module CHỈ qua `*.service.js`** — cấm controller→controller, cấm SQL
   vào bảng "của" module khác khi module đó đã có service tương ứng.
   Mẫu: `contact.service` → `notifications.service.safeNotifyAdmins(payload, connection)`.
4. Lỗi nghiệp vụ: `throw` Error có `error.statusCode` — `errorHandler` sẽ map;
   hoặc controller bắt và trả `res.status(...)` với message cụ thể.
5. `server/controllers/`, `server/services/`, `server/utils/` và các facade root
   (`db.js`, `mailer.js`) ĐÃ XÓA (ARCH-020→025) — toàn bộ code nằm trong `server/src/`.
   Pool DB: `server/src/infrastructure/database/pool.js`. Boundary được khóa bằng
   `no-restricted-imports`/`no-restricted-modules` trong `eslint.config.js`.

### Ví dụ module chuẩn để bắt chước

- Nhỏ gọn: `server/src/modules/contact/` (controller validate + service INSERT + gọi chéo notifications).
- Hai portal: `server/src/modules/categories/` (teacher.controller + admin.controller chung categories.service).
- Có transaction + gọi chéo trong transaction: `server/src/modules/questions/questions.service.js`
  (`updateQuestion` gọi `approval.service.invalidateQuestionApprovals(questionId, teacherId, connection)`).
- Chuẩn đầu ra & Động cơ đo lường OBE: `server/src/modules/outcomes/`
  (`teacher.controller.js` + `courses.service.js`, `alignment.service.js`, `attainment.service.js` tính toán ma trận thực chứng và xuất kiểm định AUN-QA).

---

## 3. Checklist trước khi mở PR

```bash
npm run verify          # lint (0 error, không thêm warning) + test FE + build + test BE
```

- [ ] Không đổi URL/payload/response của endpoint có sẵn (manifest 93 route không đổi
      trừ khi PR chủ đích thêm endpoint — khi đó cập nhật manifest + authorization-matrix).
- [ ] Chuỗi tiếng Việt mới gõ đúng UTF-8 có dấu; không phát sinh ký tự � mới.
- [ ] File mới < 300 dòng (hoặc ghi lý do trong PR); file legacy không tăng dòng.
- [ ] Endpoint mới có dòng trong `docs/authorization-matrix.md` + cân nhắc integration test.
