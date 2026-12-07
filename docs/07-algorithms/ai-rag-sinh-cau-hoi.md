# Pipeline AI Sinh Câu hỏi Tự động (Google Gemini 2.5 Flash)

> Mô tả quy trình xử lý tài liệu đầu vào, thiết kế prompt có ràng buộc sư phạm (CLO & Bloom) và cơ chế kiểm duyệt trước khi đưa vào Ngân hàng câu hỏi.

---

## 1. Sơ đồ luồng xử lý AI

```mermaid
flowchart LR
    Input["Tài liệu đầu vào (PDF / DOCX / TXT / Văn bản dán)"] --> Extract["Trích xuất văn bản (pdfjs-dist / mammoth)"]
    Extract --> Config["Cấu hình sư phạm (Học phần, CLO, Bloom, Độ khó, Số câu)"]
    Config --> API["POST /api/teacher/ai/generate-questions"]
    API --> Prompt["Prompt Builder + Strict JSON Schema"]
    Prompt --> Gemini["Google Gemini 2.5 Flash (@google/genai)"]
    Gemini --> Validate["Hậu kiểm cấu trúc & Khử trùng lặp"]
    Validate --> Log[("Lưu vết ai_question_generations")]
    Validate --> Review["Giảng viên xem trước, chỉnh sửa KaTeX & duyệt"]
    Review --> Bank[("Lưu chính thức vào questions + question_clos")]
```

---

## 2. Xử lý tài liệu đầu vào (Client-side Extraction)

Để giảm tải máy chủ và cho phép giảng viên xem/chỉnh sửa ngay đoạn ngữ cảnh trước khi gọi AI:
- **File PDF**: trích xuất nội dung văn bản từng trang bằng thư viện `pdfjs-dist` (`4.8`).
- **File Word (`.docx`)**: trích xuất văn bản sạch bằng `mammoth` (`1.12`).
- **File văn bản (`.txt`) / nhập tay**: đọc trực tiếp, chuẩn hóa khoảng trắng và cắt gọn theo giới hạn ngữ cảnh tối ưu.

---

## 3. Kỹ thuật Prompt Engineering & Ràng buộc Sư phạm

Backend (`server/src/modules/ai/`) xây dựng prompt có cấu trúc rõ ràng gồm 4 phần:
1. **Vai trò chuyên môn**: Giảng viên đại học thiết kế câu hỏi trắc nghiệm theo chuẩn đào tạo OBE.
2. **Ngữ cảnh nguồn (Grounding Context)**: Chỉ dẫn mô hình sinh câu hỏi bám sát nội dung tài liệu cung cấp, hạn chế suy diễn sai lệch (hallucination).
3. **Ràng buộc sư phạm**:
   - **Chuẩn đầu ra (CLO)** mục tiêu (kèm mã và mô tả chi tiết của CLO).
   - **Bậc nhận thức Bloom**: Nhớ (`remember`), Hiểu (`understand`), Vận dụng (`apply`), Phân tích (`analyze`), Đánh giá (`evaluate`).
   - **Mức độ khó**: Dễ (`easy`), Trung bình (`medium`), Khó (`hard`).
   - **Yêu cầu chất lượng phương án nhiễu**: Các đáp án sai có tính hợp lý cao, độ dài tương đồng, không dùng mẫu "Tất cả đều đúng/sai" trừ khi cần thiết, hỗ trợ ký hiệu toán học bằng LaTeX (`$...$`).
4. **Ràng buộc định dạng đầu ra (Structured JSON)**:
   Bắt buộc trả về mảng JSON đúng schema gồm `content`, `options[]` (`text`, `is_correct`), `explanation`, `difficulty`, `bloom_level`.

---

## 4. Hậu kiểm, Kiểm soát Chi phí & Con người trong Vòng lặp (Human-in-the-Loop)

- **Rate Limiting**: Áp dụng giới hạn tần suất riêng cho endpoint AI để bảo vệ quota API.
- **Hậu kiểm tự động**: Loại bỏ câu hỏi thiếu đáp án đúng, ít hơn 2 phương án hoặc lỗi JSON; chuẩn hóa kiểu dữ liệu trước khi trả về.
- **Lưu vết kiểm toán (`ai_question_generations`)**: Lưu thông tin người tạo, học phần, số lượng yêu cầu, số lượng hợp lệ và thời điểm sinh.
- **Human-in-the-Loop**: Câu hỏi AI sinh **không bao giờ tự động ghi đè vào ngân hàng đề thi**. Giảng viên luôn xem trước bản nháp, có thể chỉnh sửa nội dung, công thức KaTeX, thay đổi CLO/độ khó, bỏ chọn câu chưa đạt và xác nhận lưu hàng loạt qua `POST /api/teacher/questions/bulk-create`.
