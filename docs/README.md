# Tài liệu Hệ thống — HỆ THỐNG THI TRẮC NGHIỆM TRỰC TUYẾN TÍCH HỢP AI SINH CÂU HỎI

Thư mục `docs/` lưu trữ toàn bộ tài liệu phân tích, thiết kế, cài đặt, thuật toán và vận hành bám sát phiên bản mới nhất của hệ thống.

## Cấu trúc bộ tài liệu

```text
docs/
├── 01-phan-tich/         # Phân tích yêu cầu, quy trình khảo thí & ma trận phân quyền
├── 02-tong-quan/         # Kiến trúc tổng quan hệ thống & sơ đồ thành phần
├── 03-database/          # Thiết kế cơ sở dữ liệu PostgreSQL (36 bảng) & ERD
├── 04-api/               # Đặc tả toàn bộ 160 REST API & SSE endpoints
├── 05-huong-dan/         # Hướng dẫn cài đặt môi trường & hướng dẫn sử dụng 3 vai trò
├── 06-deployment/        # Hướng dẫn triển khai Production, bảo mật & backup
├── 07-algorithms/        # Thuật toán OBE/CLO/Rubric, KR-20/p/D, chia mã đề & AI RAG-lite
├── 08-frontend/          # Kiến trúc Frontend (FSD), UI/UX, KaTeX & kiểm thử
├── adr/                  # Architecture Decision Records (ADR-0001 .. ADR-0004)
├── README.md             # Mục lục chính (tệp này)
└── TIEN-DO-DU-AN.md      # Báo cáo tiến độ & tình trạng kiểm thử hệ thống
```

## Lộ trình đọc nhanh theo vai trò

- **Hội đồng / Giảng viên hướng dẫn**: đọc [Tiến độ dự án](TIEN-DO-DU-AN.md) → [01 - Phân tích](01-phan-tich/README.md) → [02 - Tổng quan](02-tong-quan/README.md) → [07 - Thuật toán](07-algorithms/README.md).
- **Lập trình viên Backend / DBA**: đọc [03 - Database](03-database/README.md) → [04 - API](04-api/README.md) → [ADR](adr/README.md).
- **Lập trình viên Frontend**: đọc [08 - Frontend](08-frontend/README.md) → [04 - API](04-api/README.md).
- **Vận hành & Triển khai**: đọc [05 - Hướng dẫn](05-huong-dan/README.md) → [06 - Deployment](06-deployment/README.md).

## Tài liệu tham khảo bổ sung hiện có tại `docs/`
- [authorization-matrix.md](authorization-matrix.md) — Ma trận phân quyền chi tiết cấp endpoint.
- [DATA_INTEGRITY_MODEL.md](DATA_INTEGRITY_MODEL.md) — Mô hình toàn vẹn dữ liệu & snapshot bài thi.
- [EXAM_ANTICHEAT_MODEL.md](EXAM_ANTICHEAT_MODEL.md) — Mô hình giám sát chống gian lận phòng thi.
- [CODING_GUIDE.md](CODING_GUIDE.md) & [GIT_WORKFLOW.md](GIT_WORKFLOW.md) — Quy ước mã nguồn và quy trình Git.
- [DEPLOYMENT.md](DEPLOYMENT.md) — Hướng dẫn triển khai chi tiết.
