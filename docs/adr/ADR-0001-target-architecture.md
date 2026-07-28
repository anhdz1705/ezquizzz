# ADR-0001: Kiến trúc đích cho tái cấu trúc EZQuizzz

- Trạng thái: Đã chấp nhận (2026-07-26)
- Người quyết định: Chủ dự án
- Bối cảnh liên quan: ARCH-001 (avatar storage adapter), ARCH-002 (tách app/server bootstrap + contract test, hiện 93 route)

## Bối cảnh

Một số file đã phình quá lớn và trộn nhiều trách nhiệm, khiến việc phát triển và sửa lỗi khó khăn:

- `src/pages/GiangVien/TeacherDashboard.jsx` (~3.831 dòng, 15 component) + `TeacherDashboard.css` (~6.652 dòng)
- `src/pages/Admin/AdminDashboard.jsx` (~1.802 dòng), `src/pages/HocVien/DashboardPage.jsx` (~1.338 dòng)
- `server/controllers/studentDashboardController.js` (~2.994 dòng), `server/controllers/teacherController.js` (~1.920 dòng)

Frontend và backend chưa theo một mô hình thư mục nhất quán. Cần tái cấu trúc **không đổi hành vi**: giữ nguyên các API endpoint (hiện 93 URL/payload/response), giữ nguyên UI, và tuyệt đối không làm hỏng chuỗi tiếng Việt/UTF-8.

## Quyết định

### 1. Frontend: feature-first giản lược

```
src/
├── app/        # router/, providers/ (layouts/ chỉ tạo khi thật cần)
├── pages/      # public/ auth/ student/ teacher/ admin/ — chỉ routing + composition (~150–300 dòng)
├── widgets/    # navbar/, teacher-dashboard-shell/, student-dashboard-shell/, admin-dashboard-shell/
├── features/
│   ├── auth/ notifications/
│   ├── teacher/  overview/ question-bank/ quiz-builder/ quiz-management/
│   │             community-contributions/ reports/ billing/ profile/ shared/
│   ├── student/  dashboard-overview/ my-quizzes/ practice-quizzes/ history/
│   │             quiz-attempt/ quiz-result/ profile/ shared/
│   └── admin/    overview/ users/ categories/ community-moderation/ payments/ shared/
└── shared/     # api/ ui/ lib/ validation/ styles/ assets/
```

Hướng phụ thuộc (một chiều): `app → pages → widgets/features → shared`.

Quy tắc:
- Mỗi feature chỉ tạo `api/`, `model/`, `ui/`, `lib/` khi thực sự cần — **không tạo skeleton rỗng**, không thêm tầng `entities`.
- Profile tách theo role (`features/teacher/profile`, `features/student/profile`) vì hai bên gọi API/schema khác nhau; `features/profile` dùng chung chỉ tạo khi hợp nhất thật sự (hậu refactor).
- Cấm import chéo role (`features/student` ↛ `features/teacher|admin`, v.v.).
- API calls đi qua `shared/api/client.js`; các service theo role cũ (`src/services/*.js`) được giữ làm **facade tạm** và xóa ở PR cleanup cuối.

### 2. Backend: modular monolith

```
server/
├── index.js                # bootstrap tương thích, mỏng (đã có từ ARCH-002)
├── src/
│   ├── app.js  server.js   # đã có từ ARCH-002
│   ├── config/             # env.js, paths.js (đã có)
│   ├── http/
│   │   ├── api.routes.js   # danh sách mount CÓ THỨ TỰ
│   │   ├── portals/        # *.routes.js theo portal (auth/teacher/student/admin/…)
│   │   └── middleware/     # authMiddleware, errorHandler
│   ├── infrastructure/
│   │   ├── database/       # pool.js, withTransaction.js, migrator.js
│   │   ├── email/  storage/  ai/  payments/
│   ├── modules/
│   │   ├── auth/ users/ categories/ questions/ quizzes/ attempts/ reports/
│   │   ├── community/ subscriptions/ payments/ notifications/ contact/ dashboards/
│   └── shared/             # chỉ logic thật sự dùng chung — không phải "thùng utils"
├── database/  scripts/  test/  uploads/
```

Hướng phụ thuộc: `route → controller → service → (repository) → database`.

Quy ước module:
- File đặt tên `<portal>.controller.js` (khi module phục vụ nhiều portal) và `<name>.service.js`.
- **Controller chỉ chuyển đổi HTTP input/output — không chứa SQL.** Mẫu chuẩn có sẵn: `communityReviewController.js`.
- **Service giữ business rule + SQL + ranh giới transaction** (quyết định D1: không xây repository layer đại trà; ngoại lệ duy nhất là `modules/attempts/attemptSnapshots.repository.js` vì snapshot engine vốn là các hàm connection-first thuần SQL).
- Mọi hàm service nhận `connection = db` làm tham số cuối để tham gia transaction của caller.
- Import chéo module **chỉ ở tầng service**; cấm controller→controller, cấm đụng repository của module khác; portal chỉ import `*.controller.js` + middleware.
- `modules` không được import `http/**`.
- Ngoại lệ có chủ đích: `protect`/`restrictTo` trong `src/http/middleware/authMiddleware.js` giữ nguyên SQL inline (chắn 79 endpoint — blast radius lớn nhất repo, refactor không mua thêm giá trị cấu trúc).

### 3. Kỷ luật PR (quyết định D2)

- Mỗi PR đúng **một capability**; PR move-only không đổi URL/payload/response.
- Mỗi PR extraction gồm 2 commit: (1) move thuần — `git mv` cho nguyên file (diff phải là R100), thân hàm byte-identical khi move một phần, chỉ đổi `require`/`exports`; (2) follow-up cơ học được liệt kê rõ trong mô tả PR.
- `server/test/contracts/apiRouteManifest.js` (hiện 93 route) **không được sửa trong refactor thuần cấu trúc** — mọi diff vào file này phải là thay đổi capability có chủ đích.
- Không kết hợp refactor cấu trúc với TypeScript, Redux, ORM, workspace hoặc CSS Modules.
- FE: tách JSX trước, stylesheet lớn giữ nguyên và vẫn import ở page (bảo toàn cascade); tách CSS ở PR riêng cuối chuỗi bằng aggregator `@import` + chứng minh byte-concat.
- Ratchet kích thước: file MỚI cảnh báo từ 300 dòng, trên 500 dòng phải ghi lý do trong PR. File legacy chỉ được giảm dòng.
- Chỉ một branch tại một thời điểm được sửa mỗi "file nóng" (TeacherDashboard.jsx, hai god controller, các CSS lớn).

### 4. Giao thức chống vỡ font/UTF-8 (bắt buộc từng PR)

1. Move nguyên file bằng `git mv` — diff phải hiện **R100**.
2. Move một phần: giữ thân hàm byte-identical; review bằng `git diff --color-moved=dimmed-zebra`.
3. Census dấu tiếng Việt trước/sau PR phải bằng nhau: `git grep -cP "[\x{00C0}-\x{1EF9}]" -- server src`
4. Quét mojibake phải rỗng: `git grep -nP "Ã.|Â[^ ]|\x{FFFD}" -- src server`
5. File mới: UTF-8 **không BOM**. 8 file có BOM hiện hữu: giữ nguyên BOM khi move.
6. Không dùng PowerShell `Set-Content`/`Out-File` cho file nguồn (mặc định ANSI/BOM); chỉ dùng editor/tool chuẩn UTF-8 hoặc `git mv`.
7. Không chuẩn hóa CRLF/LF giữa chừng; `.gitattributes` chỉ cân nhắc ở PR cuối và chỉ khi `git add --renormalize .` cho diff rỗng.

### 5. Cổng xác minh mỗi PR

```
npm run verify   # = lint + build + test:backend (bổ sung test frontend khi có harness)
```

- `test:backend` chạy 2 lần để bắt flake.
- Census diacritics + quét mojibake (mục 4).
- `git diff --stat`: file legacy chỉ giảm dòng; manifest 93 route không đổi nếu PR không chủ đích thêm endpoint.
- Smoke tay theo checklist trong mô tả PR đối với bề mặt chưa có test tự động.

## Hệ quả

- Chuỗi ~23 PR nhỏ (ARCH-003 → ARCH-025), mỗi PR revert sạch bằng `git revert -m 1 <merge>`.
- Trong giai đoạn chuyển tiếp tồn tại facade hai phía (FE `src/services/*`, BE `db.js`/`mailer.js`/`utils/*`) — xóa toàn bộ ở PR cleanup cuối kèm bật boundary lint (`no-restricted-imports`).
- Các file lớn còn lại sau refactor (AiQuestionModalV2, QuestionBankPanel, TeacherQuizWizard, ReportPanel, 2 ProfilePanel) được ghi thành backlog hậu refactor, không xử lý trong chuỗi này.
