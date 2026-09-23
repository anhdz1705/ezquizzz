# EZQuizzz — Kế hoạch nâng cấp, bảo mật và hoàn thiện hệ thống

> Phiên bản: 2026-07-26 · Nhánh: `feature/PLAN-001-improvement-roadmap`
> Tiếp nối chuỗi refactor ARCH-003→025 (`docs/adr/ADR-0001`, `ADR-0002`).
>
> Mọi phát hiện trong tài liệu này đều **đã được xác minh trực tiếp trong mã nguồn**
> và có dẫn chiếu `file:dòng`. Không có mục nào là rủi ro lý thuyết chung chung.
>
> Quy ước: mỗi mục là một PR nhỏ vào `develop`, Conventional Commits, chạy
> `npm run verify` trước khi commit.

---

## 1. Bối cảnh

Chuỗi tái cấu trúc ARCH-003→025 đã hoàn tất: frontend feature-first, backend
modular monolith, ranh giới tầng khóa bằng ESLint, 93 route đóng băng bằng contract
test, vòng đời bài làm có snapshot bất biến. **Cấu trúc đã tốt — không cần refactor thêm.**

Việc còn lại là nội dung bên trong cấu trúc đó. Khảo sát toàn bộ 6 mảng nghiệp vụ
cho thấy ba nhóm vấn đề:

1. **Sáu lỗ hổng nghiêm trọng** cho phép chiếm tài khoản, lộ đáp án, mất dữ liệu
   học viên, và thất thoát tiền của giảng viên trả phí.
2. **Lớp phòng thủ chu vi gần như trống**: không rate limit, không security header,
   không validate env, lỗi trả nguyên stack trace ra client.
3. **Một số tính năng là "code chết"**: lịch mở/đóng đề, ngưỡng chống gian lận,
   `withTransaction` — có trong schema và trong code đọc, nhưng không đường nào ghi
   được giá trị hoặc không nơi nào gọi.

**Mục tiêu:** hệ thống đủ chặt chẽ để bảo vệ trước hội đồng — mỗi quyết định kỹ
thuật có lý do, có test chứng minh, có tài liệu đối chiếu. Phạm vi hạ tầng giữ
nguyên (1 instance Node + 1 MySQL), không mở rộng vượt nhu cầu đồ án.

---

## 2. Ràng buộc bắt buộc tuân thủ

| Ràng buộc | Ảnh hưởng tới kế hoạch |
|---|---|
| 93 route đóng băng trong `server/test/contracts/apiRouteManifest.js` | Endpoint mới **phải** cập nhật manifest có chủ đích trong cùng PR |
| `serverBootstrap.test.js` snapshot thứ tự mount/middleware | Thêm helmet/rate-limit **sẽ** làm test này đỏ → cập nhật snapshot có chủ đích, đây là điểm review quan trọng nhất của đợt SEC |
| Thứ tự route teacher portal là hành vi | Không chèn route mới vào giữa nhóm `/quizzes/...` |
| `database_schema.sql` có `DROP DATABASE` dòng 6 | Thay đổi schema đi qua migration mới + `manifest.js`; không sửa file schema |
| Attempt lifecycle khóa bởi 30 test `quizAttempt.test.js` | Đợt EXAM đọc test trước khi sửa; chỉ thêm test mới |
| 2 ký tự U+FFFD trong `csvImport.js` là chủ đích | Không "sửa" |
| ESLint baseline 0 error / 14 warning | Không thêm warning mới |
| Giao thức UTF-8 (ADR-0001 mục 4) | Không dùng PowerShell `Set-Content`/`Out-File` cho file nguồn |

---

## 3. Những gì đang làm ĐÚNG — không được phá

Ghi nhận rõ để quá trình nâng cấp không làm hỏng phần đã tốt:

**Phiên đăng nhập (xuất sắc).** `session.service.js:131-138` cài đặt **phát hiện
tái sử dụng refresh token** — nếu hash gửi lên không khớp DB thì thu hồi cả phiên.
Đây là mẫu chuẩn OAuth mà nhiều hệ thống thương mại còn thiếu. `protect`
(`authMiddleware.js:20-53`) không tin claim `role` trong JWT mà nạp lại từ DB mỗi
request, kiểm `revoked_at`, `expires_at`, `status`, và `token_version` hai tầng →
logout và khóa tài khoản có hiệu lực **tức thì**.

**Không có SQL injection.** Đã quét toàn bộ service: mọi `ORDER BY` động đều lấy từ
whitelist server-side (`payments.service.js:9-20`, `dashboards/student.controller.js:574`),
`LIMIT`/`OFFSET` luôn qua placeholder, mệnh đề `WHERE` ghép từ mảng chuỗi hằng còn
giá trị luôn đi qua `?`.

**Snapshot bài làm (rất tốt).** `attemptSnapshots.repository.js` chụp đề, đáp án và
cấu hình tại thời điểm bắt đầu. Giảng viên sửa/xóa câu hỏi giữa chừng **không** làm
hỏng bài đang làm. Xáo trộn dùng `crypto.randomInt` (không phải `Math.random`) và
thực hiện **ở server**, mỗi thí sinh một thứ tự riêng.

**Deadline enforce ở server.** `submitQuiz`/`saveAnswer` tính `duration_expired`
bằng SQL từ `started_at` + snapshot — đồng hồ client không có giá trị pháp lý.
Submit idempotent qua `canReview` + `FOR UPDATE`, có double-check sau khi lấy lock.

**Lõi thanh toán ZaloPay (tốt).** Số tiền lấy từ `subscription_plans` phía server,
callback verify HMAC bằng `crypto.timingSafeEqual` (`zalopayClient.js:256-270`),
xử lý trong transaction có `FOR UPDATE`, idempotent, và đối chiếu 3 nguồn số tiền
trước khi kích hoạt gói. `payment_transactions.order_id` đã `UNIQUE` nên cơ chế
thử lại bằng `ER_DUP_ENTRY` hoạt động đúng thiết kế.

**Chống âm số dư credits.** `consumeAiCredits` dùng `SELECT ... FOR UPDATE` + guard
`AND remaining_credits >= ?` trong câu UPDATE. Grant thưởng idempotent theo
`reference_type + reference_id`.

**Chống path traversal upload.** `avatarStorage.validateFilename` chặn đúng cách
bằng `path.basename(filename) !== filename`; hơn nữa tên file sinh hoàn toàn ở
server nên tên do người dùng gửi không bao giờ chạm filesystem.

**Hạ tầng.** Graceful shutdown đầy đủ. CI GitHub Actions chạy MySQL 8 thật. Schema
index dày, dùng `DECIMAL` cho tiền, có CHECK constraint cho trạng thái attempt.
`.gitignore` chặn `server/.env` (đã xác nhận bằng `git check-ignore`). Admin không
tự khóa mình và không khóa admin khác qua UI.

---

## 4. Bảng tổng hợp phát hiện

**P0** = phải sửa trước khi demo · **P1** = ảnh hưởng tính đúng đắn/công bằng ·
**P2** = chất lượng & vận hành · **P3** = nâng cao.

### P0 — Sáu lỗ hổng nghiêm trọng

| # | Phát hiện | Vị trí |
|---|---|---|
| **F1** | Đăng nhập Google chấp nhận `access_token` bất kỳ, **không kiểm audience** → chiếm tài khoản học viên | `auth/googleIdentity.js:26-47`, `pages/auth/LoginPage.jsx:59-63` |
| **F2** | Lời giải (`explanation`) gửi kèm đề **khi đang làm bài** → lộ đáp án qua tab Network | `attemptSnapshots.repository.js:16-33`, `:311-343` |
| **F3** | Gemini lỗi → sinh câu hỏi rác bằng template cục bộ nhưng **vẫn trừ đủ AI Credits** | `aiQuestionService.js:247-257`, `aiGeneration.controller.js:87-105` |
| **F4** | Xóa bài thi là hard delete + `quiz_attempts` **không có FK** → mất trắng lịch sử điểm học viên | `quizzes.service.js:265`, `database_schema.sql:238-277` |
| **F5** | Mở 2 tab cùng lúc kích hoạt reuse-detection → **thu hồi toàn bộ phiên**, cả 2 tab bị đăng xuất | `AuthContext.jsx:44-49` + `session.service.js:131-138` |
| **F6** | Giảng viên tráo nội dung quiz khi admin đang duyệt (TOCTOU) → publish nội dung tùy ý | `community/approval.service.js:11-24` |

### P1 — Tính đúng đắn và công bằng

| # | Phát hiện | Vị trí |
|---|---|---|
| F7 | Không có rate limit ở **bất kỳ** endpoint nào → brute-force, dò mã join, mail bomb | `server/package.json`, `src/app.js` |
| F8 | `reset_token` lưu **plaintext** (trong khi token verify email cùng file lại được hash) | `auth.controller.js:491-531` |
| F9 | `resetPassword` **không validate** độ dài mật khẩu mới → đặt được mật khẩu 1 ký tự | `auth.controller.js:505-522` |
| F10 | `errorHandler` trả stack trace + lỗi MySQL ra client; `NODE_ENV` **chưa từng được set** | `errorHandler.js:9`, `.env.example` |
| F11 | Chống gian lận 100% client-trust; `shouldAutoSubmit` hardcode `false` → ngưỡng là số trang trí | `antiCheatUtils.js:76`, `useQuizSecurity.js` |
| F12 | Câu hỏi "đã xóa" (soft delete) **vẫn tiếp tục được phát** cho học viên trong đề | `attemptSnapshots.repository.js:91-97` |
| F13 | Quota câu hỏi đếm cả câu đã xóa mềm → giảng viên bị khóa hạn mức vĩnh viễn | `subscriptions/policy.js:63-68` |
| F14 | `open_at`/`close_at` **chưa bao giờ được ghi** → lịch mở/đóng đề là code chết | `quizzes.service.js:120-124` |
| F15 | `bonus_credits` được cộng lại vào `remaining` **mỗi lần reset tháng** → thưởng 1 lần thành credits hằng tháng | `subscriptions.service.js:160-172` |
| F16 | Đồng hồ làm bài trôi chậm dần, không đồng bộ lại với server | `QuizPlayPage.jsx:196-209` |
| F17 | Không có interceptor 401 → token hết hạn giữa bài thi = **mất đáp án** | `shared/api/client.js:50-77` |
| F18 | Autosave khuếch đại: đổi 1 đáp án gửi lại **toàn bộ** câu đã làm | `useAutosave.js:78-84` |
| F19 | Không có `ErrorBoundary` nào → lỗi render giữa bài thi = màn hình trắng | toàn bộ `src/` |
| F20 | `UPPER(join_code)` vô hiệu hóa UNIQUE index → full scan ở truy vấn nóng nhất | `joinCode.service.js:101` |
| F21 | Sửa quiz `exam` không tăng version → thống kê trộn nhiều phiên bản đề | `quizzes.service.js:269-289` |
| F22 | Import CSV chạy 100% ở frontend: không giới hạn, không transaction | `features/teacher/question-bank/lib/csvImport.js` |

### P2 — Chất lượng và vận hành

| # | Phát hiện | Vị trí |
|---|---|---|
| F23 | Không có helmet → thiếu toàn bộ security header | `src/app.js:18-23` |
| F24 | Không fail-fast khi thiếu env bắt buộc | `src/config/env.js` |
| F25 | Ghi sự kiện an ninh dùng read-modify-write không transaction → mất mát khi ghi đồng thời | `attempts.controller.js:682-740` |
| F26 | `reports.service.js` không có `LIMIT` ở bất kỳ truy vấn nào | `modules/reports/reports.service.js` |
| F27 | Kiểm loại file avatar chỉ dựa `Content-Type` client khai; parser multipart tự viết, trùng lặp 2 nơi | `users/teacher.controller.js:11-91` |
| F28 | Chính sách mật khẩu chỉ tối thiểu 6 ký tự | `auth.controller.js:254,318` |
| F29 | User enumeration ở `login` và `forgot-password` | `auth.controller.js:131,152,486` |
| F30 | `checkAiCreditAvailability` là check-then-act không khóa → 2 request song song đều tốn tiền Gemini | `subscriptions.service.js:343` |
| F31 | Gemini không có timeout/retry, khởi tạo lại SDK mỗi request | `aiQuestionService.js:116-134` |
| F32 | Không có job nền: attempt bỏ dở kẹt `in_progress` vĩnh viễn; `auth_sessions` phình vô hạn | — |
| F33 | Health endpoint không kiểm tra DB; không có log có cấu trúc | `src/app.js:27-29` |
| F34 | `withTransaction` là **dead code** (0 call site) trong khi 25+ chỗ tự viết transaction | `infrastructure/database/withTransaction.js` |
| F35 | `AI_QUESTION_MAX_COUNT` chỉ **nâng** được trần 50, không hạ được | `aiQuestionService.js:7-9` |
| F36 | Lệch múi giờ Node vs MySQL: pool không set timezone, trộn `NOW()` và `Date.now()` | `infrastructure/database/pool.js` |
| F37 | `/api/contact` công khai, không rate limit, không captcha | `contact.controller.js:26` |
| F38 | Khoảng trống test: join-code, forgot/reset password, Google login, refresh rotation, reports export = 0 test | `server/test/` |
| F39 | Không Docker, không tài liệu deploy, không backup story | — |
| F40 | Chuyển user sang `inactive` không revoke session → session cũ hồi sinh khi mở lại tài khoản | `users/admin.controller.js:77` |

### P3 — Nâng cao

F41 heartbeat/giám sát phòng thi · F42 thông báo realtime (đang polling 60s) ·
F43 dark mode · F44 PWA · F45 loại câu hỏi mới.

---

## 5. Lộ trình triển khai

Sáu đợt, mỗi đợt một nhánh riêng theo `docs/GIT_WORKFLOW.md`, PR vào `develop`.

---

### Đợt SEC — Bịt lỗ hổng nghiêm trọng và dựng phòng thủ chu vi

**Nhánh:** `feature/SEC-001-critical-vulnerabilities`

#### SEC-1 · Sửa lỗ hổng chiếm tài khoản qua Google (F1) — **ưu tiên tuyệt đối**

**Vấn đề.** `getGooglePayload()` (`googleIdentity.js:13-48`) có hai nhánh. Nhánh
ID token (dòng 18-24) kiểm `audience: process.env.GOOGLE_CLIENT_ID` — đúng chuẩn.
Nhưng nhánh còn lại (dòng 26-47) coi credential là OAuth access token, gọi thẳng
`googleapis.com/oauth2/v3/userinfo` với `Authorization: Bearer <credential>` rồi
trả nguyên payload. Endpoint userinfo **không** trả về trường `aud`, và code cũng
không kiểm client_id ở bất kỳ đâu.

Đây **không phải nhánh chết**. Frontend dùng implicit flow:
`LoginPage.jsx:59-63` gọi `useGoogleLogin({ onSuccess: t => loginWithGoogle(t.access_token) })`.
Access token của Google là chuỗi đục (không có 3 dấu chấm), nên
`credential.split('.').length === 3` là `false` → **luồng đăng nhập chính của sản
phẩm đi vào đúng nhánh không kiểm audience**. `RegisterPage.jsx` cũng vậy.

**Kịch bản khai thác.** Kẻ tấn công đăng ký một OAuth app Google bất kỳ với
client_id của riêng hắn, dựng một trang web vô hại có nút "Đăng nhập bằng Google"
xin scope `email profile` (rất phổ biến, ít ai nghi ngờ). Nạn nhân bấm vào →
kẻ tấn công thu được `access_token` của nạn nhân. Sau đó gọi:

```
POST /api/auth/google-login   { "credential": "<access_token của nạn nhân>" }
```

Server gọi userinfo, nhận về email + `email_verified: true` của nạn nhân, rồi
`auth.controller.js:170-236` tìm hoặc **tạo mới** tài khoản theo email đó và cấp
JWT + refresh cookie 30 ngày. Kết quả: đăng nhập đầy đủ với tư cách nạn nhân.
Lỗ hổng khuếch đại bởi cơ chế auto-link ở `auth.controller.js:217-226` — tài khoản
local trùng email bị gắn Google tự động.

**Cách sửa (chọn phương án A).**

- **Phương án A (khuyến nghị)** — bỏ hẳn nhánh access token. Đổi frontend sang
  component `<GoogleLogin>` của `@react-oauth/google` (trả `credential` là ID token
  JWT), backend chỉ giữ nhánh `verifyIdToken` với `audience`. Đây là luồng Google
  khuyến nghị, ít code hơn, đóng lỗ hổng tận gốc.
- **Phương án B** — nếu buộc phải giữ access token: đổi sang gọi
  `https://oauth2.googleapis.com/tokeninfo?access_token=...` (endpoint này **có**
  trả `aud`) và kiểm `aud === process.env.GOOGLE_CLIENT_ID` trước khi tin payload.

Ngoài ra: bỏ auto-link, yêu cầu xác nhận trước khi gắn Google vào tài khoản local
đã có mật khẩu.

**Kiểm chứng.** Test tích hợp mới: gửi access token giả/của client khác → phải nhận
401, không được tạo user mới. Đây là test quan trọng nhất của cả kế hoạch.

#### SEC-2 · Chặn rò rỉ lời giải khi đang làm bài (F2)

**Vấn đề.** `loadSnapshotQuestions()` (`attemptSnapshots.repository.js:16-33`)
select cột `explanation`, và `loadPlayableAttemptPayload()` (dòng 311-343 — dùng
cho `POST /quiz/:id/start`) trả thẳng mảng `questions` đó cho thí sinh. Lời giải
trong ngân hàng câu hỏi thường có dạng "Đáp án đúng là B vì…" — tức **đáp án nằm
sẵn trong payload trang làm bài**, chỉ cần mở DevTools → tab Network là thấy toàn bộ.

Đáng chú ý: `attachPlayableOptions()` (dòng 207-235) đã cẩn thận **không** select
`is_correct` — thiết kế đúng, nhưng bị `explanation` phá vỡ.

**Cách sửa.** Thêm tham số cho
`loadSnapshotQuestions(connection, attemptId, { includeExplanation = false })`.
`loadPlayableAttemptPayload` dùng bản không có `explanation`; `reviewAttempt`
(`attempts.controller.js:831`) giữ bản đầy đủ nhưng bổ sung tôn trọng
`show_explanation` của snapshot.

**Kiểm chứng.** Test khẳng định response của `/quiz/:id/start` không chứa khóa
`explanation` **và** không chứa `is_correct` (giữ luôn làm regression test).

#### SEC-3 · Rate limiting (F7, F37)

Grep `rateLimit|helmet|throttle` trên `server/src` trả về **0 kết quả**. Hệ quả cụ thể:
dò mật khẩu không giới hạn; `/auth/forgot-password` và `/resend-verification` biến
hệ thống thành công cụ gửi thư rác qua chính SMTP Gmail của dự án; `/api/join/:code`
cho quét mã tham gia; `/teacher/ai/generate-questions` đốt quota Gemini tính tiền.

Thêm `express-rate-limit` và module `server/src/http/middleware/rateLimiters.js`:

| Limiter | Áp dụng | Ngưỡng đề xuất |
|---|---|---|
| `authLimiter` | `/auth/login`, `/auth/google-login` | 10 / 15 phút / IP |
| `accountRecoveryLimiter` | `/auth/forgot-password`, `/auth/resend-verification` | 5 / giờ / IP **và** / email |
| `registerLimiter` | `/auth/register`, `/auth/register/teacher` | 5 / giờ / IP |
| `joinLookupLimiter` | `GET /api/join/:code`, `/join/lookup` | 30 / phút / IP |
| `contactLimiter` | `POST /api/contact` | 3 / giờ / IP |
| `aiLimiter` | `/teacher/ai/generate-questions` | 10 / giờ / **user** |
| `paymentPollLimiter` | `GET /teacher/subscription/payments/:orderId` | 30 / giờ / user |
| `globalLimiter` | toàn bộ `/api` | 300 / phút / IP |

Lưu ý: đặt `app.set('trust proxy', 1)` khi deploy sau reverse proxy, nếu không
`req.ip` là IP proxy và limiter khóa nhầm **toàn bộ** người dùng. Ngưỡng
`joinLookupLimiter`/`globalLimiter` phải đủ rộng cho tình huống cả phòng máy thi
chung một IP NAT — cân nhắc khóa theo user thay vì IP cho endpoint đã xác thực.

#### SEC-4 · Security headers + NODE_ENV (F23, F10)

**Vấn đề kép.** Không có helmet. Nghiêm trọng hơn: `NODE_ENV` **không hề xuất
hiện** trong `.env` lẫn `.env.example`. Hai hệ quả trực tiếp:

- `errorHandler.js:9` trả `stack: err.stack` ra client vì nhánh `'production'`
  không bao giờ kích hoạt → lộ đường dẫn file, cấu trúc thư mục, message lỗi MySQL.
- `getRefreshCookieOptions()` (`auth.controller.js:57`) đặt
  `secure: process.env.NODE_ENV === 'production'` → cookie refresh 30 ngày **không
  có cờ Secure** kể cả khi deploy HTTPS.

**Cách sửa.** Thêm `NODE_ENV` vào `.env.example` và tài liệu deploy. Thêm helmet
vào `createApp()`:

- `crossOriginResourcePolicy: { policy: 'cross-origin' }` — nếu không, avatar phục
  vụ từ `/uploads` bị chặn khi frontend khác origin.
- `contentSecurityPolicy` bật ở chế độ report-only trước (frontend dùng Google
  OAuth + inline style của Tailwind), siết dần sau khi kiểm tra thực tế.
- `X-Content-Type-Options: nosniff` — quan trọng cho `/uploads`.

Viết lại `errorHandler` theo hướng an toàn mặc định: **không bao giờ** trả stack;
sinh `requestId` (UUID) để đối chiếu log; ánh xạ lỗi MySQL sang thông báo tiếng
Việt an toàn thay vì để `err.message` lọt ra.

#### SEC-5 · Vòng đời token dùng một lần (F8, F9)

**Vấn đề.** `forgotPassword` lưu `reset_token` **nguyên văn** vào `users`, và
`resetPassword` so sánh trực tiếp `WHERE reset_token = ?`. Ai đọc được DB (backup
rò rỉ, DBA nội bộ) đều chiếm được mọi tài khoản đang có yêu cầu đặt lại. Nghịch lý
là token xác minh email **trong cùng file** đã được hash đúng bằng
`hashOneTimeToken()` (dòng 36) — chỉ luồng reset password bị bỏ sót.

Thêm nữa, `resetPassword` (dòng 505-522) destructure `newPassword` rồi
`bcrypt.hash` thẳng — **không kiểm độ dài**. Đặt được mật khẩu 1 ký tự, phá vỡ
policy tối thiểu 6 ký tự của các luồng khác.

**Cách sửa.** Dùng lại chính `hashOneTimeToken()` đã có.

- Migration mới: thêm `reset_token_hash VARCHAR(64)` + `UNIQUE KEY`, giữ cột
  `reset_token` cũ một nhịp rồi xóa ở migration sau (không phá dữ liệu đang có).
- `forgotPassword` lưu hash, gửi token thô qua email. `resetPassword` tra cứu bằng hash.
- Rút TTL từ 30 phút xuống 15 phút. `revokeUserSessions` đã được gọi sẵn — giữ nguyên.
- Áp policy mật khẩu (SEC-6) cho `resetPassword`.

#### SEC-6 · Chính sách mật khẩu dùng chung (F28)

Nâng tối thiểu lên 8 ký tự, yêu cầu có chữ và số, chặn ~100 mật khẩu phổ biến.
Đặt schema Joi ở `server/src/shared/validation/passwordPolicy.js` và tái sử dụng ở
**cả 4 điểm**: `register`, `registerTeacher`, `resetPassword`, và đổi mật khẩu
(`profile.service.js:192`, `users/teacher.controller.js:168`). Frontend hiển thị
thanh đo độ mạnh — nhưng backend mới là nơi enforce.

#### SEC-7 · Chống dò tài khoản (F29)

`login` trả "Email khong ton tai." khi email sai nhưng "Mat khau khong chinh xac."
khi mật khẩu sai → dò được danh sách email đã đăng ký. `forgotPassword` trả 404
tương tự. Gộp về một thông báo chung; `forgotPassword` luôn trả 200 với thông điệp
chung — **mẫu đúng đã có sẵn** ở `resendEmailVerification` (`auth.controller.js:442-461`),
dùng lại đúng cách viết đó. Bổ sung so sánh bcrypt giả khi không tìm thấy user để
thời gian phản hồi không tiết lộ thông tin.

Đây là thay đổi hành vi API → phải cập nhật `authorizationMatrix.test.js` và
`docs/authorization-matrix.md` cùng PR.

#### SEC-8 · Fail-fast biến môi trường (F24)

Thiếu `JWT_SECRET` thì server vẫn khởi động và mọi lần đăng nhập ném 500 khó truy
vết. Thêm `server/src/config/validateEnv.js` dùng Joi (đã là dependency), gọi ở đầu
`server.js` — **không** gọi trong `app.js` để test tích hợp không bị ảnh hưởng.
Bắt buộc: `JWT_SECRET` (≥32 ký tự, khác giá trị mẫu), `DB_*`, `FRONTEND_URL`,
`NODE_ENV`. Cảnh báo (không chặn): `GEMINI_API_KEY`, `ZALOPAY_KEY1/2`, `EMAIL_*`.

#### SEC-9 · Siết upload avatar (F27)

Kiểm **magic bytes** thật (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WEBP `RIFF….WEBP`)
thay vì tin `Content-Type` client khai. Gộp hai parser multipart trùng lặp
(teacher/student — hiện là hai bản copy khác nhau ở chi tiết decode, rất dễ lệch
khi sửa) về `server/src/http/middleware/multipart.js`. Đặt `Cache-Control` và
`nosniff` cho mount `/uploads`.

---

### Đợt EXAM — Chống gian lận thực chất

**Nhánh:** `feature/EXAM-001-anticheat-enforcement`

Phần có giá trị học thuật cao nhất — nên trình bày kỹ trong báo cáo.

#### EXAM-1 · Nhận diện đúng giới hạn hiện tại (F11)

Cần nêu thẳng trong báo cáo: toàn bộ chống gian lận nằm ở `useQuizSecurity.js`.
Client bắt sự kiện rồi **tự gọi** `POST /student-dashboard/quiz/security-event` để
khai báo. Một thí sinh mở DevTools chặn request đó (hoặc chỉ cần
`document.removeEventListener`) sẽ có nhật ký hoàn toàn sạch. Server không có bất
kỳ đối chứng nào.

Tệ hơn, `buildSecuritySummary()` luôn trả `shouldAutoSubmit: false`
(`antiCheatUtils.js:76`), nên `max_tab_switches` trong `quiz_settings` chỉ là con số
trang trí — vượt ngưỡng cũng không có gì xảy ra.

Còn một lỗ hổng tinh vi: `logQuizSecurityEvent` cắt `logData.slice(-80)` trước khi
lưu. Thí sinh có thể **xóa sạch bằng chứng** bằng cách phát 80 sự kiện loại không
tính điểm (`window_focus` không có trong `EVENT_COUNT_FIELD`) để đẩy các vi phạm
thật ra khỏi nhật ký — bộ đếm còn nhưng chi tiết thời điểm thì mất.

**Kết luận thiết kế:** không thể chống gian lận tuyệt đối trên trình duyệt thường.
Mục tiêu thực tế là **tăng chi phí gian lận và tạo bằng chứng khả tín** — điều đó
đòi hỏi tín hiệu mà client không thể im lặng bỏ qua.

#### EXAM-2 · Heartbeat — tín hiệu server tự kiểm chứng (F41)

Thay đổi then chốt: chuyển từ "client báo cáo vi phạm" sang "client phải chứng minh
mình đang hiện diện".

- Client gửi heartbeat mỗi 15 giây kèm `attemptId` và trạng thái
  (`visible`/`hidden`/`fullscreen`).
- Server lưu `last_heartbeat_at` và **tự tính khoảng trống**: quá 60 giây không
  heartbeat → ghi sự kiện `presence_gap` kèm độ dài.
- Điểm mạnh: thí sinh chặn heartbeat để giấu việc rời tab sẽ tạo khoảng trống *lớn
  hơn* — **im lặng chính là bằng chứng**. Không thể vừa im lặng vừa sạch.

Migration: thêm `last_heartbeat_at`, `presence_gap_seconds` vào `exam_sessions`.

#### EXAM-3 · Chế tài theo cấu hình thay vì hardcode (F11)

Thêm cột `violation_action ENUM('log','warn','auto_submit','lock')` vào
`quiz_settings` (mặc định `'warn'` để **không đổi hành vi hiện tại**), snapshot vào
`attempt_config_snapshots`, và cho `logQuizSecurityEvent` thực thi:

- `log` — như hiện nay · `warn` — cảnh báo và đếm
- `auto_submit` — vượt `max_tab_switches` → gọi `finalizeLockedAttempt` với
  `submissionReason: 'anticheat_auto_submit'`
- `lock` — chuyển attempt sang `invalidated`, giảng viên xem xét thủ công
  (endpoint `invalidate` đã tồn tại — tái sử dụng)

Mọi chế tài chạy **trong transaction** cùng với việc ghi sự kiện. Bắt buộc có test
bao phủ ranh giới ngưỡng để không nộp bài nhầm.

**Sửa kèm:** hiện vô hiệu hóa một lượt thi gian lận lại **tặng học viên thêm một
lượt** — vì `startQuiz` (`attempts.controller.js:334-336`) chỉ đếm
`submitted`/`expired`, không đếm `invalidated`. Phải đưa `invalidated` vào công thức
đếm lượt.

#### EXAM-4 · Nhật ký an ninh append-only (F25)

`logQuizSecurityEvent` (`attempts.controller.js:682-740`) đọc `exam_sessions` rồi
ghi đè bằng `db.query` rời rạc, không transaction. Hai sự kiện gần nhau (code hiện
tại phát cả `tab_switch` lẫn `window_blur`) đọc cùng một giá trị và một trong hai bị
ghi đè mất.

Chuyển `log_data` sang bảng phụ `exam_session_events` chỉ INSERT (append-only), bộ
đếm cập nhật bằng câu UPDATE nguyên tử (`SET tab_switch_count = tab_switch_count + ?`).
Cách này giải quyết đồng thời cả tranh chấp lẫn lỗ hổng "flood để xóa bằng chứng" ở
EXAM-1, và tốt hơn cho kiểm toán.

#### EXAM-5 · Đồng hồ đúng và đồng bộ (F16)

`QuizPlayPage.jsx:196-209` tạo `setInterval` mới sau **mỗi tick** (vì `timeLeft`
nằm trong dependency array). Mỗi vòng cộng thêm chi phí re-render, nên đồng hồ hiển
thị chạy chậm hơn thời gian thật và sai số tích lũy dần. Server tính deadline chính
xác từ `started_at` — kết quả là thí sinh bị cắt bài trong khi màn hình vẫn báo còn
vài phút.

- Server trả thêm `serverNow` và `deadlineAt` (mốc tuyệt đối) trong
  `loadPlayableAttemptPayload`.
- Client tính `timeLeft = deadlineAt - (Date.now() + clockOffset)` với
  `clockOffset = serverNow - Date.now()` đo lúc nhận payload. `setInterval` chỉ kích
  hoạt tính lại, không dùng để trừ dần.
- Đồng bộ lại `clockOffset` mỗi lần autosave/heartbeat thành công.
- Tách đồng hồ thành component riêng — hiện `timeLeft` là state của page nên **mỗi
  giây re-render toàn bộ danh sách câu hỏi**.

#### EXAM-6 · Một lượt thi, một thiết bị

Hiện hai tab đều nhận cùng `attemptId` và cùng autosave, ghi đè lẫn nhau — đây cũng
là kênh làm hộ dễ nhất (chia sẻ tài khoản: một người mở đề, một người tra cứu).

Cấp `deviceToken` (UUID) khi bắt đầu, lưu vào `exam_sessions`. Heartbeat và
`save-answer` gửi kèm; token khác token đang hoạt động thì ghi sự kiện
`concurrent_session` (chế độ `warn`) hoặc từ chối 409 `ATTEMPT_ACTIVE_ELSEWHERE`
(chế độ nghiêm ngặt). Mặc định đề xuất là **ghi sự kiện + cảnh báo**, để không khóa
nhầm thí sinh chỉ vừa refresh trang.

#### EXAM-7 · Vòng đời join code và lịch mở/đóng đề (F14)

**Phát hiện quan trọng:** `open_at` và `close_at` chỉ được **đọc** ở 8 nơi nhưng
**chưa bao giờ được ghi** — `createQuiz` (`quizzes.service.js:120-124`) và
`updateQuiz` đều không đụng tới hai cột này. Hệ quả:

- Giảng viên **không có cách nào** đặt lịch mở/đóng bài thi.
- Kiểm tra `before_open`/`after_close` trong `startQuiz` là code chết.
- `show_result_after = 'after_close'` **không bao giờ kích hoạt** (vì `close_at`
  luôn NULL) → chọn tùy chọn này là giữ kết quả vĩnh viễn, trừ khi bấm "trả điểm"
  thủ công.

Bổ sung `open_at`/`close_at` vào payload tạo/sửa quiz và vào wizard frontend.
Đồng thời hoàn thiện join code: `join_expires_at` cũng không có đường ghi, mã tham
gia sống vĩnh viễn, không giới hạn lượt dùng, không xoay được.

#### EXAM-8 · Grace period khi nộp bài

Hiện trễ 1 mili-giây là mất đáp án cuối chưa kịp autosave (debounce 450ms). Thêm
grace period 10 giây ở server: submit trong khoảng này vẫn được chấp nhận nhưng ghi
`submission_reason: 'grace_period'`.

#### EXAM-9 · Phục hồi khi mất mạng và mất phiên (F5, F17, F18)

Bốn lỗ hổng trải nghiệm nghiêm trọng trong lúc thi:

1. **Mở 2 tab = đăng xuất cả hai (F5).** `AuthContext.jsx:44-49` gọi
   `refreshSession()` khi mount và mỗi 12 phút. Hai tab cùng mở → cả hai POST
   `/auth/refresh` với **cùng một cookie**. Tab A xoay hash thành H2; tab B gửi
   token cũ H1 → `session.service.js:131` phát hiện "tái sử dụng" → **thu hồi cả
   phiên**. Cả hai tab bị đá ra. Cơ chế bảo mật tốt đang phản tác dụng vì client
   không điều phối.
   *Cách sửa:* điều phối refresh giữa các tab qua `BroadcastChannel` hoặc khóa trong
   `localStorage` — chỉ một tab được refresh, các tab khác chờ kết quả. Kết hợp cho
   phép một khoảng ân hạn ngắn ở server: chấp nhận hash trước đó trong 10 giây (lưu
   `previous_token_hash`) để tránh false positive.

2. **Không có interceptor 401 (F17).** `shared/api/client.js` ném lỗi khi gặp 401
   rồi dừng. Access token sống 15 phút, refresh theo lịch 12 phút — khi máy ngủ hoặc
   tab bị trình duyệt tiết chế timer, request tiếp theo mang token hết hạn →
   autosave thất bại → **mất đáp án**.
   *Cách sửa:* gặp 401 thì gọi `/api/auth/refresh` đúng một lần (dùng promise chung
   để nhiều request song song không tạo nhiều refresh), rồi thử lại request gốc.
   Thất bại mới đăng xuất.

3. **Autosave khuếch đại (F18).** `useAutosave.js:78-84` chạy
   `Object.entries({...answers, ...flagged}).forEach(...)` mỗi khi `answers` đổi →
   đổi **một** đáp án sẽ lên lịch lưu lại **toàn bộ** câu đã làm. Thí sinh làm câu
   thứ 40 tạo ra 40 request. Với một lớp 50 người, đây là nguồn tải vô ích lớn nhất
   hệ thống.
   *Cách sửa:* chỉ gửi câu vừa đổi; tách riêng hàng đợi flush khi online lại.

4. **Không có hàng đợi offline bền.** `useAutosave.js:36-40` bỏ qua khi offline;
   đóng tab lúc đó là mất đáp án. Ghi đáp án chờ vào `localStorage` (khóa theo
   `attemptId`), phát lại khi online hoặc khi mở lại trang, xóa sau khi server xác nhận.

---

### Đợt DATA — Toàn vẹn dữ liệu và vòng đời nội dung

**Nhánh:** `feature/DATA-001-lifecycle-integrity`

#### DATA-1 · Không xóa cứng bài thi đã có bài làm (F4)

**Vấn đề nghiêm trọng.** `quizzes.service.js:265` chạy
`DELETE FROM quizzes WHERE id = ?` không kiểm tra gì, và `quiz_attempts`
**không có khóa ngoại tới `quizzes`** (`database_schema.sql:238-277` chỉ có FK tới
`users`). Giảng viên xóa một bài thi đã có 200 lượt làm → 200 dòng `quiz_attempts`
trở thành mồ côi, trỏ tới `quiz_id` không còn tồn tại. Lịch sử điểm của học viên
biến mất khỏi mọi truy vấn có `JOIN quizzes`, còn dữ liệu rác thì ở lại DB và làm
sai vĩnh viễn thống kê admin.

Sự bất đối xứng chính là gốc rễ: `quiz_questions`, `quiz_settings`,
`quiz_participants` đều CASCADE, riêng `quiz_attempts` không có FK nào.

**Cách sửa.**

- Kiểm tra trước khi xóa: tồn tại attempt bất kỳ → **từ chối**, trả 409 và hướng
  dẫn dùng "lưu trữ" (`status = 'archived'`).
- Chỉ cho xóa cứng khi quiz chưa từng có lượt làm.
- Migration bổ sung `FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE RESTRICT`.
  **Bắt buộc dọn dữ liệu mồ côi hiện có trong chính migration đó**, nếu không
  migration sẽ thất bại — ghi rõ bước này trong mô tả PR.
- UI: nút "Xóa" đổi thành "Lưu trữ" khi quiz đã có người làm.

#### DATA-2 · Chốt phiên bản khi gửi duyệt cộng đồng (F6)

**Vấn đề (TOCTOU).** `invalidateQuizApproval` (`approval.service.js:11-24`) chỉ
kích hoạt khi `community_status = 'approved'`. Khi quiz đang ở trạng thái
`'pending'` (chờ admin duyệt) mà giảng viên sửa nội dung thì **không có gì xảy ra** —
admin xem nội dung ở thời điểm T1, giảng viên tráo nội dung ở T2, admin bấm duyệt ở
T3 → nội dung được publish **khác** nội dung đã xem, và giảng viên vẫn nhận
`COMMUNITY_APPROVAL_REWARD_CREDITS`.

**Cách sửa.** Chốt snapshot nội dung tại thời điểm gửi duyệt (tái sử dụng
`captureVersionSnapshot` đã có ở `community/reviews.service.js:33`). Admin duyệt
**chính snapshot đó**, không phải trạng thái sống. Mở rộng điều kiện của
`invalidateQuizApproval` để bao gồm cả `'pending'`.

#### DATA-3 · Câu hỏi đã xóa không được phát nữa (F12, F13)

Hai lỗi liên quan tới soft delete:

1. `deleteQuestion` đặt `status = 'inactive'` (`questions.service.js:182`), nhưng
   `createAttemptQuestionSnapshot` (`attemptSnapshots.repository.js:91-97`) select
   `FROM quiz_questions qq JOIN questions q ...` **không lọc `q.status`** → câu hỏi
   "đã xóa" vẫn tiếp tục xuất hiện trong đề thi của học viên.
2. `assertCanCreateQuestion` (`policy.js:63-68`) đếm
   `SELECT COUNT(*) FROM questions WHERE created_by = ?` **không lọc status** → câu
   đã xóa vẫn chiếm hạn mức. Giảng viên đạt trần rồi thì không có cách nào gỡ, kể cả
   xóa hết câu hỏi.

Sửa cả hai bằng cách thêm `AND q.status = 'active'`. Đồng thời cảnh báo giảng viên
khi xóa câu hỏi đang nằm trong quiz đã xuất bản.

#### DATA-4 · Đánh version cho đề thi (F21)

`setQuizQuestions` xóa sạch rồi ghi lại `quiz_questions`; `updateQuestion` xóa sạch
rồi ghi lại `question_options` — cả hai không tăng version cho quiz loại `exam`
(`community_version` chỉ dùng cho quiz cộng đồng). Các attempt trước và sau khi sửa
đều mang `quiz_version = 1`, nên `/reports/:id/question-stats` gộp chung lượt làm
**hai đề khác nhau** — số liệu sai mà không có dấu hiệu cảnh báo.

Đổi thành `content_version` áp dụng cho **mọi** loại quiz, tăng mỗi khi tập câu hỏi
hoặc nội dung câu hỏi thay đổi. Báo cáo nhóm theo version: "Đề phiên bản 2 — 45 lượt
· Đề phiên bản 1 — 120 lượt". Cảnh báo trong UI khi sửa quiz đang có attempt
`in_progress`.

#### DATA-5 · Sửa hạch toán AI Credits (F3, F15, F30)

Ba lỗi tiền bạc, xếp theo mức nghiêm trọng:

1. **Trừ credits cho câu hỏi không do AI sinh (F3 — P0).** Khi Gemini lỗi (hết
   quota, sai key, trả sai định dạng), `generateQuestionsWithAI`
   (`aiQuestionService.js:247-257`) **âm thầm** rơi vào `generateLocalDraftQuestions()` —
   bộ sinh này chỉ cắt câu từ chính văn bản đầu vào và ghép mấy phương án nhiễu cố
   định như *"Nhận định này chưa phản ánh đúng trọng tâm của tài liệu."*. Controller
   (`aiGeneration.controller.js:87`) chỉ kiểm `if (drafts.length > 0)` rồi
   `consumeAiCredits(teacherId, drafts.length)` → **giảng viên trả tiền thật (mua
   credits qua ZaloPay) cho kết quả xử lý chuỗi**.
   *Sửa:* chỉ trừ credits khi `result.status === 'success' && result.provider === 'gemini'`.
   Bản nháp cục bộ phải được đánh dấu rõ trên UI là "không dùng AI" và miễn phí.

2. **Bonus credits thành trợ cấp vĩnh viễn (F15).** `grantMonthlyCredits`
   (`subscriptions.service.js:160-172`) dùng
   `remaining_credits = VALUES(remaining_credits) + bonus_credits` trong
   `ON DUPLICATE KEY UPDATE`. Vì `bonus_credits` không bị xóa khi sang kỳ mới, phần
   thưởng đóng góp cộng đồng **một lần** được cộng lại **mỗi tháng**, vĩnh viễn.
   *Sửa:* tách rõ hai sổ — quota tháng thì reset, bonus thì cộng dồn nhưng chỉ trừ
   đi khi dùng, không được tái cấp.

3. **Check-then-act không khóa (F30).** `checkAiCreditAvailability` chỉ đọc
   (`subscriptions.service.js:343`). Hai request song song đều qua cửa, **đều gọi
   Gemini tốn tiền**, rồi request thứ hai bị 403 ở bước consume.
   *Sửa:* đặt chỗ (reserve) credits trong transaction **trước** khi gọi Gemini, rồi
   quyết toán hoặc hoàn lại sau.

#### DATA-6 · Ràng buộc, chỉ mục và hiệu năng truy vấn (F20, F26)

**Đã kiểm tra và không cần sửa:** `payment_transactions.order_id` đã `UNIQUE`
(`migrate_zalopay_subscription_payment.sql:14`); `exam_sessions.attempt_id` đã
`NOT NULL UNIQUE` nên có sẵn chỉ mục.

Cần sửa:

- **`UPPER(join_code)` vô hiệu hóa index (F20).** `joinCode.service.js:101` viết
  `WHERE UPPER(q.join_code) = ?`. Đặt hàm lên cột đã đánh index khiến MySQL **không
  dùng được index** → full scan bảng `quizzes` ở đúng truy vấn nóng nhất phía học
  viên (mỗi lần nhập mã tham gia). Vì `normalizeJoinCode()` (dòng 28-34) đã
  `toUpperCase()` đầu vào rồi, chỉ cần bỏ `UPPER()` — sửa 1 dòng, đổi ngay độ phức
  tạp từ O(n) về O(log n).
- `CHECK (remaining_credits >= 0 AND bonus_credits >= 0)` cho `ai_credit_balances`.
- FK `quiz_attempts.quiz_id` (DATA-1).
- **Phân trang cho báo cáo (F26):** `reports.service.js` không có `LIMIT` ở bất kỳ
  truy vấn nào. Với bài thi 500 thí sinh, `/reports/:id/attempts` trả toàn bộ trong
  một response. Mẫu clamp `limit` tối đa 100 đã có ở `users/admin.controller.js:20-22`
  — dùng lại.
- Rà toàn bộ hành vi `ON DELETE`, ghi thành bảng đối chiếu trong `docs/`.

---

### Đợt UX — Trải nghiệm người dùng

**Nhánh:** `feature/UX-001-resilience`

- **ErrorBoundary (F19)** — hiện **không có** `ErrorBoundary` nào trong toàn bộ
  frontend. Một lỗi render bất kỳ giữa bài thi cho màn hình trắng và mất bài. Thêm
  hai cấp: một ở app, một ở mỗi portal.
- **Wizard tạo đề mất trắng công soạn** — click ra nền là đóng modal không hỏi lại.
  Thêm dirty-guard.
- **Lưu đề không nguyên tử** — tạo quiz và gán câu hỏi là 2 request rời; lỗi giữa
  chừng tạo ra quiz đã xuất bản với 0 câu hỏi. Lưu draft trước, publish sau.
- **Trang kết quả phụ thuộc `location.state`** — F5 hoặc chia sẻ link là mất dữ
  liệu. Đưa `attemptId` lên URL.
- **Mobile** — mất hoàn toàn lưới nhảy câu, cắm cờ, bảng giám sát. Thêm bottom sheet.
  Lưu ý iOS Safari không hỗ trợ Fullscreen API cho phần tử tùy ý → cần chính sách
  riêng cho chế độ fullscreen bắt buộc.
- **Chặn rời trang bị thủng** ở `navigate()` lập trình — chỉ chặn được click thẻ `<a>`.
- **Cảnh báo mốc thời gian** 5 phút và 1 phút trước khi hết giờ.
- **Guard role chưa phủ khu học viên** — teacher/admin deep-link vào trang thi được
  rồi mới thấy lỗi.
- **Tối ưu tải:** logo 1MB tải trên mọi trang nhưng hiển thị ở 70px; code-splitting
  mới nửa vời (trang thi và toàn bộ public/auth nằm trong initial bundle).
- **A11y:** điều hướng câu hỏi bằng bàn phím, focus management khi chuyển câu,
  `aria-live` cho thông báo lưu.

---

### Đợt OPS — Vận hành và chất lượng

**Nhánh:** `feature/OPS-001-observability`

- **Múi giờ (F36)** — pool không set `timezone`, code trộn `NOW()` của MySQL (tính
  deadline) với `Date.now()` của Node (feedback gate, TTL token). Khi deploy lên
  server khác múi giờ với MySQL, token quên mật khẩu có thể hết hạn tức thì hoặc
  không bao giờ hết hạn. Pin `timezone: 'Z'` cho pool và thống nhất **một** nguồn
  thời gian.
- **Job nền (F32)** — hiện không có job nào: attempt bỏ dở kẹt `in_progress` vĩnh
  viễn (chỉ được đóng khi học viên quay lại), `auth_sessions`/`activity_logs`/
  `notifications` phình vô hạn, đơn thanh toán pending không bao giờ hết hạn. Thêm
  scheduler nhẹ (`node-cron`) đóng sổ attempt quá hạn và dọn dữ liệu cũ.
- **Health + logging (F33)** — `/api/health` hiện chỉ trả chuỗi tĩnh, probe vẫn xanh
  khi MySQL chết. Thêm kiểm tra DB. Thêm `shared/logger.js` in JSON một dòng
  (`level`, `requestId`, `userId`, `route`, `durationMs`), không log body chứa
  mật khẩu/token.
- **Dùng thật `withTransaction` (F34)** — helper đã tồn tại nhưng **0 call site**,
  trong khi 25+ chỗ tự viết transaction và một số nhánh trả `res.status()` giữa
  transaction. Chuyển dần các site mới sang helper.
- **Mở rộng test (F38)** — hiện 70 test backend nhưng các mảng sau **0 test HTTP**:
  join-code, questions CRUD, reports export, community reviews, forgot/reset
  password, Google login, refresh rotation, và nhánh thanh toán thứ hai
  (`refreshPendingPayment` — nhánh này kích hoạt gói trả phí mà không có test nào).
- **Kiểm thử tải nhẹ** — kịch bản 50 thí sinh nộp bài đồng thời (k6 hoặc
  autocannon). Số liệu này rất đáng đưa vào báo cáo đồ án.
- **CI bổ sung** — `npm audit --audit-level=high`, job kiểm tra migration chạy sạch
  từ schema trắng, chặn merge khi test đỏ.
- **Đóng gói để demo (F39)** — `docker-compose.yml` + `docs/DEPLOYMENT.md` + script
  backup `mysqldump`. Hội đồng thường hỏi "chạy thật thì thế nào".
- **Sửa nhanh (F35)** — `getMaxQuestionCount()` dùng
  `Math.max(DEFAULT_MAX_COUNT, env)` nên `AI_QUESTION_MAX_COUNT=10` trong
  `.env.example` **không có tác dụng gì** (luôn ≥50). Đổi thành
  `Math.max(1, Math.min(env || DEFAULT, HARD_CAP))`.
- **Sửa nhanh (F40)** — chuyển user sang `inactive` không revoke session; session cũ
  hồi sinh khi admin mở lại tài khoản. Gọi `revokeUserSessions` trong `setUserStatus`.
- **Validation tập trung** — Joi hiện chỉ dùng ở đúng 2 file. Thêm middleware
  `validate(schema)` và áp cho toàn bộ route ghi.

---

### Đợt FEAT — Tính năng đề xuất bổ sung

Xếp theo tỷ lệ giá trị/công sức cho phạm vi đồ án:

| Tính năng | Vì sao nên có | Công sức |
|---|---|---|
| **Bảng giám sát phòng thi realtime** | Giảng viên thấy danh sách thí sinh đang làm, tiến độ, mức cảnh báo, khoảng trống heartbeat — dùng SSE, tái sử dụng dữ liệu đợt EXAM. Điểm nhấn demo mạnh nhất | M |
| **Sinh đề theo ma trận** | Rút ngẫu nhiên từ ngân hàng theo tỷ lệ độ khó/chủ đề (3 dễ + 5 TB + 2 khó) thay vì chọn tay → mỗi thí sinh một đề khác nhau thực sự | M |
| **Chấm điểm có trọng số** | `quiz_questions.score` đã có trong schema nhưng `scoring_policy` cố định `'equal_weight_percent'`. Kích hoạt trọng số thật + điểm âm tùy chọn | S |
| **Import CSV về backend (F22)** | Hiện chạy 100% ở frontend: không giới hạn kích thước/số dòng, không transaction, gán bừa danh mục và đáp án đúng | M |
| **Báo cáo item analysis** | Biểu đồ phân bố điểm, độ khó và **độ phân biệt** từng câu — rất hợp đồ án ngành phần mềm | M |
| **Loại câu hỏi mới** | Hiện chỉ `single_choice`. Thêm nhiều đáp án đúng, đúng/sai, điền khuyết | L |
| **Màn hình nhật ký kiểm toán** | `activity_logs` đã có sẵn nhưng chưa có UI xem | S |
| **2FA cho Admin** | TOTP cho tài khoản duy nhất có phạm vi toàn cục | M |
| **Thông báo realtime (F42)** | Thay polling 60 giây bằng SSE, dùng chung hạ tầng với giám sát phòng thi | S nếu làm cùng SSE |
| **Quản lý phiên đăng nhập** | `auth_sessions` đã lưu `user_agent`/`ip_address`/`last_used_at` — chỉ cần UI "các thiết bị đang đăng nhập" + nút thu hồi | S |
| **Ôn tập thông minh** | Lặp lại ngắt quãng cho câu trả lời sai — tận dụng `attempt_answers` đã có | M |

---

## 6. Thứ tự thực thi đề xuất

```
Tuần 1   SEC-1 (Google OAuth)  ·  SEC-2 (rò rỉ lời giải)  ·  DATA-5.1 (credits cho câu hỏi rác)
         → ba lỗ hổng P0 độc lập nhau, sửa được song song
Tuần 2   SEC-3, SEC-4 (rate limit + helmet + NODE_ENV)  ·  SEC-5…SEC-9
Tuần 3   DATA-1 (FK + soft delete)  ·  DATA-2 (TOCTOU)  ·  DATA-3 (soft delete câu hỏi)
Tuần 4   EXAM-2, EXAM-3, EXAM-4 (heartbeat + chế tài + nhật ký append-only)
Tuần 5   EXAM-5…EXAM-9 (đồng hồ, thiết bị, lịch đề, phục hồi phiên)
Tuần 6   DATA-4, DATA-6  ·  UX
Tuần 7   OPS
Tuần 8+  FEAT — ưu tiên bảng giám sát phòng thi
```

**Nguyên tắc.** SEC-1 và SEC-2 làm trước tất cả: một cái cho phép chiếm tài khoản,
cái kia khiến toàn bộ cơ chế thi mất ý nghĩa. DATA-5.1 đi kèm vì đây là lỗi tiền
bạc trực tiếp với người dùng trả phí. Đợt EXAM nên xong trước FEAT vì bảng giám sát
phòng thi tiêu thụ chính dữ liệu do EXAM tạo ra.

**Nếu thời gian eo hẹp:** SEC + DATA-1/2/3/5 là phần bắt buộc; EXAM-2/3/5 là phần
tạo điểm nhấn học thuật; UX/OPS/FEAT cắt giảm theo thực tế.

---

## 7. Cách kiểm chứng

Mỗi PR đi qua cổng sau (mở rộng từ ADR-0001 mục 5):

```bash
npm run verify                                      # lint + test FE + build + test BE
cd server && npm run test:integration                # chạy 2 lần để bắt flake
git grep -cP "[\x{00C0}-\x{1EF9}]" -- server src     # census dấu tiếng Việt không đổi
git grep -nP "Ã.|Â[^ ]|\x{FFFD}" -- src server       # quét mojibake (trừ csvImport.js)
```

Kiểm chứng thủ công theo đợt:

- **SEC-1** — lấy một access token Google từ ứng dụng khác (hoặc chuỗi giả), gọi
  `POST /api/auth/google-login` → phải nhận 401 và **không** tạo user mới.
- **SEC-2** — DevTools → Network → bắt đầu bài thi → response `/quiz/:id/start`
  không chứa `explanation` và `is_correct`.
- **SEC-3** — `for i in $(seq 1 12); do curl -X POST .../auth/login -d '...'; done`
  → lần thứ 11 trả 429.
- **DATA-5.1** — tạm bỏ `GEMINI_API_KEY`, gọi sinh câu hỏi AI → nhận bản nháp cục
  bộ nhưng số dư credits **không đổi**.
- **DATA-1** — tạo quiz, cho một học viên làm, thử xóa → 409 kèm gợi ý lưu trữ.
- **EXAM-2** — bắt đầu bài thi, chặn heartbeat bằng DevTools 2 phút → giảng viên
  thấy `presence_gap` trong màn hình an ninh.
- **EXAM-5** — bài thi 60 phút, để tab chạy nền 10 phút → sai lệch đồng hồ dưới 2 giây.
- **EXAM-9.1** — mở 2 tab cùng lúc → **không** bị đăng xuất.

---

## 8. Rủi ro khi triển khai

| Rủi ro | Giảm thiểu |
|---|---|
| Thêm middleware làm đỏ `serverBootstrap.test.js` | Cập nhật snapshot trong cùng PR, ghi rõ lý do — đây là điểm review bắt buộc |
| Đổi luồng Google sang ID token làm hỏng đăng nhập hiện có | Triển khai cùng lúc FE + BE trong một PR; test thủ công cả đăng nhập mới lẫn tài khoản Google cũ trước khi merge |
| Thêm FK `quiz_attempts.quiz_id` thất bại vì dữ liệu mồ côi | Migration phải dọn dữ liệu trước khi thêm ràng buộc; thử trên bản sao DB thật trước |
| Chế tài tự động nộp bài nhầm | Mặc định `violation_action = 'warn'`; chỉ bật `auto_submit` khi giảng viên chủ động chọn; test bao phủ ranh giới ngưỡng |
| Rate limit khóa nhầm khi cả phòng máy chung một IP NAT | Ngưỡng `joinLookupLimiter`/`globalLimiter` đủ rộng; khóa theo user thay vì IP cho endpoint đã xác thực; nhớ `trust proxy` |
| Đổi thông báo lỗi đăng nhập phá test hiện có | Rà `authorizationMatrix.test.js`, cập nhật `docs/authorization-matrix.md` cùng PR |
| Sửa hạch toán credits ảnh hưởng số dư đang có | Viết migration đối soát và ghi log trước/sau; thông báo cho giảng viên nếu số dư thay đổi |
| Phạm vi quá rộng so với thời gian còn lại | Bám thứ tự ở mục 6; SEC + DATA là bắt buộc, phần còn lại cắt giảm được |
