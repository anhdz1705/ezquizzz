# 04 — Tài liệu REST API

Thư mục này đặc tả toàn bộ hệ thống REST API của **Hệ thống thi trắc nghiệm trực tuyến tích hợp AI sinh câu hỏi** (160 endpoints được khóa hợp đồng tự động tại `server/test/contracts/apiRouteManifest.js`).

## Danh mục tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [api-specification.md](./api-specification.md) | Danh sách phân nhóm toàn bộ 160 REST endpoints, phương thức HTTP, quyền truy cập, định dạng request/response chuẩn và mã lỗi thường gặp. |

## Quy ước chung

- **Base URL (dev)**: `http://localhost:5000/api`
- **Xác thực**: Header `Authorization: Bearer <access_token>` (kèm cơ chế Refresh Token qua `POST /api/auth/refresh`).
- **Định dạng phản hồi**: JSON (`application/json`) hoặc nhị phân `.xlsx` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`) cho các API xuất báo cáo / biểu mẫu Excel, và `text/event-stream` (SSE) cho thông báo & giám sát phòng thi trực tiếp.
- **Định dạng lỗi chuẩn**:
  ```json
  {
    "success": false,
    "code": "INVALID_EXAM_WINDOW",
    "message": "Khoảng thời gian mở ca thi phải lớn hơn thời lượng làm bài."
  }
  ```
