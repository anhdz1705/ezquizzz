# EZQuizzz — Hướng dẫn cho AI Agent

> Đọc file này TRƯỚC TIÊN khi làm việc với repo. Chi tiết cách đặt code vào đúng
> thư mục: `docs/CODING_GUIDE.md`. Quyết định kiến trúc: `docs/adr/`.

## Dự án là gì

EZQuizzz — Hệ thống Khảo thí Trực tuyến & Đo lường Chuẩn đầu ra Học phần theo chuẩn OBE / AUN-QA (đồ án tốt nghiệp), gồm 3 vai trò:

- **Student (Sinh viên)**: đăng nhập bằng MSSV/Email hoặc Mã cứu hộ phòng thi (One-time Bypass Code), vào phòng thi bằng mã/link/QR, làm bài có giám sát chống gian lận thời gian thực (theo dõi rời tab, copy, fullscreen, khóa máy), autosave, xem kết quả thi, sổ điểm học phần, bản đồ năng lực CLO và ôn tập thông minh (Smart Review).
- **Teacher (Giảng viên phụ trách học phần)**: quản lý học phần, đề cương & chuẩn đầu ra (CLO), thành phần đánh giá, lớp học phần (import sinh viên Excel, cấp mã cứu hộ phòng thi), ngân hàng câu hỏi (CRUD + import CSV/Excel + sinh câu hỏi AI qua Gemini), tạo/quản lý bài thi bằng wizard, giám thị phòng thi trực tuyến (Mở khóa máy, +Giờ, Mã cứu hộ, Thu bài), báo cáo thống kê câu hỏi (p, D, KR-20) và báo cáo mức đạt chuẩn đầu ra OBE (xuất Excel kiểm định AUN-QA).
- **Admin (Quản trị viên)**: quản trị học vụ (Học kỳ, Học phần, Phân công giảng dạy, Lớp học phần), quản lý tài khoản người dùng (tạo lẻ, nạp sinh viên hàng loạt từ Excel, cấp lại mật khẩu), bảo mật 2FA TOTP và nhật ký kiểm toán (Audit Log).

**Ngôn ngữ sản phẩm là TIẾNG VIỆT** — mọi chuỗi hiển thị/message API là tiếng Việt
có dấu, UTF-8. Tuyệt đối không làm hỏng encoding (không dùng PowerShell
`Set-Content`/`Out-File` cho file nguồn; xem giao thức trong `docs/adr/ADR-0001`).

## Tech stack

| Phần | Công nghệ |
|---|---|
| Frontend | React 19 + Vite 7, Tailwind v4 + CSS thường theo page, react-router 7, Context (không Redux), fetch (không axios), KaTeX, Recharts |
| Backend | Node 20 + Express 4 (CommonJS), `pg` pool + SQL converter, SQL thuần (không ORM), JWT + `auth_sessions` |
| Database | **PostgreSQL 16** (chính thức — ADR-0003); migration qua ledger `schema_migrations` + `server/scripts/db-migrate.js` |
| Test | FE: Vitest + Testing Library (mock ở TẦNG FETCH). BE: node:test integration thật (spawn server + DB riêng `*_test`) |
| Tích hợp | Google OAuth (student), Gemini (`@google/genai`), ExcelJS (`.xlsx`), Nodemailer |

## Kiến trúc (sau chuỗi refactor ARCH-003→025 & nâng cấp OBE/PostgreSQL)

- **Frontend**: feature-first — `src/app → src/pages → src/widgets|src/features → src/shared`.
- **Backend**: modular monolith — `src/http/portals → src/modules/<domain> (controller → service) → src/infrastructure`.
- Chuỗi refactor ĐÃ HOÀN TẤT: `server/controllers/`, `server/services/`, `server/utils/`, `src/services/`, `src/contexts/`, `src/components/` không còn tồn tại. Boundary giữa các tầng được khóa bằng `no-restricted-imports`/`no-restricted-modules` trong `eslint.config.js`.
- CSS các dashboard là aggregator `@import` (ARCH-024) — sửa style trong partial ở `css/` cạnh page, KHÔNG đổi thứ tự `@import` (thứ tự là cascade).

## Các hợp đồng KHÔNG ĐƯỢC PHÁ

1. **API route manifest** bị đóng băng trong `server/test/contracts/apiRouteManifest.js`;
   `serverBootstrap.test.js` snapshot cả thứ tự mount/middleware của Express.
   Thêm/đổi endpoint = phải cập nhật manifest CÓ CHỦ ĐÍCH trong cùng PR.
2. **Thứ tự route là hành vi**: trong teacher portal, các route cụ thể của `/quizzes/...` phải đứng TRƯỚC `/quizzes/:id`.
3. Schema chính thức của hệ thống là `server/database/schema/database_schema_postgres.sql`. Migration mới: thêm file vào `server/database/migrations/` + append vào `server/database/migrations/manifest.js`. Không sửa hoặc xóa các file migration lịch sử đã ghi vào ledger.
4. Attempt lifecycle (snapshot bất biến, idempotent submit, row-lock) được khóa bởi bộ test trong `quizAttempt.test.js` — không sửa hành vi khi chưa hiểu test.
5. 2 ký tự U+FFFD trong `src/features/teacher/question-bank/lib/csvImport.js` là CHỦ ĐÍCH (logic dò encoding CSV) — không "sửa".

## Lệnh quan trọng

```bash
npm run dev:full        # chạy cả FE (5173) + BE (5000)
npm run verify          # lint + test FE + build + test BE — CHẠY TRƯỚC KHI COMMIT
npm run test            # unit/component test FE (vitest)
npm run test:backend    # integration test BE (cần PostgreSQL 16, tự tạo/xóa DB *_test)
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
