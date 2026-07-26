# EZQuizzz — Hướng dẫn cho AI Agent

> Đọc file này TRƯỚC TIÊN khi làm việc với repo. Chi tiết cách đặt code vào đúng
> thư mục: `docs/CODING_GUIDE.md`. Quyết định kiến trúc: `docs/adr/`.

## Dự án là gì

EZQuizzz — nền tảng thi trắc nghiệm online (đồ án tốt nghiệp), 3 vai trò:

- **Student (Học viên)**: join bài thi bằng mã/link/QR, làm bài có chống gian lận
  (theo dõi rời tab, copy, fullscreen), autosave, xem kết quả/ôn tập quiz cộng đồng.
- **Teacher (Giảng viên)**: ngân hàng câu hỏi (CRUD + import CSV + sinh câu hỏi AI
  qua Gemini), tạo/quản lý bài thi bằng wizard, báo cáo + an ninh phòng thi,
  đóng góp quiz cho cộng đồng, gói subscription trả phí qua ZaloPay (AI credits).
- **Admin**: quản lý người dùng, danh mục hệ thống, duyệt quiz cộng đồng, giao dịch.

**Ngôn ngữ sản phẩm là TIẾNG VIỆT** — mọi chuỗi hiển thị/message API là tiếng Việt
có dấu, UTF-8. Tuyệt đối không làm hỏng encoding (không dùng PowerShell
`Set-Content`/`Out-File` cho file nguồn; xem giao thức trong `docs/adr/ADR-0001`).

## Tech stack

| Phần | Công nghệ |
|---|---|
| Frontend | React 19 + Vite 7, Tailwind v4 + CSS thường theo page, react-router 7, Context (không Redux), fetch (không axios) |
| Backend | Node 20 + Express 4 (CommonJS), mysql2 pool, SQL thuần (không ORM), JWT + auth_sessions |
| Database | **MySQL 8** (chính thức — ADR-0002); migration qua ledger `schema_migrations` + `server/scripts/db-migrate.js` |
| Test | FE: Vitest + Testing Library (mock ở TẦNG FETCH). BE: node:test integration thật (spawn server + DB riêng `*_test`) |
| Tích hợp | Google OAuth (student), Gemini (`@google/genai`), ZaloPay sandbox, Nodemailer |

## Kiến trúc (sau chuỗi refactor ARCH-003→025, 2026-07)

- **Frontend**: feature-first — `src/app → src/pages → src/widgets|src/features → src/shared`.
- **Backend**: modular monolith — `src/http/portals → src/modules/<domain> (controller → service) → src/infrastructure`.
- Chuỗi refactor ĐÃ HOÀN TẤT (ARCH-025, 2026-07-26): `server/controllers/`,
  `server/services/`, `server/utils/`, `src/services/`, `src/contexts/`,
  `src/components/` không còn tồn tại. Boundary giữa các tầng được khóa bằng
  `no-restricted-imports`/`no-restricted-modules` trong `eslint.config.js`.
- CSS 4 dashboard là aggregator `@import` (ARCH-024) — sửa style trong partial ở
  `css/` cạnh page, KHÔNG đổi thứ tự @import (thứ tự là cascade).

## Các hợp đồng KHÔNG ĐƯỢC PHÁ

1. **92 API route** bị đóng băng trong `server/test/contracts/apiRouteManifest.js`;
   `serverBootstrap.test.js` snapshot cả thứ tự mount/middleware của Express.
   Thêm/đổi endpoint = phải cập nhật manifest CÓ CHỦ ĐÍCH trong cùng PR.
2. **Thứ tự route là hành vi**: trong teacher portal, `/quizzes/:quizId/join-code`
   và các PUT contribution phải đứng TRƯỚC `/quizzes/:id`.
3. `server/database/schema/database_schema.sql` có `DROP DATABASE` ở dòng 6 —
   **không bao giờ** chạy lên database có dữ liệu. Migration mới: thêm file +
   append vào `server/database/migrations/manifest.js`, tương thích MySQL 8 +
   mysql2 (không `DELIMITER`, không `ADD COLUMN IF NOT EXISTS` kiểu MariaDB).
4. Attempt lifecycle (snapshot bất biến, idempotent submit, row-lock) được khóa
   bởi 30 test trong `quizAttempt.test.js` — không sửa hành vi khi chưa hiểu test.
5. 2 ký tự U+FFFD trong `src/features/teacher/question-bank/lib/csvImport.js`
   là CHỦ ĐÍCH (logic dò encoding CSV) — không "sửa". Mojibake cũ còn lại trong
   vài file UI là tồn đọng đã được chấp nhận, không tự ý sửa hàng loạt.

## Lệnh quan trọng

```bash
npm run dev:full        # chạy cả FE (5173) + BE (5000)
npm run verify          # lint + test FE + build + test BE — CHẠY TRƯỚC KHI COMMIT
npm run test            # 13 smoke test FE (vitest)
npm run test:backend    # 70 integration test BE (cần MySQL, tự tạo/xóa DB *_test)
cd server && npm run db:migrate         # áp migration mới
cd server && npm run db:migrate:status  # xem trạng thái ledger
```

## Quy ước làm việc

- Branch: `feature/...`, `bugfix/...`, `refactor/...` từ `develop`; Conventional Commits
  (xem `docs/GIT_WORKFLOW.md`). PR vào `develop`, merge commit (không squash).
- File mới: cảnh báo từ 300 dòng, trên 500 phải có lý do. ESLint baseline hiện tại:
  0 error / 13 warning — KHÔNG được thêm warning mới.
- Authorization là trách nhiệm backend (`docs/authorization-matrix.md`); guard FE
  chỉ là UX.
- Tiến độ chuỗi refactor + PR nào đang mở: hỏi người dùng hoặc xem `git log`.
