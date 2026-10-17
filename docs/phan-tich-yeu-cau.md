# PHÂN TÍCH YÊU CẦU

**Hệ thống quản lý ngân hàng câu hỏi, đề thi và đánh giá theo CLO phục vụ giảng viên** · Trường Đại học Kiến trúc Đà Nẵng

| Mục | Nội dung |
|:--|:--|
| Dự án | `dau-exam-management-system` |
| Phiên bản tài liệu | v0.1 — bản nháp để góp ý · 29/09/2026 |
| Phạm vi giai đoạn này | Giảng viên (actor chính), Sinh viên, Quản trị hệ thống (tối thiểu); trắc nghiệm khách quan mọi dạng, tự luận, đánh giá theo rubric, vấn đáp; làm bài trực tuyến và trên giấy (chấm phiếu OMR) |
| Căn cứ chính | QĐ 180/QĐ-ĐHKTĐN (2023) về xây dựng, quản lý và sử dụng ngân hàng câu hỏi thi KTHP; TT 56/2026/TT-BGDĐT; TT 04/2025/TT-BGDĐT; Luật 91/2025/QH15 |
| Cấu trúc | 2.1 Khảo sát hiện trạng · 2.2 Yêu cầu chức năng · 2.3 Yêu cầu phi chức năng · 2.4 Product Backlog · 2.5 Use Case Diagram · 2.6 Đặc tả Use Case · Phụ lục A–D |

---

## 2.1. Khảo sát hiện trạng

### 2.1.1. Bối cảnh và căn cứ

Trường Đại học Kiến trúc Đà Nẵng (DAU) triển khai đào tạo theo tiếp cận chuẩn đầu ra (OBE): mỗi học phần có chuẩn đầu ra học phần (CLO) đóng góp vào chuẩn đầu ra chương trình (PLO), và **mọi hình thức kiểm tra, đánh giá phải đo được mức đạt CLO**. Yêu cầu này đến từ ba phía cùng lúc: quy định nội bộ của Trường về ngân hàng câu hỏi thi, quy chế đào tạo mới của Bộ GD&ĐT, và tiêu chuẩn kiểm định chương trình đào tạo theo AUN-QA.

| Văn bản | Nội dung liên quan đến hệ thống | Tình trạng đối chiếu |
|:--|:--|:--|
| **QĐ 180/QĐ-ĐHKTĐN** (19/4/2023) — Quy định xây dựng, quản lý và sử dụng ngân hàng câu hỏi thi KTHP | **Căn cứ chính.** Định mức NHCH (trắc nghiệm ~100 câu/tín chỉ, cơ cấu độ khó của **ngân hàng** 25/35/25/15; tự luận ≥ 05 đề/tín chỉ, lập theo từng đề; vấn đáp > 50 câu/HP); cấu trúc đề (trắc nghiệm 30–50 câu, ≥ 4 phương án, 1 đáp án đúng, ≥ 2 mã đề; tự luận ≥ 2 câu, ý nhỏ nhất 0,1 điểm, 60/90 phút theo số tín chỉ); quy trình biên soạn – phản biện – thẩm định – nghiệm thu – nhập phần mềm – bàn giao; bảo mật (mã hóa, phân quyền theo thời gian); 13 biểu mẫu PL1–PL13 | Đã đọc toàn văn (bản scan 26 trang) |
| **TT 56/2026/TT-BGDĐT** (07/7/2026) — Quy chế đào tạo trình độ đại học, **thay thế TT 08/2021** | Mỗi học phần tối thiểu **03 điểm thành phần** (học phần dưới 2 tín chỉ có thể 02); điểm thi cuối kỳ **≥ 50%**; điểm **đánh giá từ xa ≤ 50%** trọng số và phải bảo đảm trung thực, xác thực; phương pháp, hình thức, trọng số từng thành phần phải thể hiện trong đề cương chi tiết | Đối chiếu qua bản tóm tắt của các trường ĐH; **chưa đối chiếu nguyên văn** điều khoản chuyển tiếp theo khóa tuyển |
| **TT 04/2025/TT-BGDĐT** — Kiểm định chất lượng CTĐT (theo AUN-QA v4) | Tiêu chí về đo lường mức đạt chuẩn đầu ra và phương pháp đánh giá bảo đảm đo được mức đạt chuẩn đầu ra → cần minh chứng: ma trận câu hỏi – CLO, báo cáo mức đạt CLO/PLO | Đối chiếu qua báo chí; chưa có toàn văn |
| **Luật BVDLCN 91/2025/QH15** và **NĐ 356/2025/NĐ-CP** (hiệu lực 01/01/2026) | Dữ liệu cá nhân của sinh viên (điểm, bài làm, nhật ký hành vi khi thi, IP) phải được thông báo mục đích, giới hạn thời hạn lưu, bảo vệ | Đối chiếu qua tóm tắt |
| **TT 08/2025/TT-BGDĐT** — Thời hạn lưu trữ hồ sơ, tài liệu ngành giáo dục | Bài thi, bài kiểm tra kết thúc học phần lưu đến hết khóa học; bảng điểm lưu lâu dài theo quy định | Đối chiếu qua tóm tắt; cần đối chiếu phụ lục gốc |
| QĐ 347/QĐ-ĐHKTĐN (2021), QĐ 353/QĐ-ĐHKTĐN (2021), QĐ 198/QĐ-ĐHKTĐN (2020) | Quy chế đào tạo, quy định CTĐT, quy định ra đề KTHP của Trường — là căn cứ của QĐ 180 | Chưa khảo sát trong tài liệu này |
| *Tham khảo:* QĐ 664/QĐ-ĐHVH (2021) và HD 327/HD-ĐHVH (2022) của Trường ĐH CNTT&TT Việt – Hàn | Bảng "Yêu cầu của đề thi đáp ứng CLO" 7 cột; đề bản sinh viên không ghi CLO; rubric CLO → tiêu chí → PI → PLO; công thức và ngưỡng độ khó p, độ phân biệt D (nhóm 27%), độ tin cậy α | Đã đọc toàn văn |

*Bảng 2.1. Căn cứ pháp lý và quy định liên quan*

> **Lưu ý.** QĐ 180 được ban hành trên căn cứ TT 08/2021, nay đã bị TT 56/2026 thay thế. Vì vậy mọi tham số định mức và quy tắc tính điểm trong hệ thống phải **cấu hình được** (xem NFR về khả năng cấu hình), không viết cứng vào phần mềm.
>
> **Phạm vi áp dụng QĐ 180.** QĐ 180 điều chỉnh **thi kết thúc học phần (thi KTHP)**. Trong hệ thống, một thành phần đánh giá của đề cương được đánh dấu cờ **Thi KTHP**; mọi quy tắc QĐ 180 ở cấp đề và cấp bài (30–50 câu, ≥ 2 mã đề, thời lượng, đề chính thức + dự bị, đóng băng 30 ngày) chỉ kích hoạt theo cờ này, còn quy tắc cấp ngân hàng (định mức, cơ cấu độ khó) áp cho ngân hàng có mục đích *Thi KTHP*. Kiểm tra thường xuyên, giữa kỳ do GV tự tổ chức không bị ràng buộc bởi các quy tắc này (chỉ nhận cảnh báo).

### 2.1.2. Công việc khảo thí hiện nay của một giảng viên

Theo QĐ 180 và thực tế tại các khoa, trong một học kỳ, giảng viên (GV) phụ trách một học phần phải thực hiện chuỗi công việc sau. Phần lớn làm thủ công trên Word/Excel và nộp bản cứng.

```mermaid
flowchart LR
    A["Đầu học kỳ:<br/>cập nhật NHCH<br/>(QĐ 180 Đ3.1b)"] --> B["Soạn câu hỏi, đề, đáp án<br/>trên Word theo PL3, PL4, PL5"]
    B --> C["Phản biện<br/>(PL6, PL8)"]
    C --> D["Thẩm định, nghiệm thu<br/>tại Hội đồng KH&ĐT khoa<br/>(PL7, PL9, PL10)"]
    D --> E["Nhập câu hỏi vào<br/>phần mềm HTQLGD"]
    E --> F["Bàn giao hồ sơ<br/>(PL12)"]
    F --> G["Tổ chức kiểm tra<br/>thường xuyên, giữa kỳ<br/>(GV tự tổ chức)"]
    G --> H["Chấm, nhập điểm<br/>trên Excel"]
    H --> I["Tính mức đạt CLO<br/>thủ công cho kiểm định"]
```

*Hình 2.1. Chuỗi công việc khảo thí hiện nay của giảng viên*

Các điểm đáng chú ý:

- **Định mức lớn và phải tự đếm.** Với một học phần 3 tín chỉ thi trắc nghiệm, ngân hàng phải có khoảng 300 câu, cơ cấu khoảng 25/35/25/15 theo 4 mức độ khó, bao quát toàn bộ đề cương; ngân hàng tự luận phải có tối thiểu 15 đề hoàn chỉnh (PL3/PL4 lập theo từng đề). Việc đếm, kiểm tỷ lệ và bảo đảm phủ đủ chương được làm bằng tay.
- **Chuẩn đầu ra chưa gắn vào từng câu.** QĐ 180 yêu cầu câu hỏi "bám sát nội dung đề cương chi tiết, chuẩn đầu ra của học phần" (Đ3.1d) nhưng các biểu mẫu PL3–PL5 không có trường CLO, không có ma trận đề hay bảng đặc tả. Do đó không chứng minh được đề thi đo đúng CLO nào, bao nhiêu điểm.
- **Ví dụ thực tế — học phần Cơ sở dữ liệu (DBS201).** Để đáp ứng yêu cầu đo CLO, GV đã tự xây dựng một mẫu mô tả ngân hàng câu hỏi gồm **29 trường dữ liệu**, **ma trận Khối × Độ khó × Chương**, **35 quy tắc soát** (R01–R35), quy trình rút đề 10 bước và một script xuất Excel. Đây là bằng chứng cho nhu cầu có thật nhưng cũng cho thấy việc này hiện chỉ làm được bằng công sức cá nhân, khó nhân rộng.
- **Kiểm tra thường xuyên và giữa kỳ** do GV tự tổ chức bằng các công cụ rời rạc; kết quả thường chỉ còn điểm tổng, không còn dữ liệu từng câu để phân tích.
- **Chấm trắc nghiệm giấy** không có dữ liệu từng câu của từng sinh viên, nên không tính được độ khó, độ phân biệt; câu kém chất lượng không được phát hiện.
- **Tính mức đạt CLO** cho báo cáo tự đánh giá và kiểm định được làm thủ công trên Excel sau mỗi học kỳ.

### 2.1.3. Công cụ hiện có và hạn chế

| Công cụ | Mô tả | Điểm mạnh | Hạn chế đối với giảng viên |
|:--|:--|:--|:--|
| **Phần mềm HTQLGD — phân hệ "Trắc nghiệm 2.0"** (PMT-EMS, Công ty ASC) | Phần mềm QĐ 180 gọi là "HTQLGD" *(cần xác nhận đây đúng là HTQLGD)*: bộ câu hỏi → phần → chương; import Word theo ký hiệu (tô đỏ đáp án đúng, gạch chân không đảo); cấu trúc đề; 3 cách tạo đề; ExamSys Client cho thi trên máy; chấm thi giấy; cập nhật điểm sai đề; phúc khảo | Đầy đủ luồng thi tập trung; import Word quen thuộc với GV | Hướng tới Phòng Khảo thí điều hành; **không có CLO, ma trận CLO, phân tích câu hỏi**; không hỗ trợ tự luận/rubric/vấn đáp theo CLO; GV không tự tổ chức kiểm tra thường xuyên |
| **KTest** — nền tảng thi trắc nghiệm trực tuyến (dự án nội bộ) | Thi trắc nghiệm online theo ca, trộn câu/phương án, tự lưu, tự nộp, khóa theo IP máy, giám thị ép nộp | **Đã dùng thực tế (5/2026)**; đã kiểm thử tải 1.000 người dùng ảo, 0% lỗi | Chỉ một dạng câu; câu hỏi gắn cứng vào đề, **không có ngân hàng câu hỏi, không CLO, không ma trận**; chỉ 2 vai trò |
| **DAU Examination System** (caira-khaothi, dự án nội bộ, bản thử nghiệm) | Tổ chức thi trên máy: kỳ → đợt → ca → phòng → chỗ ngồi; 10 dạng câu; chấm từng phần; tự lưu IndexedDB và khôi phục khi đổi máy | Kiến trúc hiện đại (NestJS, Prisma, PostgreSQL, Next.js); lược đồ tổ chức thi chuẩn hóa | **Chưa chạy thật**, chưa kiểm thử tải; không có ngân hàng câu hỏi riêng (lấy từ exam-core); không có OMR, phân tích câu hỏi, báo cáo CLO |
| **exam-core** (Phòng KT&ĐBCL) | Hệ thống ngân hàng câu hỏi và ma trận đề, có quy trình duyệt nhiều bước (biết qua hợp đồng API trong caira) | Có trường CLO, Bloom, độ khó 4 mức, ma trận nhiều chiều | Chưa rõ mức độ vận hành và khả năng cho GV tự dùng; **quan hệ với hệ thống mới là vấn đề mở** |
| **Word, Excel, script cá nhân** | Soạn câu hỏi, đề, đáp án theo PL3–PL5; bảng điểm; tính CLO | Linh hoạt, quen thuộc | Không phiên bản, không soát tự động, dễ sai đáp án theo mã đề, nhập liệu lặp lại nhiều lần |

*Bảng 2.2. Công cụ hiện có và hạn chế*

### 2.1.4. Tra soát hệ thống và nghiên cứu liên quan

| Hệ thống / nghiên cứu | Điểm đáng học | Áp dụng vào hệ thống |
|:--|:--|:--|
| **Moodle Question Bank & Quiz** | Ngân hàng theo danh mục; **phiên bản hóa** mỗi lần sửa câu; câu ngẫu nhiên theo bộ lọc; báo cáo thống kê câu (facility, discrimination index, discriminative efficiency, α); mở lại lượt làm có ghi log; tích hợp Safe Exam Browser | Phiên bản câu hỏi; thống kê câu sau thi; mở lại lượt làm; SEB tùy chọn |
| **Canvas New Quizzes** | Gắn outcome ở mức câu hỏi và rubric; phân tích câu có point-biserial cho cả phương án nhiễu, KR-20 | Gắn CLO từng câu/tiêu chí; phân tích phương án nhiễu |
| **ExamSoft** | Gắn nhãn chuẩn đầu ra cho câu; báo cáo điểm mạnh – điểm yếu theo chuẩn đầu ra cho **từng sinh viên** | Sinh viên xem mức đạt CLO của mình |
| **Inspera, WISEflow** | Làm bài ngoại tuyến có mã hóa, nộp lại khi có mạng; chấm kín 2 vòng; rubric dạng ma trận tiêu chí × mức | Tự lưu cục bộ + gửi lại; chấm 2 vòng; thư viện rubric |
| **TAO / chuẩn IMS QTI; Moodle XML, GIFT, Aiken** | Chuẩn trao đổi câu hỏi giữa các hệ thống | Nhập/xuất Moodle XML, GIFT, Aiken (R3) |
| **Azota, McMIX, mẫu phiếu trả lời Bộ GD&ĐT 2025** | Trộn đề xuất Word; chấm phiếu bằng ảnh chụp; dạng câu đúng/sai 4 ý chấm 0,1/0,25/0,5/1 điểm | Xuất đề Word nhiều mã; câu đúng/sai nhiều ý |
| **OMRChecker** (mã nguồn mở, MIT) | Chấm phiếu từ ảnh quét/chụp theo mẫu tùy biến; ~200 phiếu/phút | Chấm phiếu OMR + hàng đợi soát tay ô mờ/tô kép |
| **Kỳ thi ĐGNL ĐHQG HN (HSA), V-ACT, TSA (ĐH Bách khoa HN)** | Ngân hàng lớn chuẩn hóa bằng IRT; câu hỏi chùm; thi trên máy quy mô lớn | Câu chùm; IRT để giai đoạn sau khi đủ dữ liệu |
| **Lý thuyết khảo thí cổ điển (CTT)** — Kelley (1939); Tavakol & Dennick (2011) | Độ khó p, độ phân biệt D theo nhóm 27%, point-biserial, KR-20/Cronbach α; phương án nhiễu "hoạt động" khi ≥ 5% thí sinh chọn | Phân tích câu hỏi sau mỗi lần kiểm tra; đề xuất khóa câu kém |
| **Haladyna, Downing & Rodriguez (2002)** — nguyên tắc viết câu trắc nghiệm | Tránh "tất cả đều đúng", phương án đồng đều độ dài, câu dẫn trọn vẹn | Quy tắc soát câu (kiểu R06–R12 của DBS201) |
| **Lắp đề tự động (ATA)** — van der Linden (2005) | Rút đề thỏa ma trận bằng quy hoạch nguyên 0-1; ràng buộc câu loại trừ nhau, giới hạn tái dùng | Sinh đề theo ma trận có ràng buộc; tối ưu hóa ở R3 |
| **Đo mức đạt CLO** (các trường theo OBE/ABET/AUN-QA) | Mức đạt CLO của sinh viên = Σ điểm đạt các câu/tiêu chí gắn CLO ÷ Σ điểm tối đa; CLO đạt ở mức lớp khi tỷ lệ sinh viên vượt ngưỡng đạt chỉ tiêu; tổng hợp lên PLO qua ma trận CLO–PLO | Báo cáo mức đạt CLO/PLO tự động |

*Bảng 2.3. Tra soát hệ thống và nghiên cứu liên quan*

### 2.1.5. Vấn đề tồn tại

Từ khảo sát trên, công tác khảo thí ở cấp giảng viên hiện gặp các vấn đề sau:

| Mã | Vấn đề | Hệ quả |
|:--:|:--|:--|
| VĐ1 | Ngân hàng câu hỏi nằm rải rác trong tệp Word/Excel, không có phiên bản | Khó cập nhật đầu kỳ, khó biết câu nào đã dùng ở kỳ nào, dễ lộ đề cũ |
| VĐ2 | Câu hỏi không gắn CLO, chương, đơn vị kiến thức | Không lập được bảng đặc tả; không chứng minh được đề đo đúng CLO (lỗi constructive alignment mà đoàn kiểm định soi trước tiên) |
| VĐ3 | Soát định mức và chất lượng câu hỏi theo QĐ 180 bằng tay | Tốn thời gian; sai sót tỷ lệ độ khó, số câu, số đề; câu vi phạm nguyên tắc viết câu lọt vào đề |
| VĐ4 | Sinh đề và trộn mã đề thủ công | Dễ sai đáp án theo mã đề; khó bảo đảm các mã đề tương đương theo ma trận |
| VĐ5 | Kiểm tra trực tuyến dùng công cụ rời rạc; chấm trắc nghiệm giấy không có dữ liệu từng câu | Không phân tích được độ khó, độ phân biệt; không phát hiện câu kém |
| VĐ6 | Tự luận, vấn đáp, đồ án chấm trên giấy, rubric không gắn CLO | Không tính được mức đạt CLO từ các hình thức này |
| VĐ7 | Mức đạt CLO/PLO tính thủ công trên Excel sau mỗi kỳ | Tốn công, thiếu nhất quán, khó làm minh chứng AUN-QA |
| VĐ8 | Biểu mẫu PL1–PL13 soạn tay, nhập liệu lặp lại | Nhiều việc hành chính, dễ lệch giữa hồ sơ và dữ liệu thật |
| VĐ9 | Các hệ thống hiện có hướng tới Phòng Khảo thí điều hành thi tập trung | GV không có công cụ tự quản lý đánh giá theo CLO cho học phần của mình |

*Bảng 2.4. Vấn đề tồn tại*

Do đó, việc xây dựng **Hệ thống quản lý ngân hàng câu hỏi, đề thi và đánh giá theo CLO phục vụ giảng viên** là cần thiết: một nơi để GV khai báo học phần và CLO, xây dựng ngân hàng câu hỏi có soát tuân thủ QĐ 180, sinh đề theo ma trận, tổ chức kiểm tra trực tuyến hoặc trên giấy, chấm và nhập điểm, rồi tự động nhận lại phân tích câu hỏi và mức đạt CLO để cải tiến học kỳ sau.

### 2.1.6. Mục tiêu và phạm vi

**Mục tiêu**

| Mã | Mục tiêu | Chỉ số đo |
|:--:|:--|:--|
| MT1 | Mọi câu hỏi, tiêu chí rubric đều gắn CLO | 100% câu "Đã duyệt" có CLO |
| MT2 | GV biết ngay ngân hàng đã đủ định mức QĐ 180 chưa | Bảng tiến độ lấp ngân hàng tự cập nhật |
| MT3 | Sinh đề và mã đề đúng ma trận, không sai đáp án | 0 lỗi "Chặn" khi xuất đề |
| MT4 | Tổ chức kiểm tra trực tuyến và trên giấy (OMR) có dữ liệu từng câu | 100% bài làm lưu được câu trả lời từng câu |
| MT5 | Phân tích câu hỏi và mức đạt CLO tự động sau mỗi bài kiểm tra | Báo cáo có ngay sau khi công bố điểm |
| MT6 | Giảm việc hành chính | Xuất được PL1–PL5, PL6, PL8, PL10 từ dữ liệu có sẵn |

*Bảng 2.5. Mục tiêu hệ thống*

**Phạm vi giai đoạn này**

- **Người dùng:** giảng viên (actor chính, kể cả GV thỉnh giảng; có thể cộng tác với GV khác), sinh viên, quản trị hệ thống (tối thiểu).
- **Hình thức đánh giá:** trắc nghiệm khách quan (mọi dạng), tự luận, đánh giá theo rubric (đồ án/BTL, tiểu luận, thực hành, thuyết trình), vấn đáp.
- **Kênh làm bài:** trực tuyến trên hệ thống; trên giấy có chấm phiếu OMR.
- **Chức năng:** học phần và đề cương OBE; lớp học phần và sinh viên; ngân hàng câu hỏi; hồ sơ cấu hình và bộ quy tắc soát; ma trận đề và sinh đề; rubric; tổ chức bài kiểm tra; làm bài trực tuyến và giám sát; chấm và điểm; phân tích và báo cáo.

**Ngoài phạm vi giai đoạn này (phát triển sau)**

- Các vai trò Trưởng bộ môn, Hội đồng KH&ĐT khoa, Phòng KT&ĐBCL, Phòng Thanh tra – Pháp chế, cán bộ coi thi/chấm thi chuyên trách, Ban Giám hiệu, cùng **luồng duyệt nhiều cấp trên phần mềm** và **bốc thăm đề tập trung (PL11)**. Trong giai đoạn này, hệ thống giúp GV **chuẩn bị và xuất hồ sơ đúng mẫu** để trình các cấp này theo cách hiện hành, và **ghi nhận lại kết quả** (biên bản phản biện, nghiệm thu, kết quả bốc thăm).
- Việc **chọn/tạo đề thi KTHP 3 tuần trước thi, nhân bản và bảo mật đề** thuộc P. KT&ĐBCL (QĐ 180 Đ5): GV chỉ xuất bộ đề để bàn giao; chức năng chọn đề ngẫu nhiên của GV chỉ dùng cho bài kiểm tra do GV tự tổ chức.
- Tích hợp hệ thống quản lý đào tạo, exam-core, chuyển dữ liệu từ HTQLGD; đăng nhập một lần (SSO); LTI.
- Đồ án/khóa luận tốt nghiệp (đã có hệ thống quản lý riêng).

**Giả định và ràng buộc**

- GV có quyền tự khai báo học phần, CLO, danh sách lớp và điểm của lớp mình phụ trách; dữ liệu danh sách lớp lấy bằng tệp Excel.
- Quy định QĐ 180 là cấu hình mặc định toàn trường; GV chỉ được siết thêm, không được nới quy tắc bắt buộc.
- Stack đề xuất: NestJS + Prisma + PostgreSQL + Next.js (TypeScript), dịch vụ phân tích Python; kế thừa cơ chế thi trực tuyến đã kiểm chứng của KTest và caira.

---

## 2.2. Yêu cầu chức năng

### 2.2.0. Danh sách actor

| Actor | Mô tả | Giai đoạn |
|:--|:--|:--:|
| **Giảng viên (GV)** | Actor chính. Giảng viên cơ hữu hoặc thỉnh giảng phụ trách học phần: tự khai báo học phần, CLO, bài kiểm tra đánh giá, lớp; soạn ngân hàng câu hỏi; sinh đề; tổ chức kiểm tra; chấm; nhập điểm; phân tích. Có thể cộng tác với GV khác (đồng giảng, đồng soạn, phản biện chéo) qua cơ chế chia sẻ | Này |
| **Sinh viên (SV)** | Nhận tài khoản từ danh sách lớp; làm bài trực tuyến; nộp sản phẩm; xem điểm, bài làm, mức đạt CLO của mình; gửi phúc khảo | Này |
| **Quản trị hệ thống (QT)** | Vai trò tối thiểu: tài khoản GV, danh mục dùng chung, hồ sơ cấu hình lớp Trường theo QĐ 180, nhật ký, sao lưu, lưu trữ. **Mặc định không xem được nội dung câu hỏi và đề** | Này |
| Trưởng bộ môn, Hội đồng KH&ĐT khoa, Phòng KT&ĐBCL, Phòng Thanh tra – Pháp chế, cán bộ coi thi/chấm thi, Ban Giám hiệu | Các vai trò trong quy trình QĐ 180 và tổ chức thi tập trung | Sau |
| Hệ thống ngoài: hệ thống quản lý đào tạo, exam-core, HTQLGD, SSO Microsoft 365 | Nguồn/đích dữ liệu khi tích hợp | Sau |

*Bảng 2.6. Danh sách actor*

Mỗi chức năng dưới đây có mã **FR** và các user story (US) hiện thực hóa nó. Nội dung chi tiết và tiêu chí chấp nhận của từng US ở Phụ lục A.

### 2.2.1. Chức năng của Giảng viên

| Mã | Nhóm | Chức năng | User story |
|:--|:--|:--|:--|
| FR-GV-01 | Tài khoản | Đăng nhập, quên/đổi mật khẩu, cập nhật hồ sơ cá nhân; trang chủ GV với danh sách học phần, lớp, bài kiểm tra sắp tới và việc cần làm | US001, US097, US003, US206 |
| FR-GV-02 | Tài khoản | Chỉ truy cập học phần, lớp, ngân hàng, dữ liệu thi của mình hoặc được chia sẻ; xem và xuất nhật ký xem/xuất/in đề và ngân hàng của học phần mình (QĐ 180 Đ6d) | US007, US207 |
| FR-GV-03 | Học phần – đề cương | Khai báo học phần; quản lý phiên bản đề cương theo năm học/khóa | US008, US010 |
| FR-GV-04 | Học phần – đề cương | Khai báo CLO (mã, nội dung, Bloom, ngưỡng đạt); PLO/PI và ma trận CLO–PLO | US019, US099 |
| FR-GV-05 | Học phần – đề cương | Xây cây phần – chương – mục có số tiết; đơn vị kiến thức (MA_ND) | US020, US130 |
| FR-GV-06 | Học phần – đề cương | Khai báo thành phần đánh giá (hình thức, trọng số, CLO đo, **cờ Thi KTHP** — căn cứ kích hoạt quy tắc QĐ 180 cấp đề/bài); nhận cảnh báo nhất quán đề cương và quy chế đánh giá của khóa (TT 08/2021, TT 56/2026) | US021, US100, US101 |
| FR-GV-07 | Học phần – đề cương | Nhập đề cương từ JSON/Excel; sao chép sang học kỳ mới; chia sẻ học phần với GV đồng giảng | US102, US131, US132, US011 |
| FR-GV-08 | Lớp – sinh viên | Tạo lớp học phần; nhập danh sách SV từ Excel; thêm/rút SV lẻ; phát tài khoản, cấp lại mật khẩu SV; khai lịch thi KTHP do P. KT&ĐBCL công bố (mốc đóng băng 30 ngày, mốc 3 tuần) | US012, US013, US022, US023, US205 |
| FR-GV-09 | Lớp – sinh viên | Tạo nhóm SV (tay, ngẫu nhiên) hoặc mở cho SV tự đăng ký; lưu trữ và sao chép lớp | US133, US134 |
| FR-GV-10 | Ngân hàng câu hỏi | Tạo ngân hàng theo học phần, loại (TN/TL/VĐ) và mục đích; chia sẻ có thời hạn; sao chép câu sang ngân hàng khác | US025, US135, US144 |
| FR-GV-11 | Ngân hàng câu hỏi | Soạn câu mọi dạng: TN một đáp án, nhiều đáp án, đúng/sai nhiều ý, điền khuyết/trả lời ngắn, ghép cặp, sắp thứ tự, câu chùm, tự luận và vấn đáp chia ý–điểm; trình soạn có LaTeX, ảnh, bảng | US030, US031, US136, US185, US137, US032, US026 |
| FR-GV-12 | Ngân hàng câu hỏi | Khai siêu dữ liệu (tối thiểu theo QĐ 180 + CLO, Bloom, MA_ND, giải thích, phân tích nhiễu); mã câu bất biến; phiên bản câu; vòng đời trạng thái | US029, US033, US034, US035 |
| FR-GV-13 | Ngân hàng câu hỏi | Phản biện chéo giữa GV theo tiêu chí PL8 (Đạt / Cần sửa / Loại bỏ) và xử lý kết quả phản biện | US138, US139 |
| FR-GV-14 | Ngân hàng câu hỏi | Tìm kiếm, lọc, thao tác hàng loạt; quan hệ "không chung đề"; lịch sử sử dụng và số liệu trên thẻ câu; phát hiện câu trùng | US036, US140, US141, US143 |
| FR-GV-15 | Ngân hàng câu hỏi | Nhập câu từ Excel, Word theo ký hiệu, Markdown mẫu DBS201, Moodle XML/GIFT/Aiken; nhập đề tự luận từ Word theo PL3/PL4; xuất Excel/Word | US038, US039, US142, US186, US211, US103 |
| FR-GV-16 | Cấu hình – soát | Lập hồ sơ cấu hình học phần kế thừa lớp Trường (chỉ được siết): thang độ khó riêng, thuộc tính mở rộng, quy tắc soát dạng biểu thức, mẫu có tham số, plugin dựng sẵn; nạp/xuất hồ sơ YAML/JSON | US028, US112, US113, US114, US115, US208, US116 |
| FR-GV-17 | Cấu hình – soát | Chạy soát câu/ngân hàng, xem báo cáo lỗi; bị chặn duyệt khi còn lỗi mức Chặn; xem bảng tiến độ lấp ngân hàng theo định mức | US037, US040, US042 |
| FR-GV-18 | Cấu hình – soát | Xuất hồ sơ QĐ 180: PL3, PL4, PL5; PL1, PL2, PL6, PL8; **PL10**; PL12, PL13. Ghi nhận kết quả phản biện/nghiệm thu ngoài hệ thống cho câu, đề, ma trận (đính kèm biên bản đã ký); rà soát tổng thể 2 năm; nhắc hạn; đóng băng sửa ngân hàng trước ngày thi | US043, US145, US209, US213, US146, US212, US147, US046 |
| FR-GV-19 | Ma trận – đề | Lập ma trận/bảng đặc tả nhiều chiều; kiểm tra theo QĐ 180 và hồ sơ HP; gợi ý phân bổ theo số tiết; phiên bản ma trận | US041, US047, US104, US048 |
| FR-GV-20 | Ma trận – đề | Khai ràng buộc cấp đề (cơ bản, nâng cao); kiểm tra khả thi và số đề tối đa | US049, US148, US050 |
| FR-GV-21 | Ma trận – đề | Sinh đề tự động có seed, nhiều đề với tỷ lệ không trùng, lập đề thủ công, thay/ghim câu, đề có câu chùm, đề riêng từng SV | US051, US052, US053, US105, US149, US152 |
| FR-GV-22 | Ma trận – đề | Sinh mã đề; soát đề; bảng "đề đáp ứng CLO" 7 cột | US055, US054, US056 |
| FR-GV-23 | Ma trận – đề | Đề tự luận; đề chính thức + dự bị cho bài GV tự tổ chức (đề thi KTHP: xuất bộ đề để bàn giao P. KT&ĐBCL); ngân hàng đề tự luận, sinh lô đề không trùng; đề kết hợp TL + TN; bộ phiếu vấn đáp | US057, US058, US150, US214, US151, US117 |
| FR-GV-24 | Ma trận – đề | Xem trước và xuất đề bản SV, bản GV (Word/PDF), phiếu đáp án theo mã đề; chốt, khóa đề và ghi lịch sử sử dụng câu | US059, US060, US061, US062 |
| FR-GV-25 | Rubric | Thư viện rubric (số mức cấu hình được); tiêu chí gắn CLO/PI, trọng số, mô tả mức; kiểm tra rubric | US118, US119, US120 |
| FR-GV-26 | Rubric | Tạo bài đánh giá theo rubric (đồ án/BTL, tiểu luận, thực hành, thuyết trình); danh sách đề tài; công bố nhiệm vụ và rubric; theo dõi nộp, gia hạn; xuất phiếu chấm | US121, US153, US122, US155, US156 |
| FR-GV-27 | Tổ chức kiểm tra | Tạo bài kiểm tra cho lớp (online/giấy/vấn đáp); chọn nguồn đề và phân đề; thời gian, số lần làm; mật khẩu, dải IP, SEB; hiển thị; chính sách công bố | US044, US063, US045, US064, US187, US065, US066 |
| FR-GV-28 | Tổ chức kiểm tra | Thời gian riêng cho SV; đề dự bị khi sự cố; kiểm tra sẵn sàng và khóa cấu hình; cảnh báo tỷ trọng đánh giá từ xa theo TT 56/2026 | US157, US067, US068, US106 |
| FR-GV-29 | Tổ chức kiểm tra | Kiểm tra trên giấy: xếp phòng, ca, SBD; phân mã đề xen kẽ và in đề theo phòng; in phiếu OMR cá nhân hóa. Vấn đáp: bốc phiếu ngẫu nhiên. Sao chép bài kiểm tra sang kỳ sau | US158, US159, US160, US161, US183 |
| FR-GV-30 | Giám sát | Theo dõi thời gian thực; khóa lượt theo IP/phiên, mở khóa; ép nộp, đánh dấu vắng, đóng bài; gia hạn, mở lại lượt, nộp hộ; cờ hành vi và kết luận vi phạm; bảo đảm không lộ đáp án | US078, US079, US082, US107, US108, US163, US081 |
| FR-GV-31 | Chấm | Chấm tự động mọi dạng TN (chấm từng phần cấu hình được); quy đổi thang 100 → 10, làm tròn; chấm lại khi đổi luật/đáp án | US083, US164, US189, US084, US109 |
| FR-GV-32 | Chấm | Chấm tự luận online theo ý; phân công đồng chấm; chấm hai vòng và thống nhất; nhập điểm tự luận giấy; nhập tệp kết quả TN giấy | US165, US166, US215, US085, US110 |
| FR-GV-33 | Chấm | Chấm phiếu OMR: mẫu phiếu, tải ảnh hàng loạt, nhận dạng và chấm theo mã đề, hàng đợi soát tay | US124, US125, US126, US127 |
| FR-GV-34 | Chấm | Chấm vấn đáp trên thiết bị di động; chấm rubric theo tiêu chí; chấm nhóm và điều chỉnh điểm cá nhân | US167, US168, US169 |
| FR-GV-35 | Điểm | Điều chỉnh sai đề và tính lại điểm (bảng điểm cũ/mới); công bố điểm; xử lý phúc khảo | US128, US129, US086, US171 |
| FR-GV-36 | Điểm | Nhập điểm thành phần ngoài hệ thống; bảng điểm học phần theo trọng số; khóa/mở khóa; xuất Excel theo mẫu | US088, US089, US090, US091 |
| FR-GV-37 | Phân tích | Thống kê điểm, độ tin cậy, so sánh mã đề; phân tích câu (CTT), phương án nhiễu, câu tự luận/tiêu chí rubric; IRT khi đủ mẫu | US092, US173, US093, US174, US175, US191 |
| FR-GV-38 | Phân tích | Ghi số liệu thực nghiệm vào câu; nhận đề xuất tạm khóa/loại bỏ/hiệu chỉnh độ khó; bổ sung số liệu thực nghiệm (p, thời gian thật) vào PL10 | US111, US176, US177 |
| FR-GV-39 | Báo cáo CLO | Mức đạt CLO của từng SV và của lớp so với chỉ tiêu; đóng góp PLO; 5 dấu hiệu bất thường; báo cáo cải tiến học kỳ; so sánh các kỳ; xuất minh chứng AUN-QA; bảng điều khiển GV nâng cao | US095, US096, US178, US179, US184, US216, US181, US180 |

*Bảng 2.7. Chức năng của Giảng viên*

### 2.2.2. Chức năng của Sinh viên

| Mã | Nhóm | Chức năng | User story |
|:--|:--|:--|:--|
| FR-SV-01 | Tài khoản | Kích hoạt tài khoản lần đầu (bắt buộc đổi mật khẩu); đăng nhập; quên/đổi mật khẩu; cập nhật liên hệ | US014, US001, US097, US003 |
| FR-SV-02 | Tài khoản | Đọc và xác nhận thông báo xử lý dữ liệu cá nhân | US005 |
| FR-SV-03 | Lớp – nhóm | Xem lớp học phần, CLO, kế hoạch đánh giá; tự đăng ký nhóm; đăng ký đề tài | US024, US182, US154 |
| FR-SV-04 | Bài đánh giá | Xem nhiệm vụ và rubric đã công bố (phía SV của US122); nộp sản phẩm trực tuyến nhiều lần trước hạn, có biên nhận, xem lịch sử các phiên bản đã nộp | US122, US123 |
| FR-SV-05 | Kiểm tra | Nhận thông báo, xem lịch kiểm tra; xem danh sách bài và trạng thái; vào bài (mật khẩu, IP, thời gian), đọc hướng dẫn | US069, US070, US071 |
| FR-SV-06 | Làm bài | Làm câu TN các dạng, ghép cặp, sắp thứ tự, tự luận (kể cả nộp ảnh bài làm tay); bảng điều hướng, đánh dấu | US072, US188, US162, US073 |
| FR-SV-07 | Làm bài | Tự lưu từng câu (kể cả khi mất mạng); đồng hồ theo máy chủ; tự nộp khi hết giờ; nộp chủ động; khôi phục khi rớt mạng/đổi máy | US074, US075, US076, US077, US080 |
| FR-SV-08 | Kết quả | Xem điểm, bài làm, đáp án, nhận xét theo chính sách của GV; gửi và theo dõi phúc khảo | US087, US170 |
| FR-SV-09 | Kết quả | Xem mức đạt CLO của mình (điểm mạnh, điểm cần cải thiện) | US190 |

*Bảng 2.8. Chức năng của Sinh viên*

### 2.2.3. Chức năng của Quản trị hệ thống

| Mã | Nhóm | Chức năng | User story |
|:--|:--|:--|:--|
| FR-QT-01 | Tài khoản | Đăng nhập vào không gian quản trị; quản lý tài khoản GV (tạo, nhập Excel, khóa/mở, thỉnh giảng có thời hạn, chuyển quyền chủ học phần); mở khóa tài khoản bị khóa tạm; bật xác thực hai bước | US001, US015, US002, US210 |
| FR-QT-02 | Danh mục | Danh mục khoa/bộ môn, năm học/học kỳ; danh mục phòng máy và dải IP | US006, US098 |
| FR-QT-03 | Cấu hình | Hồ sơ cấu hình lớp Trường theo QĐ 180 (giá trị tham số, cờ khóa, phiên bản, cửa sổ sinh/xuất đề thi KTHP); bộ quy tắc soát lớp Trường (mức, phạm vi theo mục đích ngân hàng); bộ quy chế đánh giá theo khóa tuyển | US016, US027, US009 |
| FR-QT-04 | Cấu hình | Ngưỡng phân loại thống kê (p, D, r_pb, α) và cỡ mẫu tối thiểu mặc định | US094 |
| FR-QT-05 | Dữ liệu cá nhân | Soạn, phát hành thông báo xử lý dữ liệu cá nhân theo phiên bản; theo dõi tỷ lệ xác nhận | US004 |
| FR-QT-06 | Vận hành | Xem, lọc, xuất nhật ký hệ thống (kể cả xem/xuất/in đề); sao lưu, khôi phục; lưu trữ bài làm theo thời hạn quy định | US017, US018, US172 |
| FR-QT-07 | Mẫu xuất | Thư viện mẫu xuất có phiên bản (.docx/.xlsx có trường giữ chỗ): PL1–PL13, đề bản SV/bản GV, bảng điểm theo mẫu P. Đào tạo, biên bản, báo cáo cải tiến | US204 |

*Bảng 2.9. Chức năng của Quản trị hệ thống*

### 2.2.4. Các actor và chức năng phát triển sau

Các chức năng sau **không thuộc phạm vi giai đoạn này**, được giữ trong backlog ở mức *Won't (lần này)* để bảo đảm kiến trúc sẵn sàng mở rộng: Trưởng bộ môn duyệt câu hỏi, ma trận, đề; Hội đồng KH&ĐT khoa nghiệm thu trực tuyến; Phòng KT&ĐBCL quản lý tập trung, bốc thăm đề (PL11) có Phòng Thanh tra – Pháp chế chứng kiến; cán bộ coi thi/chấm thi chuyên trách; bảng điều khiển toàn trường cho Ban Giám hiệu; tích hợp hệ thống quản lý đào tạo, exam-core, chuyển dữ liệu từ HTQLGD; đăng nhập một lần Microsoft 365; kiểm tra thích ứng (CAT); AI hỗ trợ soạn câu và chấm. Xem các US thuộc Epic E12 ở bảng backlog.

---

## 2.3. Yêu cầu phi chức năng

Các con số dưới đây là **mục tiêu nghiệm thu đề xuất**. Mốc hiệu năng lấy từ kết quả kiểm thử tải thực tế của KTest (k6, 1.000 người dùng ảo, 0% lỗi, lưu đáp án p95 = 37 ms trên LAN) và nhân biên độ an toàn cho môi trường Internet, TLS và nhiều dạng câu.

| ID | Loại yêu cầu | Mô tả | Tiêu chí đo |
|:--:|:--|:--|:--|
| NFR01 | Hiệu năng — thi trực tuyến | Chịu tải đồng thời nhiều lớp làm bài; lưu đáp án nhanh | ≥ 1.000 SV làm bài đồng thời (mục tiêu mở rộng 2.000); lưu đáp án p95 ≤ 300 ms, p99 ≤ 1 s; lỗi HTTP < 0,5%, riêng lưu/nộp < 0,1% |
| NFR02 | Hiệu năng — đầu giờ, cuối giờ | Đăng nhập, vào bài và nộp bài đồng loạt (điểm gãy của KTest là đăng nhập đồng loạt) | 500 SV đăng nhập trong 60 s không lỗi; tạo lượt làm + tải đề 50 câu p95 ≤ 2 s; đóng bài 500 SV: thu đủ trong ≤ 60 s |
| NFR03 | Hiệu năng — nghiệp vụ GV | Thao tác soạn, sinh đề, chấm, phân tích không làm GV chờ lâu | Trang thường ≤ 2 s; sinh 1 đề 50 câu từ ngân hàng ≤ 2.000 câu ≤ 5 s, lô 10 đề ≤ 30 s, đề riêng cho 500 SV ≤ 2 phút (chạy nền, có tiến độ); chấm tự động 300 bài × 50 câu ≤ 30 s; phân tích CTT + CLO 300 SV × 50 câu ≤ 5 s; nhập Excel 2.000 dòng ≤ 10 s |
| NFR04 | Hiệu năng — OMR | Chấm phiếu giấy lớp đông | ≥ 60 trang/phút mỗi tiến trình, chạy nền; lô 1.000 trang ≤ 20 phút (tiêu chí của US126) |
| NFR05 | Độ tin cậy — không mất bài | Đáp án đã được máy chủ xác nhận không bao giờ mất; mất mạng không mất câu đã làm | RPO = 0 cho đáp án đã xác nhận; lưu cục bộ ≤ 200 ms sau thao tác, gửi lại mỗi 2 s; khôi phục khi đổi máy không mất câu đã lưu lên máy chủ |
| NFR06 | Độ tin cậy — thời gian, tự nộp | Đồng hồ theo máy chủ; tự nộp khi hết giờ | Lệch hiển thị ≤ 2 s; quét hạn nộp ≤ 30 s/lần, chỉ một tiến trình chạy; thao tác nộp lũy đẳng; ân hạn mặc định 30 s (cấu hình) |
| NFR07 | Khả dụng | Hệ thống sẵn sàng trong giờ có bài kiểm tra; cập nhật không làm rớt bài | ≥ 99,9% trong khung giờ có bài đang mở; không bảo trì trong khung đó; RTO dịch vụ ≤ 5 phút; triển khai không gián đoạn |
| NFR08 | Sao lưu, khôi phục | Sao lưu tự động có mã hóa, gồm cả ảnh phiếu OMR và sản phẩm SV nộp | RPO ≤ 15 phút cho CSDL; RTO toàn hệ thống ≤ 4 giờ; bản sao ngoài máy chủ; khôi phục thử hằng quý có biên bản |
| NFR09 | Bảo mật — xác thực | Mật khẩu băm, phiên an toàn, chống dò mật khẩu | Argon2id/bcrypt; chỉ HTTPS (TLS ≥ 1.2); cookie HttpOnly, Secure, SameSite; chống CSRF; khóa tạm sau 5 lần sai (cấu hình); giới hạn tần suất theo tài khoản (không chặn cả phòng máy dùng chung IP NAT); xác thực hai bước bắt buộc cho QT (US210, R2) |
| NFR10 | Bảo mật — phân quyền dữ liệu | GV chỉ thấy học phần, lớp, ngân hàng của mình và được chia sẻ; SV chỉ thấy dữ liệu của mình | Kiểm tra quyền ở máy chủ cho mọi API (vai trò + sở hữu/chia sẻ + thời hạn); có bộ kiểm thử tự động chống truy cập trái phép theo mã đối tượng (IDOR) |
| NFR11 | Bảo mật — ngân hàng và đề thi (QĐ 180 Đ5) | Câu hỏi, đề, đáp án được mã hóa khi lưu; không lộ đáp án ra trình duyệt SV | Mã hóa khi lưu, khóa quản lý tách khỏi CSDL; QT hạ tầng không đọc được nội dung qua giao diện; phản hồi API gửi SV không bao giờ chứa đáp án, luật chấm, CLO, điểm chưa công bố; tệp **bản GV** và tệp đáp án xuất ra có watermark người tải + thời điểm; bản SV để in thi mang mã kiểm soát ẩn theo lần xuất; ngoài cửa sổ sinh/xuất đề thi KTHP (nếu QT bật) thì bị chặn |
| NFR12 | Nhật ký, truy vết | Ghi lại mọi thao tác quan trọng, kể cả **xem/xuất/in** đề và đáp án, mọi thay đổi điểm | Nhật ký chỉ ghi thêm, có chuỗi băm chống sửa; ai, việc gì, đối tượng, cũ → mới, lý do, thời điểm (NTP, +07:00), IP; không ai sửa/xóa được; truy vấn 1 triệu bản ghi ≤ 3 s |
| NFR13 | Bảo vệ dữ liệu cá nhân (Luật 91/2025, NĐ 356/2025) | Thông báo xử lý dữ liệu; tối thiểu hóa; kiểm soát truy cập bài làm và dữ liệu hành vi | SV xác nhận thông báo trước khi dùng; chỉ lưu dữ liệu cần thiết; dữ liệu hành vi (IP, cờ) chỉ GV của bài xem; so sánh với nhóm chỉ khi nhóm ≥ 10 SV; truy cập dữ liệu cá nhân được ghi nhật ký; có hồ sơ đánh giá tác động trước khi vận hành |
| NFR14 | Lưu trữ (TT 08/2025) | Thời hạn lưu theo loại dữ liệu; hủy có kiểm soát | Bài làm, ảnh phiếu, nhật ký hành vi lưu đến hết khóa học; bảng điểm theo thời hạn quy định; chặn xóa trước hạn; hủy đến hạn có biên bản |
| NFR15 | **Khả năng cấu hình — không viết cứng quy định** | Mọi định mức của QĐ 180, quy chế TT 08/2021 / TT 56/2026, ngưỡng thống kê, luật chấm, làm tròn là **tham số có phiên bản** | Đổi tham số không cần sửa mã nguồn; hồ sơ lớp Trường do QT đặt, hồ sơ học phần chỉ được siết thêm; **nạp được trọn hồ sơ DBS201 (29 trường, quy tắc R01–R35) từ tệp YAML/JSON mà không sửa code** |
| NFR16 | Độ chính xác số học | Điểm tính không sai lệch do làm tròn | Lưu thập phân cố định ≥ 4 chữ số; không làm tròn trung gian; làm tròn cuối theo cấu hình; bộ kiểm thử biên (30/30 câu → 10,0) |
| NFR17 | Tái lập, kiểm chứng | Sinh đề và phân tích cho cùng kết quả khi chạy lại | Đề lưu seed, phiên bản ma trận, phiên bản thuật toán, phiên bản từng câu; báo cáo phân tích lưu phiên bản công thức và ngưỡng; công thức p, D, α, KR-20 khớp R `psych`/`CTT` hoặc Moodle với sai lệch ≤ 0,001 |
| NFR18 | Độ chính xác OMR | Không để máy tự quyết ô không chắc chắn | Ô đọc đúng ≥ 99,5% với ảnh quét 300 dpi, ≥ 98% với ảnh chụp đúng hướng dẫn; mọi ô mờ/tô kép/mã SV lạ vào hàng đợi soát tay; ảnh gốc lưu kèm mã băm |
| NFR19 | Khả chuyển dữ liệu | Nhập/xuất theo định dạng GV đang dùng và chuẩn phổ biến | Nhập Word theo ký hiệu (kiểu Trắc nghiệm 2.0), Excel, Markdown theo mẫu DBS201, JSON đề cương; xuất Word/PDF/Excel; Moodle XML/GIFT/Aiken (R3); tệp .xlsx ≤ 5 MB, nhập theo giao dịch nguyên tử |
| NFR20 | Tiếng Việt, công thức, định dạng | Hiển thị và xuất đúng tiếng Việt, công thức toán, bảng, hình | Giao diện tiếng Việt; ngày dd/mm/yyyy; dấu thập phân ","; LaTeX hiển thị bằng KaTeX, xuất Word thành công thức sửa được (OMML); ảnh ≥ 150 dpi; Word/Excel mở được bằng MS Office 2016+ và LibreOffice |
| NFR21 | Khả dụng giao diện, thiết bị | SV làm bài trên máy tính và điện thoại; GV chấm vấn đáp/rubric trên máy tính bảng | Chrome, Edge, Firefox, Safari (2 phiên bản gần nhất); Android, iOS; màn hình ≥ 360 px không cuộn ngang; hướng tới WCAG 2.1 AA; chấm trên di động chịu mất mạng ngắn |
| NFR22 | Dễ dùng cho GV | GV không chuyên CNTT tự thao tác được | GV mới hoàn thành "khai báo HP → soạn 10 câu → sinh đề → xuất Word" ≤ 60 phút với hướng dẫn trong ứng dụng; mọi lỗi soát có thông báo chỉ rõ câu/ô và cách sửa |
| NFR23 | Tệp tải lên | Kiểm soát tệp SV nộp và tệp GV nhập | Kiểm tra định dạng theo nội dung (không chỉ đuôi tệp); quét mã độc; mã băm SHA-256; tải tệp lớn tiếp tục được khi rớt mạng; hạn mức dung lượng cấu hình |
| NFR24 | Khả năng mở rộng | Thêm vai trò (Trưởng BM, P. KT&ĐBCL…) và tích hợp (hệ đào tạo, exam-core, SSO) ở giai đoạn sau không phải làm lại | Kiến trúc module hóa; phân quyền theo vai trò + phạm vi; lớp tích hợp dạng cổng/bộ chuyển đổi (adapter); mọi thực thể có thể gắn mã ngoài |
| NFR25 | Kiểm thử, bảo trì | Chất lượng mã và kiểm thử tải là cổng nghiệm thu | Kiểm thử tự động cho luật chấm, sinh đề, công thức thống kê, phân quyền; kịch bản k6 (đăng nhập → vào bài → lưu từng câu → nộp) chạy 500/1.000/2.000 người dùng ảo mỗi release, có kịch bản "ngắt mạng 5 phút" và "đóng bài 500 SV" |

*Bảng 2.10. Yêu cầu phi chức năng*

---

## 2.4. Product Backlog

### 2.4.1. Quy ước

- **User story** viết theo mẫu *"Là <vai trò>, tôi muốn <mục tiêu> để <lợi ích>"*, đạt tiêu chí INVEST; mỗi US ≤ 8 điểm, lớn hơn thì tách. Tiêu chí chấp nhận dạng *Cho – Khi – Thì* ở **Phụ lục A**.
- **Priority (MoSCoW):** *Must* — thiếu thì không dùng được hoặc bắt buộc theo QĐ 180; *Should* — quan trọng, có cách làm tạm; *Could* — nâng cao; *Won't* — không làm ở giai đoạn này (giữ để định hướng kiến trúc).
- **Points:** điểm câu chuyện theo dãy Fibonacci 1 · 2 · 3 · 5 · 8 (1 = thay đổi nhỏ trên một màn hình; 3 = quản lý một đối tượng có kiểm tra; 5 = chức năng nhiều bước hoặc nhập tệp; 8 = thuật toán hay xử lý phức tạp như sinh đề theo ma trận, nhận dạng OMR, chấm nhiều dạng câu).
- **Sprint:** 2 tuần. **Giả định vận tốc 30 điểm/sprint** (nhóm 3–4 lập trình viên). Sprint được xếp tự động: theo release → ưu tiên → epic, bảo đảm US được phụ thuộc luôn nằm ở sprint trước hoặc cùng sprint; phụ thuộc ghi *(tùy chọn)* không ràng buộc thứ tự. Khi có vận tốc thực tế, số sprint được tính lại.
- **Status:** mọi US đang ở trạng thái *Chưa làm*.
- **Nguồn** của từng US (Phụ lục A): `QĐ180 Đx`/`PLn` · `VKU` · `DBS201 §n` · `TN2.0` (HDSD Trắc nghiệm 2.0) · `KTest` · `caira` · `QĐ346` (mẫu đề cương) · `BM:<hệ thống>` (tra soát) · `TT56/2026`, `TT04/2025`, `L91/2025`, `TT08/2025` · `HT` (học thuật) · **`ĐX`** = đề xuất mới, vượt ngoài quy định hiện hành. Nguồn tra soát, DBS201 hay học thuật **không thay cho `ĐX`**: mọi yêu cầu không có trong QĐ 180, thông tư hoặc quy chế của Trường đều ghi `ĐX`.
- **Nhãn "[Từ R2]"** đặt đầu một tiêu chí chấp nhận của US thuộc R1 khi tiêu chí đó chỉ kiểm thử được sau khi chức năng liên quan ở R2 đã có.
- **Thi KTHP:** quy tắc QĐ 180 cấp đề và cấp bài chỉ áp cho bài kiểm tra thuộc thành phần đánh giá có cờ *Thi KTHP*; quy tắc cấp ngân hàng áp cho ngân hàng mục đích *Thi KTHP* (xem Phụ lục C).

| Release | Mục tiêu | Số US | Điểm | Sprint | Thời lượng ước tính |
|:--|:--|:--:|:--:|:--:|:--:|
| **R1** | GV dùng được trọn vòng cho trắc nghiệm khách quan trực tuyến và tự luận cơ bản, tuân thủ QĐ 180: học phần – CLO – lớp – lịch thi KTHP → ngân hàng (ghi nhận nghiệm thu) → soát → ma trận, sinh đề, mã đề, ngân hàng đề tự luận, xuất Word và PL3/PL4/PL5 → kiểm tra online → chấm (kể cả nhập tệp kết quả TN giấy) → bảng điểm → phân tích câu, mức đạt CLO | 117 | 472 | 1–17 | ~34 tuần |
| **R2** | Đủ các hình thức đánh giá: chấm phiếu OMR, tự luận online, chấm hai vòng, rubric (đồ án, tiểu luận, thực hành, thuyết trình), vấn đáp; câu chùm; hồ sơ nâng cao kiểu DBS201; phản biện chéo; sai đề, phúc khảo; phân tích nâng cao, PLO | 78 | 343 | 18–30 | ~26 tuần |
| **R3** | Dạng câu mở rộng, Moodle XML/GIFT/Aiken, SEB, báo cáo cải tiến học kỳ, SV xem mức đạt CLO, IRT | 9 | 42 | 31–32 | ~4 tuần |
| **Sau** | Các vai trò khác và tích hợp hệ thống (xem 2.2.4) | 12 | 0 | — | — |
| **Cộng** | | **216** | **857** | **32 sprint** | **~64 tuần** |

*Bảng 2.11. Kế hoạch phát hành*

### 2.4.2. Danh sách Epic

| Mã | Epic | Số US | Must | Should | Could | Won't | Điểm | Release |
|:--|:--|:--:|:--:|:--:|:--:|:--:|:--:|:--|
| E01 | Tài khoản, đăng nhập, quản trị tối thiểu | 19 | 14 | 5 | 0 | 0 | 62 | R1, R2 |
| E02 | Học phần và đề cương OBE | 13 | 6 | 7 | 0 | 0 | 57 | R1, R2 |
| E03 | Lớp học phần và sinh viên | 9 | 6 | 2 | 1 | 0 | 27 | R1, R2 |
| E04 | Ngân hàng câu hỏi | 26 | 12 | 12 | 2 | 0 | 122 | R1, R2, R3 |
| E05 | Hồ sơ cấu hình và bộ quy tắc soát | 19 | 16 | 3 | 0 | 0 | 89 | R1, R2 |
| E06 | Ma trận đề và sinh đề | 26 | 19 | 7 | 0 | 0 | 112 | R1, R2 |
| E07 | Rubric và bài đánh giá theo rubric | 10 | 6 | 4 | 0 | 0 | 39 | R2 |
| E08 | Tổ chức bài kiểm tra | 17 | 12 | 3 | 2 | 0 | 64 | R1, R2, R3 |
| E09 | Làm bài trực tuyến và giám sát | 18 | 13 | 4 | 1 | 0 | 76 | R1, R2, R3 |
| E10 | Chấm và điểm | 28 | 17 | 10 | 1 | 0 | 125 | R1, R2, R3 |
| E11 | Phân tích và báo cáo | 19 | 5 | 11 | 3 | 0 | 84 | R1, R2, R3 |
| E12 | Phát triển sau (Won't lần này) | 12 | 0 | 0 | 0 | 12 | 0 | Sau |
| | **Cộng** | **216** | **126** | **68** | **10** | **12** | **857** | |

*Bảng 2.12. Danh sách Epic*

### 2.4.3. Product Backlog đầy đủ

Backlog sắp theo release → sprint. Chi tiết từng US (actor, nguồn, phụ thuộc, tiêu chí chấp nhận) ở **Phụ lục A**.

#### Release 1 — MVP

| ID | User Story | Priority | Points | Sprint | Status |
|:--:|:--|:--:|:--:|:--:|:--:|
| US001 | Là giảng viên, sinh viên hoặc quản trị hệ thống, tôi muốn đăng nhập bằng tên đăng nhập và mật khẩu và được đưa tới đúng không gian làm việc theo vai trò để chỉ dùng những chức năng mình được phân quyền. | Must | 3 | 1 | Chưa làm |
| US002 | Là quản trị hệ thống, tôi muốn tài khoản tự khóa tạm sau nhiều lần đăng nhập sai liên tiếp và tôi mở khóa được để ngăn dò mật khẩu vào ngân hàng câu hỏi và điểm. | Must | 2 | 1 | Chưa làm |
| US003 | Là giảng viên hoặc sinh viên, tôi muốn xem, cập nhật hồ sơ cá nhân trong phạm vi cho phép và đổi mật khẩu để thông tin liên hệ chính xác và tài khoản an toàn. | Must | 2 | 1 | Chưa làm |
| US004 | Là quản trị hệ thống, tôi muốn soạn và phát hành thông báo xử lý dữ liệu cá nhân theo phiên bản và theo dõi tỷ lệ xác nhận để Trường có bằng chứng đã thông báo đúng Luật 91/2025. | Must | 2 | 1 | Chưa làm |
| US005 | Là sinh viên, tôi muốn đọc và xác nhận thông báo xử lý dữ liệu cá nhân trước khi dùng hệ thống để biết dữ liệu nào của tôi được thu thập, dùng vào việc gì, lưu bao lâu và tôi có quyền gì. | Must | 3 | 1 | Chưa làm |
| US006 | Là quản trị hệ thống, tôi muốn quản lý danh mục khoa/bộ môn và năm học/học kỳ để học phần, lớp và giảng viên được gắn vào đúng đơn vị và thời gian. | Must | 3 | 1 | Chưa làm |
| US007 | Là giảng viên, tôi muốn chỉ tôi và người tôi chia sẻ mới thấy được học phần, lớp và dữ liệu thi của tôi để ngân hàng câu hỏi và đề thi không bị lộ. | Must | 5 | 1 | Chưa làm |
| US008 | Là giảng viên, tôi muốn khai báo học phần (mã, tên, số tín chỉ, phân bổ tiết, khoa/bộ môn, hình thức thi) để làm gốc cho đề cương, ngân hàng câu hỏi và lớp học phần. | Must | 3 | 1 | Chưa làm |
| US010 | Là giảng viên, tôi muốn quản lý các phiên bản đề cương của học phần theo năm học/khóa áp dụng để thay đổi đề cương không làm hỏng dữ liệu các lớp đã dạy. | Must | 5 | 1 | Chưa làm |
| US011 | Là giảng viên, tôi muốn chia sẻ học phần với giảng viên đồng giảng theo vai trò và thời hạn để cùng xây dựng đề cương, ngân hàng và tổ chức lớp mà vẫn kiểm soát quyền truy cập. | Must | 5 | 2 | Chưa làm |
| US012 | Là giảng viên, tôi muốn tạo lớp học phần gắn học phần, phiên bản đề cương, học kỳ và giảng viên đồng giảng để tổ chức đánh giá và quản lý điểm theo từng lớp. | Must | 3 | 2 | Chưa làm |
| US013 | Là giảng viên, tôi muốn nhập danh sách sinh viên từ Excel, được kiểm tra trùng/sai định dạng và tự tạo tài khoản cho sinh viên mới để lớp sẵn sàng làm bài mà không nhập tay từng người. | Must | 5 | 2 | Chưa làm |
| US014 | Là sinh viên, tôi muốn kích hoạt tài khoản được tạo từ danh sách lớp bằng mã SV và mật khẩu kích hoạt, rồi bắt buộc đổi mật khẩu ngay lần đầu để tài khoản chỉ mình tôi sử dụng. | Must | 3 | 2 | Chưa làm |
| US015 | Là quản trị hệ thống, tôi muốn tạo, nhập hàng loạt, khóa/mở khóa tài khoản giảng viên (kể cả thỉnh giảng có thời hạn) để chỉ người có trách nhiệm mới truy cập hệ thống. | Must | 5 | 2 | Chưa làm |
| US016 | Là quản trị hệ thống, tôi muốn đặt giá trị mặc định và cờ khóa của hồ sơ cấu hình lớp Trường theo QĐ 180, có lưu phiên bản, để mọi học phần kế thừa cùng một chuẩn và chỉ QT được thay đổi. | Must | 5 | 2 | Chưa làm |
| US017 | Là quản trị hệ thống, tôi muốn xem, lọc và xuất nhật ký hệ thống (ai, làm gì, trên đối tượng nào, khi nào, từ đâu) gồm cả việc xem/xuất/in đề và đáp án để truy vết khi có sai sót hoặc nghi lộ đề. | Must | 5 | 3 | Chưa làm |
| US018 | Là quản trị hệ thống, tôi muốn sao lưu tự động có mã hóa và khôi phục được khi sự cố để không mất ngân hàng câu hỏi, bài làm và điểm. | Must | 5 | 3 | Chưa làm |
| US204 | Là quản trị hệ thống, tôi muốn quản lý thư viện mẫu xuất (.docx/.xlsx) có trường giữ chỗ — PL1–PL13, đề bản SV/bản GV, phiếu chấm rubric, bảng điểm theo mẫu P. Đào tạo, biên bản điều chỉnh điểm, biên bản vi phạm, báo cáo cải tiến — theo phiên bản, để mọi tệp xuất đúng mẫu Trường mà không sửa code. | Must | 3 | 3 | Chưa làm |
| US019 | Là giảng viên, tôi muốn khai báo CLO (mã, nội dung, miền, mức Bloom, CLO cốt lõi) và ngưỡng đạt CLO để mọi câu hỏi, thành phần đánh giá và báo cáo đều neo vào chuẩn đầu ra. | Must | 3 | 3 | Chưa làm |
| US020 | Là giảng viên, tôi muốn xây cây phần–chương–mục có số tiết, tuần dạy và CLO dạy để ngân hàng câu hỏi phân nhóm theo chương và ma trận đề khớp thời lượng giảng dạy. | Must | 5 | 3 | Chưa làm |
| US021 | Là giảng viên, tôi muốn khai báo các thành phần đánh giá (tên, hình thức, trọng số, phân bổ CLO, tuần, phạm vi nội dung, cờ Thi KTHP) để hệ thống biết bài kiểm tra nào đo CLO nào, bài nào chịu quy tắc thi KTHP của QĐ 180 và tính được điểm học phần. | Must | 5 | 3 | Chưa làm |
| US205 | Là giảng viên, tôi muốn khai lịch thi KTHP (ngày, ca, hình thức) do P. KT&ĐBCL công bố cho lớp học phần của tôi mà không phải tạo bài kiểm tra, để hệ thống tính hạn đóng băng 30 ngày và mốc 3 tuần theo QĐ 180. | Must | 2 | 3 | Chưa làm |
| US046 | Là giảng viên, tôi muốn hệ thống đóng băng việc thêm/sửa/duyệt câu của ngân hàng thi KTHP từ 30 ngày trước ngày thi (chỉ cho sửa sai sót có lý do), để tuân thủ hạn chỉnh sửa của QĐ 180 và giữ ngân hàng ổn định khi ra đề. | Must | 5 | 4 | Chưa làm |
| US044 | Là giảng viên, tôi muốn tạo một bài kiểm tra cho một hoặc nhiều lớp học phần, gắn với một thành phần đánh giá và chọn kênh làm bài (online, giấy, vấn đáp) để tổ chức đánh giá đúng đề cương và đưa điểm về đúng cột điểm. | Must | 5 | 4 | Chưa làm |
| US027 | Là quản trị hệ thống, tôi muốn bộ quy tắc soát dựng sẵn của lớp Trường được sinh từ các tham số QĐ 180, đặt được mức, thông điệp, phạm vi áp dụng theo mục đích ngân hàng và xem trước tác động trước khi áp dụng, để mọi ngân hàng được soát thống nhất mà thay đổi quy tắc không gây bất ngờ cho giảng viên. | Must | 5 | 4 | Chưa làm |
| US028 | Là giảng viên, tôi muốn tạo hồ sơ cấu hình cho học phần kế thừa lớp Trường, chỉ được siết thêm, khai cấu trúc đề của bộ môn và xem giá trị hiệu lực kèm lớp nguồn, để tùy biến theo đề cương mà vẫn đúng QĐ 180. | Must | 5 | 4 | Chưa làm |
| US029 | Là giảng viên, tôi muốn gắn cho mỗi câu các siêu dữ liệu tối thiểu theo QĐ 180 (HP, phần/chương, độ khó 4 mức M1–M4, đáp án, điểm, thời gian trả lời) cùng CLO, Bloom, mục, MA_ND, giải thích, phân tích nhiễu và nguồn, để lọc, lập ma trận và đo mức đạt CLO. | Must | 5 | 4 | Chưa làm |
| US041 | Là giảng viên, tôi muốn tạo ma trận đề cho một thành phần đánh giá bằng cách chọn các chiều (CLO, chương, độ khó, Bloom, loại câu, thuộc tính mở rộng như KHOI) và khai số câu, điểm cho từng ô để đề nào sinh ra cũng bám đúng cấu trúc và CĐR của đề cương | Must | 5 | 4 | Chưa làm |
| US047 | Là giảng viên, tôi muốn hệ thống kiểm tra ma trận theo QĐ 180 và hồ sơ HP (số câu, tổng điểm, cơ cấu độ khó so với cấu trúc đề của bộ môn, độ phủ CLO) để phát hiện sai cấu trúc trước khi sinh đề | Must | 3 | 5 | Chưa làm |
| US049 | Là giảng viên, tôi muốn khai các ràng buộc cơ bản cấp đề (ngân sách thời gian, cân bằng vị trí đáp án, loại câu đã dùng k kỳ gần nhất, KHONG_CHUNG_VOI) để đề sinh ra làm kịp giờ và không lộ, không lặp | Must | 3 | 5 | Chưa làm |
| US025 | Là giảng viên, tôi muốn tạo ngân hàng câu hỏi cho học phần của mình theo loại (trắc nghiệm / tự luận / vấn đáp) và mục đích sử dụng (Thi KTHP / Kiểm tra thành phần / Luyện tập) khớp với thành phần đánh giá, kế thừa cây phần–chương–mục của đề cương, để câu hỏi được phân nhóm đúng nội dung đã dạy ngay từ đầu. | Must | 3 | 5 | Chưa làm |
| US026 | Là giảng viên, tôi muốn trình soạn thảo hỗ trợ công thức LaTeX, chèn ảnh, bảng và xem trước đúng như sinh viên sẽ thấy, để soạn câu cho mọi học phần mà không phải chụp ảnh công thức. | Must | 5 | 5 | Chưa làm |
| US030 | Là giảng viên, tôi muốn soạn câu trắc nghiệm một đáp án đúng với ≥ 4 phương án và cờ "không đảo phương án", để câu đúng chuẩn QĐ 180 và các phương án có thứ tự tự nhiên không bị trộn sai nghĩa. | Must | 5 | 5 | Chưa làm |
| US032 | Là giảng viên, tôi muốn soạn câu tự luận và câu vấn đáp kèm đáp án chia ý, mỗi ý có điểm (ý nhỏ nhất 0,1), cùng gợi ý trả lời và thang điểm cho câu vấn đáp, để chấm thống nhất và xuất được PL3/PL4. | Must | 5 | 5 | Chưa làm |
| US034 | Là giảng viên, tôi muốn mỗi lần sửa nội dung câu tạo một phiên bản mới, còn đề đã dùng giữ nguyên phiên bản cũ, để việc sửa câu không làm sai lệch đề, bài làm và thống kê của các kỳ trước. | Must | 5 | 5 | Chưa làm |
| US146 | Là giảng viên, tôi muốn đính kèm biên bản phản biện/nghiệm thu/duyệt đã ký (bản scan PL6, PL7, PL9) và ghi nhận kết luận cho từng câu, đề hoặc ma trận, để trạng thái câu/đề phản ánh kết quả duyệt ngoài hệ thống và có minh chứng khi kiểm định. | Must | 3 | 6 | Chưa làm |
| US035 | Là giảng viên, tôi muốn quản lý trạng thái câu theo vòng đời Nháp / Chờ phản biện / Cần sửa / Đã duyệt / Tạm khóa / Loại bỏ, với cờ "Đang dùng" do hệ thống suy ra, để chỉ câu đã duyệt mới được rút vào đề và câu hỏng được rút khỏi lưu hành mà không mất lịch sử. | Must | 5 | 6 | Chưa làm |
| US050 | Là giảng viên, tôi muốn kiểm tra khả thi ma trận với ngân hàng hiện có để biết ô nào thiếu câu và sinh được tối đa bao nhiêu đề gốc không trùng câu | Must | 3 | 6 | Chưa làm |
| US051 | Là giảng viên, tôi muốn sinh tự động một đề theo ma trận với seed ngẫu nhiên để có đề đúng cấu trúc trong vài giây và tái lập được khi cần giải trình | Must | 8 | 6 | Chưa làm |
| US055 | Là giảng viên, tôi muốn sinh ≥2 mã đề bằng cách trộn câu trong từng phần/khối và trộn phương án (trừ câu không đảo phương án) kèm đáp án theo mã để chống chép bài mà vẫn chấm đúng | Must | 8 | 6 | Chưa làm |
| US054 | Là giảng viên, tôi muốn chạy bộ soát đề (quy tắc QĐ 180 và R22–R29 kiểu DBS201) trước khi chốt để không phát hành đề sai cấu trúc | Must | 5 | 7 | Chưa làm |
| US062 | Là giảng viên, tôi muốn chốt đề, khóa đề đã phát hành/đã dùng và tự ghi kỳ đã dùng vào từng câu để đề không bị sửa sau khi phát hành và lần ra đề sau tránh được câu vừa dùng | Must | 5 | 7 | Chưa làm |
| US063 | Là giảng viên, tôi muốn chọn bộ mã đề đã sinh cho bài kiểm tra và phân mã đề cho sinh viên để giảm khả năng trao đổi bài mà vẫn bảo đảm mọi sinh viên làm các đề tương đương. | Must | 3 | 7 | Chưa làm |
| US057 | Là giảng viên, tôi muốn tạo đề tự luận có ≥2 câu, ý–điểm tổng 10, thời lượng theo số tín chỉ và chế độ tài liệu để đề TL đúng QĐ 180 ngay từ đầu | Must | 5 | 7 | Chưa làm |
| US085 | Là giảng viên, tôi muốn nhập điểm bài tự luận làm trên giấy theo từng câu/ý (nhập tay hoặc Excel) để có điểm tổng chính xác và dữ liệu từng câu cho phân tích và đo CLO. | Must | 5 | 7 | Chưa làm |
| US206 | Là giảng viên, tôi muốn có trang chủ tối thiểu liệt kê học phần, lớp học phần, bài kiểm tra sắp tới và việc cần làm (chưa chấm, sắp đóng băng, chưa chọn đề) để ngay sau khi đăng nhập biết việc nào cần xử lý trước. | Must | 2 | 7 | Chưa làm |
| US022 | Là giảng viên, tôi muốn thêm hoặc rút từng sinh viên khỏi lớp mà không làm mất bài làm/điểm đã có để danh sách lớp luôn đúng thực tế. | Must | 3 | 7 | Chưa làm |
| US023 | Là giảng viên, tôi muốn phát phiếu tài khoản, gửi email kích hoạt và đặt lại mật khẩu/mở khóa cho sinh viên lớp mình để sinh viên vào được hệ thống trước giờ kiểm tra. | Must | 3 | 8 | Chưa làm |
| US024 | Là sinh viên, tôi muốn xem các lớp học phần của mình cùng CLO và kế hoạch đánh giá để biết mình sẽ được đánh giá thế nào. | Must | 2 | 8 | Chưa làm |
| US031 | Là giảng viên, tôi muốn soạn câu nhiều đáp án đúng và câu đúng/sai nhiều ý (kiểu phiếu Bộ GD&ĐT 2025) với luật chấm từng phần khai trên câu, để đo nhiều khía cạnh trong một câu và dùng cho kiểm tra thường xuyên. | Must | 5 | 8 | Chưa làm |
| US033 | Là giảng viên, tôi muốn mỗi câu có mã hiển thị bất biến sinh theo mẫu của hồ sơ học phần và không bao giờ bị tái dùng, để mã trên đề, phiếu đáp án và bảng thống kê luôn trỏ đúng một câu. | Must | 3 | 8 | Chưa làm |
| US036 | Là giảng viên, tôi muốn tìm kiếm toàn văn và lọc câu theo mọi thuộc tính (kể cả thuộc tính mở rộng), lưu bộ lọc và thao tác hàng loạt trên kết quả, để quản lý ngân hàng hàng trăm câu nhanh chóng. | Must | 5 | 8 | Chưa làm |
| US037 | Là giảng viên, tôi muốn hệ thống soát tự động một câu khi lưu và soát toàn ngân hàng khi tôi yêu cầu, trả về báo cáo lỗi có liên kết tới từng câu, để sửa lỗi trước khi duyệt và trước mỗi kỳ ra đề. | Must | 5 | 8 | Chưa làm |
| US038 | Là giảng viên, tôi muốn nhập câu hỏi từ Excel theo mẫu tải về (dạng rút gọn kiểu KTest hoặc đủ cột), xem trước và nhận báo cáo lỗi từng dòng trước khi lưu, để chuyển nhanh ngân hàng sẵn có vào hệ thống. | Must | 5 | 8 | Chưa làm |
| US039 | Là giảng viên, tôi muốn nhập câu hỏi từ Word soạn theo ký hiệu (tô đỏ đáp án đúng, gạch chân không đảo, `[<#>]` câu cha, mức độ `[D]`/`[TB]`/`[K]`) có giữ ảnh và công thức, để tái dùng các bộ câu đã soạn cho Trắc nghiệm 2.0. | Must | 8 | 9 | Chưa làm |
| US040 | Là giảng viên, tôi muốn hệ thống chặn chuyển câu sang "Đã duyệt" khi còn lỗi mức Chặn và yêu cầu ghi lý do khi bỏ qua cảnh báo, để không câu lỗi nào lọt vào đề. | Must | 3 | 9 | Chưa làm |
| US042 | Là giảng viên, tôi muốn xem bảng tiến độ lấp ngân hàng so với định mức QĐ 180 và với số câu cần cho mỗi ô ma trận × n đề gốc không trùng câu, để biết còn thiếu bao nhiêu câu ở đâu và ngân hàng đủ cho tối đa mấy đề gốc không trùng câu. | Must | 5 | 9 | Chưa làm |
| US150 | Là giảng viên, tôi muốn lưu mỗi đề tự luận đã chốt vào ngân hàng đề của học phần và theo dõi số đề so với định mức 5 đề/tín chỉ để đáp ứng QĐ 180 Đ3.2a và xuất được PL3/PL4 theo từng "Đề số" | Must | 3 | 9 | Chưa làm |
| US043 | Là giảng viên, tôi muốn xuất PL3, PL4, PL5 ra Word đúng mẫu QĐ 180 từ dữ liệu ngân hàng, để nộp hồ sơ ngân hàng mà không phải chép tay. | Must | 5 | 9 | Chưa làm |
| US048 | Là giảng viên, tôi muốn ma trận có phiên bản, trạng thái và sao chép được sang kỳ sau để sửa ma trận không làm hỏng các đề đã sinh | Must | 3 | 9 | Chưa làm |
| US052 | Là giảng viên, tôi muốn sinh nhiều đề cùng lúc với tỷ lệ không trùng tối thiểu giữa từng cặp đề để có đề chính thức, đề dự bị và ngân hàng đề mà vẫn kiểm soát lặp câu | Must | 5 | 10 | Chưa làm |
| US053 | Là giảng viên, tôi muốn lập đề thủ công bằng cách chọn câu từ ngân hàng với lưới ma trận đối chiếu trực tiếp để chủ động chọn câu mà vẫn biết đề đã khớp ma trận chưa | Must | 5 | 10 | Chưa làm |
| US056 | Là giảng viên, tôi muốn hệ thống tự sinh bảng "đề đáp ứng CLO" 7 cột để chứng minh đề đo đúng CLO/PLO khi kiểm định mà không phải lập tay | Must | 3 | 10 | Chưa làm |
| US058 | Là giảng viên, tôi muốn chọn 1 đề chính thức và 1 đề dự bị cho mỗi lớp HP (hoặc nhóm lớp thi cùng giờ) của bài kiểm tra do tôi tự tổ chức, và ghi nhận kết quả chọn đề của P. KT&ĐBCL đối với thi KTHP, để có phương án thay thế khi sự cố và đúng QĐ 180 Đ5 | Must | 3 | 10 | Chưa làm |
| US059 | Là giảng viên, tôi muốn xem trước đề như SV thấy và xuất bản SV ra Word/PDF theo mẫu trường để in thi hoặc kiểm tra hiển thị trước khi phát hành | Must | 5 | 10 | Chưa làm |
| US060 | Là giảng viên, tôi muốn xuất bản GV có CLO, đáp án, thang điểm/hướng dẫn chấm và bảng 7 cột để lưu hồ sơ đề và làm căn cứ chấm | Must | 3 | 10 | Chưa làm |
| US061 | Là giảng viên, tôi muốn xuất phiếu đáp án theo mã đề (tách điểm theo phần) để chấm giấy nhanh, không nhầm mã đề | Must | 3 | 10 | Chưa làm |
| US045 | Là giảng viên, tôi muốn đặt thời điểm mở–đóng, thời lượng, thời gian ân hạn, số lần làm và cách lấy điểm khi làm nhiều lần để bài kiểm tra diễn ra đúng kế hoạch và điểm được tính nhất quán. | Must | 3 | 10 | Chưa làm |
| US064 | Là giảng viên, tôi muốn đặt mật khẩu vào bài, giới hạn dải IP phòng máy và chọn chế độ khóa lượt làm theo máy hoặc theo phiên để chỉ sinh viên có mặt đúng phòng mới vào được bài và không ai làm hộ từ máy khác. | Must | 3 | 11 | Chưa làm |
| US065 | Là giảng viên, tôi muốn cấu hình cách trình bày bài làm (số câu mỗi trang, cho quay lại câu trước, trộn câu và phương án, được dùng tài liệu, các cờ giám sát) để bài kiểm tra phù hợp mục tiêu đánh giá và điều kiện tổ chức. | Must | 3 | 11 | Chưa làm |
| US066 | Là giảng viên, tôi muốn đặt chế độ công bố điểm (Tự động khi nộp, Tự động khi đóng bài, Thủ công) và mức xem lại bài làm, đáp án mặc định cho bài kiểm tra để sinh viên biết kết quả đúng lúc mà không làm lộ câu hỏi ngân hàng. | Must | 2 | 11 | Chưa làm |
| US067 | Là giảng viên, tôi muốn gắn đề dự bị cho bài kiểm tra và kích hoạt nhanh khi đề chính thức bị lỗi hoặc lộ để xử lý sự cố theo QĐ 180 mà không phải hủy cả buổi kiểm tra. | Must | 5 | 11 | Chưa làm |
| US068 | Là giảng viên, tôi muốn hệ thống kiểm tra danh mục sẵn sàng trước khi mở bài và khóa các cấu hình trọng yếu khi đã có lượt làm để không mở một bài thiếu đề, thiếu đáp án hoặc bị đổi luật giữa chừng. | Must | 5 | 11 | Chưa làm |
| US069 | Là sinh viên, tôi muốn nhận thông báo và xem lịch các bài kiểm tra của mình (thời gian, kênh, phòng, số báo danh, ca vấn đáp, được dùng tài liệu) để chuẩn bị và có mặt đúng giờ, đúng chỗ. | Must | 3 | 11 | Chưa làm |
| US070 | Là sinh viên, tôi muốn xem danh sách bài kiểm tra online của mình cùng trạng thái và số lần còn lại để biết bài nào đang mở và vào làm đúng lúc. | Must | 2 | 11 | Chưa làm |
| US071 | Là sinh viên, tôi muốn vào bài qua các bước kiểm tra (thời gian, mật khẩu, IP, số lần) và đọc hướng dẫn, xác nhận quy định trước khi bắt đầu để biết rõ luật làm bài và đồng hồ chỉ chạy khi tôi thật sự bắt đầu. | Must | 5 | 11 | Chưa làm |
| US072 | Là sinh viên, tôi muốn trả lời các dạng câu trắc nghiệm (một đáp án, nhiều đáp án, đúng/sai nhiều ý, trả lời ngắn, câu chùm) với công thức, hình ảnh hiển thị rõ trên máy tính và điện thoại để làm bài chính xác, không bị lỗi hiển thị. | Must | 5 | 12 | Chưa làm |
| US073 | Là sinh viên, tôi muốn có bảng điều hướng câu hỏi, đánh dấu câu cần xem lại và lọc câu chưa làm để quản lý thời gian và không bỏ sót câu. | Must | 3 | 12 | Chưa làm |
| US074 | Là sinh viên, tôi muốn mọi đáp án được tự lưu ngay lên máy chủ và lưu dự phòng trên máy, tự gửi lại khi mạng chập chờn, kèm trạng thái lưu rõ ràng để yên tâm không mất bài. | Must | 8 | 12 | Chưa làm |
| US075 | Là sinh viên, tôi muốn thấy thời gian còn lại tính theo máy chủ và được cảnh báo khi còn 5 phút, 1 phút để phân bổ thời gian và không bị thiệt do đồng hồ máy tính sai. | Must | 3 | 12 | Chưa làm |
| US076 | Là sinh viên, tôi muốn bài được tự nộp khi hết giờ, kể cả khi máy tôi mất mạng hoặc tắt, với các đáp án tới trong thời gian ân hạn vẫn được nhận để không bị mất bài vì sự cố kỹ thuật. | Must | 5 | 12 | Chưa làm |
| US083 | Là giảng viên, tôi muốn hệ thống tự chấm câu một đáp án, nhiều đáp án (đúng hết mới có điểm hoặc chấm từng phần) và đúng/sai nhiều ý (thang 0,1/0,25/0,5/1 cấu hình được) để có điểm ngay sau khi sinh viên nộp bài mà không phải chấm tay. | Must | 8 | 13 | Chưa làm |
| US077 | Là sinh viên, tôi muốn nộp bài khi làm xong, được nhắc các câu chưa làm, đang đánh dấu và nhận biên nhận nộp bài để chắc chắn bài đã được ghi nhận đầy đủ. | Must | 3 | 13 | Chưa làm |
| US078 | Là giảng viên, tôi muốn theo dõi thời gian thực trạng thái từng sinh viên (chưa vào, đang làm, mất kết nối, đã nộp), số câu đã làm và thời gian còn lại để phát hiện và xử lý sự cố kịp thời. | Must | 5 | 13 | Chưa làm |
| US079 | Là giảng viên, tôi muốn hệ thống tự chặn đăng nhập vào lượt làm từ máy/phiên khác và cho tôi mở khóa khi sinh viên thật sự phải đổi máy để ngăn làm bài hộ mà vẫn xử lý được sự cố máy hỏng. | Must | 3 | 13 | Chưa làm |
| US080 | Là sinh viên, tôi muốn tiếp tục đúng bài đang làm sau khi rớt mạng, tải lại trang hoặc phải đổi sang máy khác để không mất các câu đã lưu và không phải làm lại từ đầu. | Must | 5 | 13 | Chưa làm |
| US081 | Là giảng viên, tôi muốn dữ liệu đề gửi xuống trình duyệt sinh viên không chứa đáp án, giải thích hay thông tin nội bộ của câu hỏi để sinh viên không thể xem đáp án bằng công cụ của trình duyệt và ngân hàng câu hỏi không bị lộ. | Must | 3 | 13 | Chưa làm |
| US082 | Là giảng viên, tôi muốn ép nộp bài của một hoặc nhiều sinh viên, đánh dấu vắng và đóng bài kiểm tra để kết thúc buổi kiểm tra đúng quy định và có số liệu dự/vắng chính xác. | Must | 5 | 14 | Chưa làm |
| US084 | Là giảng viên, tôi muốn điểm trắc nghiệm được chấm trên thang 100 rồi quy đổi sang thang 10 với quy tắc làm tròn cấu hình được để đúng QĐ 180 và khớp quy chế đào tạo. | Must | 3 | 14 | Chưa làm |
| US109 | Là giảng viên, tôi muốn chấm lại toàn bộ bài khi tôi đổi luật chấm hoặc đáp án, hoặc cho điểm tối đa mọi sinh viên ở một câu sai, có xem trước điểm cũ/mới, để sửa sai sót mà không phải chấm từng bài. | Must | 3 | 14 | Chưa làm |
| US110 | Là giảng viên, tôi muốn nhập tệp phương án sinh viên đã chọn của bài trắc nghiệm giấy (xuất từ máy chấm khác) để hệ thống chấm theo đáp án mã đề và phân tích câu hỏi khi chưa dùng OMR tích hợp. | Must | 3 | 14 | Chưa làm |
| US086 | Là giảng viên, tôi muốn công bố điểm từng bài kiểm tra — thủ công hoặc tự động theo chế độ công bố đã đặt — với phạm vi hiển thị do tôi chọn (điểm, bài làm, đáp án, nhận xét) để sinh viên biết kết quả đúng lúc và đúng chính sách. | Must | 3 | 14 | Chưa làm |
| US087 | Là sinh viên, tôi muốn xem điểm, bài làm, đáp án và nhận xét của các bài kiểm tra đã công bố (trong phạm vi giảng viên cho phép) để biết mình sai ở đâu. | Must | 3 | 14 | Chưa làm |
| US088 | Là giảng viên, tôi muốn nhập điểm cho các thành phần đánh giá không làm trên hệ thống (nhập tay hoặc Excel) để bảng điểm học phần có đủ mọi thành phần. | Must | 3 | 14 | Chưa làm |
| US089 | Là giảng viên, tôi muốn bảng điểm học phần tự tính theo trọng số thành phần của đề cương, làm tròn theo cấu hình, cảnh báo thiếu điểm và tách điểm theo phần/khối khi hồ sơ học phần yêu cầu để có điểm học phần chính xác. | Must | 5 | 14 | Chưa làm |
| US090 | Là giảng viên, tôi muốn khóa bảng điểm và chỉ mở khóa khi ghi lý do để điểm đã chốt không bị sửa ngoài ý muốn và mọi thay đổi sau đó đều có vết. | Must | 3 | 15 | Chưa làm |
| US091 | Là giảng viên, tôi muốn xuất bảng điểm ra Excel theo mẫu của Phòng Đào tạo để nộp mà không phải nhập lại. | Must | 3 | 15 | Chưa làm |
| US094 | Là quản trị hệ thống, tôi muốn đặt ngưỡng phân loại p, D, r_pb, α và cỡ mẫu tối thiểu mặc định toàn trường (theo VKU) để mọi báo cáo dùng chung chuẩn và cảnh báo khi mẫu nhỏ. | Must | 3 | 15 | Chưa làm |
| US092 | Là giảng viên, tôi muốn xem phổ điểm, trung bình, trung vị, độ lệch chuẩn và tỷ lệ theo khoảng điểm của một bài kiểm tra để đánh giá tổng quát kết quả và độ phù hợp của đề. | Must | 5 | 15 | Chưa làm |
| US093 | Là giảng viên, tôi muốn xem độ khó p, độ phân biệt D (27% nhóm trên/dưới), hệ số point-biserial và thời gian làm từng câu trắc nghiệm để nhận ra câu tốt và câu cần sửa. | Must | 5 | 15 | Chưa làm |
| US095 | Là giảng viên, tôi muốn xem mức đạt từng CLO của mỗi sinh viên, gộp từ các câu/ý/tiêu chí gắn CLO của nhiều thành phần theo trọng số, để biết sinh viên nào chưa đạt chuẩn đầu ra nào. | Must | 5 | 15 | Chưa làm |
| US096 | Là giảng viên, tôi muốn xem tỷ lệ sinh viên đạt ngưỡng của từng CLO so với chỉ tiêu và cảnh báo CLO chưa được đo đủ để kết luận lớp đạt CLO hay không. | Must | 5 | 15 | Chưa làm |
| US097 | Là giảng viên hoặc sinh viên, tôi muốn tự đặt lại mật khẩu qua liên kết gửi tới email đăng ký để lấy lại quyền truy cập mà không phải chờ người khác. | Should | 3 | 16 | Chưa làm |
| US009 | Là quản trị hệ thống, tôi muốn khai báo khóa tuyển và gán cho mỗi khóa một bộ quy chế đánh giá học phần (TT 08/2021 hoặc TT 56/2026) với tham số sửa được để hệ thống cảnh báo đề cương theo đúng quy chế của từng khóa. | Should | 3 | 16 | Chưa làm |
| US207 | Là giảng viên chủ học phần, tôi muốn xem và xuất nhật ký xem/xuất/in đề và ngân hàng câu hỏi của học phần mình để truy vết khi nghi lộ đề (QĐ 180 Đ6d). | Should | 2 | 16 | Chưa làm |
| US098 | Là quản trị hệ thống, tôi muốn quản lý danh mục phòng máy/phòng thi (tên, tòa nhà, sức chứa, số máy, dải IP) để giảng viên chọn phòng và giới hạn IP khi tổ chức bài kiểm tra mà không phải tự nhập dải IP. | Should | 3 | 16 | Chưa làm |
| US099 | Là giảng viên, tôi muốn chọn hoặc nhập PLO/PI của chương trình đào tạo và lập ma trận CLO–PLO (mức I/R/M/A) để tổng hợp được mức đóng góp của học phần vào PLO. | Should | 5 | 16 | Chưa làm |
| US100 | Là giảng viên, tôi muốn hệ thống tự soát tính nhất quán của đề cương (phủ CLO, CLO mồ côi, tổng tiết, kiểm tra thứ chưa dạy) để phát hiện lỗi constructive alignment trước khi dùng đề cương. | Should | 5 | 16 | Chưa làm |
| US101 | Là giảng viên, tôi muốn nhận cảnh báo khi kế hoạch đánh giá không khớp quy chế của khóa (số thành phần, tỷ trọng cuối kỳ, tỷ trọng trực tuyến) để kịp điều chỉnh đề cương trước khi dạy. | Should | 3 | 16 | Chưa làm |
| US102 | Là giảng viên, tôi muốn nhập đề cương từ tệp JSON theo lược đồ đề cương mẫu Trường để dùng lại ngay đề cương đã soạn và soát bằng công cụ đề cương. | Should | 5 | 16 | Chưa làm |
| US103 | Là giảng viên, tôi muốn xuất ngân hàng (hoặc tập câu đã lọc) ra Excel theo bố cục cột chuẩn và ra Word, để lưu trữ, rà soát ngoài hệ thống và nộp bản cứng. | Should | 5 | 17 | Chưa làm |
| US104 | Là giảng viên, tôi muốn hệ thống gợi ý phân bổ số câu theo tỷ lệ số tiết của chương và trọng số CLO để đề phản ánh đúng thời lượng đã dạy mà không phải tính tay | Should | 3 | 17 | Chưa làm |
| US105 | Là giảng viên, tôi muốn thay một câu trong đề bằng câu khác cùng ô và ghim các câu muốn giữ để tinh chỉnh đề mà không phá ma trận và ràng buộc | Should | 3 | 17 | Chưa làm |
| US106 | Là giảng viên, tôi muốn được cảnh báo khi tổng trọng số đánh giá trực tuyến của học phần vượt ngưỡng hoặc bài trực tuyến chưa có biện pháp xác thực danh tính để tuân thủ TT 56/2026. | Should | 2 | 17 | Chưa làm |
| US107 | Là giảng viên, tôi muốn gia hạn thời gian, mở lại lượt làm hoặc nộp hộ cho sinh viên gặp sự cố, với lý do bắt buộc và nhật ký đầy đủ để xử lý công bằng các tình huống mất điện, hỏng máy mà vẫn minh bạch khi bị hỏi lại. | Should | 5 | 17 | Chưa làm |
| US108 | Là giảng viên, tôi muốn hệ thống tự ghi nhận các hành vi bất thường (rời tab, thoát toàn màn hình, đổi IP, nhiều phiên, dán nội dung) thành cờ cảnh báo trên bảng theo dõi để tôi xem xét và tự quyết định, không để phần mềm tự xử lý sinh viên. | Should | 5 | 17 | Chưa làm |
| US111 | Là giảng viên, tôi muốn ghi độ khó thực nghiệm, độ phân biệt và cỡ mẫu vào từng câu hỏi sau khi tôi xác nhận để ngân hàng tích lũy số liệu qua các kỳ. | Should | 3 | 17 | Chưa làm |

*Bảng 2.13. Product Backlog — Release 1 — MVP*

#### Release 2 — Mở rộng hình thức đánh giá

| ID | User Story | Priority | Points | Sprint | Status |
|:--:|:--|:--:|:--:|:--:|:--:|
| US112 | Là giảng viên, tôi muốn khai thang độ khó riêng của học phần (vd D/TB/K/RK) kèm tiêu chí vận hành, thời gian chuẩn, P mong đợi và ánh xạ về 4 mức M1–M4 của QĐ 180, để dùng tiêu chí khó–dễ của mình mà báo cáo vẫn quy về chuẩn trường. | Must | 3 | 18 | Chưa làm |
| US113 | Là giảng viên, tôi muốn định nghĩa thuộc tính mở rộng cho câu hỏi (khóa, nhãn, kiểu, danh mục giá trị, bắt buộc có điều kiện, dùng làm chiều ma trận) như KHOI, CAP_NHAM, LOAI_DU_KIEN, để ngân hàng mang được các chiều riêng của đề cương mà không cần sửa phần mềm. | Must | 8 | 18 | Chưa làm |
| US114 | Là giảng viên, tôi muốn viết quy tắc soát dạng biểu thức điều kiện trên các trường của câu (phạm vi câu hoặc ngân hàng, mức Chặn/Cảnh báo, thông điệp), để tự động bắt các ràng buộc riêng của đề cương. | Must | 5 | 18 | Chưa làm |
| US115 | Là giảng viên, tôi muốn bật các quy tắc mẫu có tham số dựng sẵn (mẫu mã câu, số phương án, không trùng phương án, cụm từ cấm, độ dài phương án, bảng nhiễu đủ dòng, thời gian theo mức…), để có phép soát chuyên sâu chỉ bằng cách chọn và điền tham số. | Must | 5 | 18 | Chưa làm |
| US208 | Là giảng viên, tôi muốn bật các plugin soát dựng sẵn cho câu phụ thuộc dữ kiện (R09), từ phủ định in hoa đậm (R12) và giải thích nhiều bước (R13) với điều kiện áp dụng theo thuộc tính của câu, để bắt các lỗi viết câu mà biểu thức điều kiện không diễn đạt được. | Must | 5 | 18 | Chưa làm |
| US116 | Là giảng viên, tôi muốn nạp và xuất toàn bộ hồ sơ cấu hình học phần dưới dạng tệp YAML/JSON, để chia sẻ, lưu phiên bản và đưa một hồ sơ nâng cao như DBS201 vào hệ thống mà không phải sửa code. | Must | 8 | 19 | Chưa làm |
| US145 | Là giảng viên, tôi muốn xuất PL1 (danh sách học phần đăng ký xây dựng NHCH), PL2 (bảng phân công biên soạn) và phiếu phản biện PL6/PL8 điền sẵn danh sách câu/đề ra Word, để hoàn thiện hồ sơ theo QĐ 180 khi các bước duyệt vẫn làm ngoài hệ thống. | Must | 5 | 19 | Chưa làm |
| US209 | Là giảng viên, tôi muốn lập PL10 (đánh giá bộ câu hỏi trắc nghiệm) từ dữ liệu ngân hàng và từ 1–3 ma trận đã chốt, chọn nguồn thời gian "dự kiến" hoặc "thực nghiệm", để Hội đồng khoa có sẵn số liệu khi nghiệm thu ngân hàng trắc nghiệm. | Must | 5 | 19 | Chưa làm |
| US117 | Là giảng viên, tôi muốn sinh bộ phiếu vấn đáp (≥2 câu/phiếu, phối hợp mức độ, số phiếu ≥50% số SV/phòng) để tổ chức thi vấn đáp đúng quy định | Must | 5 | 19 | Chưa làm |
| US118 | Là giảng viên, tôi muốn có thư viện rubric (tạo mới, tạo từ mẫu 4 mức, sao chép, cấu hình số mức và khoảng điểm) để dùng lại rubric qua nhiều lớp và học kỳ | Must | 5 | 19 | Chưa làm |
| US119 | Là giảng viên, tôi muốn khai tiêu chí rubric gắn CLO (và PI), có trọng số % và mô tả từng mức kèm khoảng điểm để điểm rubric đo được mức đạt CLO | Must | 5 | 20 | Chưa làm |
| US120 | Là giảng viên, tôi muốn hệ thống kiểm tra rubric (tổng trọng số = 100%, mọi CLO của thành phần đánh giá đều có tiêu chí đo, thang không hở) để không dùng rubric lỗi | Must | 3 | 20 | Chưa làm |
| US121 | Là giảng viên, tôi muốn tạo bài đánh giá theo rubric (đồ án/BTL, tiểu luận, thực hành, thuyết trình) với nhiệm vụ, cá nhân/nhóm, hạn nộp và quy định nộp muộn để giao bài rõ ràng cho lớp | Must | 5 | 20 | Chưa làm |
| US122 | Là giảng viên, tôi muốn công bố nhiệm vụ và rubric cho SV trước khi làm bài để SV biết rõ tiêu chí đánh giá | Must | 2 | 20 | Chưa làm |
| US123 | Là sinh viên, tôi muốn nộp sản phẩm online (tệp hoặc đường link), nộp lại nhiều lần trước hạn và nhận biên nhận để chứng minh đã nộp đúng hạn | Must | 5 | 20 | Chưa làm |
| US158 | Là giảng viên, tôi muốn chia sinh viên vào phòng/ca, cấp số báo danh và chỗ ngồi cho bài thi giấy hoặc lịch vấn đáp để in danh sách phòng thi và tổ chức buổi kiểm tra đúng sức chứa. | Must | 5 | 20 | Chưa làm |
| US159 | Là giảng viên, tôi muốn hệ thống phân mã đề xen kẽ theo chỗ ngồi và in đề theo từng mã, từng phòng để hai sinh viên ngồi cạnh nhau không cùng mã đề và túi đề mỗi phòng đủ số lượng. | Must | 5 | 20 | Chưa làm |
| US124 | Là giảng viên, tôi muốn chọn hoặc tạo mẫu phiếu trả lời OMR khớp cấu trúc đề (số câu, dạng câu, mã sinh viên, mã đề) và xuất phiếu trắng theo đề để phiếu in ra được máy nhận dạng chính xác. | Must | 5 | 21 | Chưa làm |
| US160 | Là giảng viên, tôi muốn in phiếu trả lời trắc nghiệm cá nhân hóa (họ tên, mã SV, mã đề, mã QR) và danh sách ký nộp bài theo phòng để việc chấm OMR đối chiếu tự động đúng sinh viên, đúng mã đề. | Must | 5 | 21 | Chưa làm |
| US125 | Là giảng viên, tôi muốn tải hàng loạt ảnh quét/chụp phiếu trả lời (PDF, JPG, PNG, ZIP) để hệ thống tự căn chỉnh và lưu ảnh gốc, giúp chấm nhanh lớp đông và có minh chứng khi phúc khảo. | Must | 5 | 21 | Chưa làm |
| US126 | Là giảng viên, tôi muốn hệ thống nhận dạng mã sinh viên, mã đề và phương án tô trên phiếu rồi chấm theo đáp án của mã đề để có điểm và dữ liệu từng câu của bài thi giấy. | Must | 8 | 21 | Chưa làm |
| US127 | Là giảng viên, tôi muốn một hàng đợi soát tay các phiếu có ô mờ, tô kép, bỏ trống, mã sinh viên sai hoặc trùng bài, sửa có ghi nhật ký, để không có điểm sai do máy đọc nhầm. | Must | 5 | 21 | Chưa làm |
| US128 | Là giảng viên, tôi muốn đánh dấu câu sai đề và chọn cách xử lý (đổi đáp án, chấp nhận nhiều đáp án, cho điểm tất cả, loại câu và chia lại điểm) để hệ thống tính lại điểm đúng QĐ 180 Điều 6. | Must | 8 | 22 | Chưa làm |
| US129 | Là giảng viên, tôi muốn xem bảng điểm cũ/mới, ghi lý do kèm minh chứng và xuất biên bản khi điều chỉnh sai đề để có hồ sơ giải trình đầy đủ. | Must | 3 | 22 | Chưa làm |
| US210 | Là quản trị hệ thống, tôi muốn bật xác thực hai bước bằng mã TOTP (bắt buộc cho tài khoản QT, tùy chọn cho GV) để tài khoản có quyền cao không bị chiếm chỉ vì lộ mật khẩu. | Should | 3 | 22 | Chưa làm |
| US130 | Là giảng viên, tôi muốn khai báo đơn vị kiến thức (mã nội dung đo MA_ND) cho từng chương, có cờ "phạm vi phụ", để câu hỏi được gắn vào đúng nội dung đo và soát được độ phủ đề cương. | Should | 3 | 22 | Chưa làm |
| US131 | Là giảng viên, tôi muốn nhập học phần và đề cương từ tệp Excel theo mẫu để không phải gõ lại dữ liệu đã có. | Should | 5 | 22 | Chưa làm |
| US132 | Là giảng viên, tôi muốn sao chép đề cương sang học kỳ/năm học mới kèm bảng ánh xạ CLO và chương cũ → mới để cập nhật đầu học kỳ nhanh mà ngân hàng câu hỏi vẫn nối đúng đề cương mới. | Should | 5 | 22 | Chưa làm |
| US133 | Là giảng viên, tôi muốn chia sinh viên thành nhóm (tạo tay hoặc ngẫu nhiên) để giao và chấm các bài đánh giá theo nhóm như đồ án, bài tập lớn. | Should | 3 | 22 | Chưa làm |
| US134 | Là giảng viên, tôi muốn lưu trữ lớp đã kết thúc và sao chép cấu hình lớp sang học kỳ mới để danh sách làm việc gọn mà dữ liệu cũ vẫn tra cứu được đúng thời hạn lưu. | Should | 3 | 23 | Chưa làm |
| US135 | Là giảng viên, tôi muốn chia sẻ ngân hàng với giảng viên khác theo quyền Xem / Đồng soạn / Phản biện có thời hạn, để cùng xây dựng và phản biện chéo mà vẫn kiểm soát được ai được làm gì. | Should | 3 | 23 | Chưa làm |
| US136 | Là giảng viên, tôi muốn soạn câu điền khuyết / trả lời ngắn có đáp án dạng chuỗi (nhiều đáp án chấp nhận) hoặc dạng số có dung sai, để chấm tự động được các câu tính toán mà không cần phương án gợi ý. | Should | 5 | 23 | Chưa làm |
| US137 | Là giảng viên, tôi muốn soạn câu chùm gồm một dữ kiện chung và nhiều câu con độc lập cục bộ, mỗi câu con có siêu dữ liệu riêng, để một tình huống lớn nuôi được nhiều câu mà không phạt sinh viên hai lần vì cùng một lỗi. | Should | 8 | 23 | Chưa làm |
| US138 | Là giảng viên, tôi muốn gửi một nhóm câu cho giảng viên phản biện và để người phản biện nhận xét từng câu theo 6 tiêu chí PL8 rồi kết luận Đạt / Cần sửa / Loại bỏ, để thực hiện phản biện chéo theo QĐ 180 ngay trên hệ thống. | Should | 5 | 23 | Chưa làm |
| US139 | Là giảng viên soạn câu, tôi muốn xem nhận xét phản biện theo từng câu, sửa và phản hồi từng nhận xét rồi gửi lại để người phản biện kiểm chứng bản sửa, để vòng phản biện khép kín và có vết. | Should | 3 | 23 | Chưa làm |
| US140 | Là giảng viên, tôi muốn khai quan hệ "không chung đề" giữa hai câu (hoặc hai chùm) và hệ thống tự giữ đối xứng, để câu trùng ý hoặc câu lộ đáp án của nhau không bao giờ rơi vào cùng một đề. | Should | 3 | 23 | Chưa làm |
| US141 | Là giảng viên, tôi muốn thẻ câu hiển thị lịch sử sử dụng (kỳ, bài kiểm tra, mã đề, phiên bản) và số liệu p/D đã có, để quyết định dùng lại, sửa hay khóa câu. | Should | 3 | 24 | Chưa làm |
| US142 | Là giảng viên, tôi muốn nhập tệp .md soạn theo mẫu bản ghi của hồ sơ nâng cao (như NHCH_DBS201.md), để ngân hàng nâng cao đã soạn ngoài hệ thống vào đủ 29 trường mà không nhập tay lại. | Should | 5 | 24 | Chưa làm |
| US143 | Là giảng viên, tôi muốn hệ thống cảnh báo câu trùng hoặc gần trùng khi lưu và khi nhập tệp, để ngân hàng không phình bằng các câu giống nhau và đề không chứa hai câu cùng ý. | Should | 5 | 24 | Chưa làm |
| US144 | Là giảng viên, tôi muốn sao chép câu hoặc nhóm câu sang một ngân hàng khác (HP khác hoặc phiên bản đề cương mới) với ánh xạ lại chương và CLO, để tái dùng câu tốt mà không làm lẫn lịch sử của câu gốc. | Should | 3 | 24 | Chưa làm |
| US211 | Là giảng viên, tôi muốn nhập đề tự luận và đáp án từ tệp Word soạn theo mẫu PL3/PL4 (Đề số, Câu n (… điểm), nội dung ý – điểm), để đưa ngân hàng đề tự luận hiện có vào hệ thống mà không phải gõ lại. | Should | 5 | 24 | Chưa làm |
| US212 | Là giảng viên, tôi muốn ghi nhận mỗi lần rà soát tổng thể ngân hàng (2 năm/lần) kèm biên bản và danh sách câu cần sửa/loại, để hệ thống tính hạn rà soát kế tiếp và có minh chứng theo QĐ 180 Đ4.2. | Should | 3 | 24 | Chưa làm |
| US147 | Là giảng viên, tôi muốn được nhắc các mốc của ngân hàng (cập nhật đầu học kỳ, hạn đóng băng trước ngày thi KTHP, rà soát tổng thể 2 năm/lần), để không lỡ hạn theo QĐ 180. | Should | 3 | 24 | Chưa làm |
| US213 | Là giảng viên, tôi muốn xuất PL12 (dòng bàn giao học phần kèm danh mục hồ sơ đã có trên hệ thống) và PL13 (phương án đề thi cho các lớp học phần trong học kỳ), để bộ môn ký và gửi P. KT&ĐBCL. | Should | 3 | 24 | Chưa làm |
| US148 | Là giảng viên, tôi muốn khai các ràng buộc nâng cao theo hồ sơ HP (trần câu phủ định, mỗi MA_ND ≤ k câu, đủ giá trị bắt buộc như 4 cặp khái niệm dễ nhầm, lưới biên khớp chính xác) để áp được hồ sơ kiểu DBS201 mà không sửa code | Should | 5 | 25 | Chưa làm |
| US149 | Là giảng viên, tôi muốn sinh đề có câu chùm theo profile và trần chùm để dùng tình huống/dữ kiện dài mà ma trận đề không bị vỡ | Should | 5 | 25 | Chưa làm |
| US151 | Là giảng viên, tôi muốn tạo đề kết hợp tự luận + trắc nghiệm gồm nhiều phần có tỷ lệ điểm riêng để dùng hình thức "tự luận kết hợp trắc nghiệm" | Should | 5 | 25 | Chưa làm |
| US152 | Là giảng viên, tôi muốn sinh cho mỗi SV một đề riêng từ ma trận trước giờ mở bài kiểm tra online không thuộc thi KTHP để giảm trao đổi bài mà mọi đề vẫn cùng cấu trúc | Should | 5 | 25 | Chưa làm |
| US214 | Là giảng viên, tôi muốn sinh một lô đề tự luận theo ma trận TL với tỷ lệ không trùng tối thiểu giữa từng cặp đề và đưa vào ngân hàng đề để nhanh chóng đạt định mức 5 đề/tín chỉ mà vẫn kiểm soát lặp câu | Should | 3 | 25 | Chưa làm |
| US153 | Là giảng viên, tôi muốn lập danh sách đề tài cho bài đánh giá (nhập tay/Excel, số nhóm tối đa mỗi đề tài, cách phân) để SV chọn hoặc được phân đề tài minh bạch | Should | 3 | 25 | Chưa làm |
| US154 | Là sinh viên, tôi muốn đăng ký nhóm và đề tài trong hạn để nhóm tôi được nhận đề tài mong muốn | Should | 5 | 26 | Chưa làm |
| US155 | Là giảng viên, tôi muốn theo dõi tình hình nộp, gia hạn riêng và tải hàng loạt bài nộp để quản lý lớp đông mà không bỏ sót | Should | 3 | 26 | Chưa làm |
| US156 | Là giảng viên, tôi muốn xuất phiếu chấm rubric (Word) và danh sách đề tài để chấm tay khi bảo vệ/thuyết trình và lưu hồ sơ | Should | 3 | 26 | Chưa làm |
| US157 | Là giảng viên, tôi muốn đặt thời lượng, khung giờ hoặc số lần làm riêng cho một số sinh viên (sinh viên khuyết tật, thi bù) để bảo đảm công bằng và hỗ trợ người học có nhu cầu đặc biệt. | Should | 3 | 26 | Chưa làm |
| US161 | Là giảng viên, tôi muốn hệ thống bốc phiếu vấn đáp ngẫu nhiên cho từng sinh viên trong phòng, ghi nhận phiếu đã bốc và cho bốc lại có lý do để buổi vấn đáp khách quan và có hồ sơ đối chiếu. | Should | 5 | 26 | Chưa làm |
| US162 | Là sinh viên, tôi muốn soạn câu trả lời tự luận có định dạng, công thức và (nếu được phép) tải ảnh bài làm viết tay để trình bày lời giải đầy đủ như trên giấy. | Should | 5 | 26 | Chưa làm |
| US163 | Là giảng viên, tôi muốn xem dòng thời gian hành vi của sinh viên, kết luận có vi phạm hay không, lập biên bản đề nghị xử lý và xuất nhật ký để người có thẩm quyền xử lý theo quy chế với đủ căn cứ. | Should | 3 | 26 | Chưa làm |
| US164 | Là giảng viên, tôi muốn hệ thống chấm câu trả lời ngắn/điền khuyết bằng so khớp chuỗi đã chuẩn hóa và câu điền số theo dung sai để không phải chấm tay các câu có đáp án xác định. | Should | 5 | 27 | Chưa làm |
| US165 | Là giảng viên, tôi muốn chấm bài tự luận làm online trên máy theo từng ý (bước 0,1, không vượt điểm tối đa ý, có nhận xét, chấm ẩn danh tùy chọn) để chấm nhanh, nhất quán và có dữ liệu từng ý cho phân tích CLO. | Should | 5 | 27 | Chưa làm |
| US166 | Là giảng viên, tôi muốn phân công bài hoặc câu cho giảng viên cộng tác cùng chấm và theo dõi tiến độ từng người để chấm xong đúng hạn các bài kiểm tra đông sinh viên. | Should | 3 | 27 | Chưa làm |
| US215 | Là giảng viên, tôi muốn bật chấm hai vòng độc lập cho bài tự luận và xử lý các bài có chênh lệch vượt ngưỡng (thống nhất điểm hoặc chấm vòng 3) để kết quả chấm khách quan và có vết. | Should | 5 | 27 | Chưa làm |
| US167 | Là giảng viên, tôi muốn chấm vấn đáp từng câu trên điện thoại/máy tính bảng (1–2 giảng viên) để ghi điểm ngay tại phòng thi thay cho phiếu giấy. | Should | 5 | 27 | Chưa làm |
| US168 | Là giảng viên, tôi muốn chấm đồ án/tiểu luận/thực hành/thuyết trình theo từng tiêu chí rubric (chọn mức, điểm trong khoảng, nhận xét) trong khi xem sản phẩm sinh viên đã nộp để điểm minh bạch và đo được CLO theo tiêu chí. | Should | 5 | 27 | Chưa làm |
| US169 | Là giảng viên, tôi muốn chấm bài nhóm một lần rồi điều chỉnh điểm cá nhân từng thành viên có lý do để phản ánh đúng mức đóng góp. | Should | 3 | 28 | Chưa làm |
| US170 | Là sinh viên, tôi muốn gửi yêu cầu phúc khảo trong hạn, chỉ rõ câu/ý và lý do, để được xem xét lại điểm khi thấy chưa hợp lý. | Should | 3 | 28 | Chưa làm |
| US171 | Là giảng viên, tôi muốn xử lý yêu cầu phúc khảo (xem bài, chấm lại câu/ý, kết luận, thông báo sinh viên) với lịch sử điểm đầy đủ để giải quyết đúng hạn và minh bạch. | Should | 5 | 28 | Chưa làm |
| US172 | Là quản trị hệ thống, tôi muốn đặt thời hạn lưu trữ bài làm, ảnh phiếu, sản phẩm và bảng điểm theo TT 08/2025 và chặn xóa trước hạn để đáp ứng quy định lưu trữ và bảo vệ dữ liệu cá nhân. | Should | 5 | 28 | Chưa làm |
| US173 | Là giảng viên, tôi muốn xem độ tin cậy của đề (Cronbach α/KR-20, SEM) và so sánh các mã đề để biết đề có đo ổn định không và có mã đề nào khó hơn đáng kể. | Should | 5 | 28 | Chưa làm |
| US174 | Là giảng viên, tôi muốn xem tỷ lệ chọn từng phương án ở nhóm điểm cao và thấp kèm cờ nhiễu không hoạt động, nhiễu hút nhóm giỏi và nghi sai đáp án để sửa phương án nhiễu đúng chỗ. | Should | 5 | 28 | Chưa làm |
| US175 | Là giảng viên, tôi muốn xem độ khó và độ phân biệt của từng câu/ý tự luận, câu vấn đáp và tiêu chí rubric để cải tiến câu hỏi và biểu điểm không phải trắc nghiệm. | Should | 3 | 28 | Chưa làm |
| US176 | Là giảng viên, tôi muốn hệ thống đề xuất tạm khóa (D < 0,20), loại bỏ (D < 0) và hiệu chỉnh độ khó (p lệch khoảng mong đợi 2 kỳ liên tiếp) để tôi xác nhận và giữ ngân hàng sạch. | Should | 5 | 29 | Chưa làm |
| US177 | Là giảng viên, tôi muốn bổ sung số liệu thực nghiệm (p, thời gian trả lời thật) từ bài thi thử do tôi tổ chức vào PL10 đang lập để Hội đồng khoa có số liệu thực tế khi nghiệm thu bộ câu trắc nghiệm. | Should | 3 | 29 | Chưa làm |
| US178 | Là giảng viên, tôi muốn xem mức đóng góp của học phần vào từng PLO/PI qua ma trận CLO–PLO để cung cấp số liệu đo chuẩn đầu ra chương trình. | Should | 5 | 29 | Chưa làm |
| US179 | Là giảng viên, tôi muốn báo cáo tự phát hiện 5 dấu hiệu bất thường của đề và kết quả thi (theo VKU) để xử lý kịp thời trước khi chốt điểm. | Should | 5 | 29 | Chưa làm |
| US180 | Là giảng viên, tôi muốn một bảng điều khiển nâng cao hiển thị tiến độ ngân hàng, bài kiểm tra sắp tới, việc cần chấm, phúc khảo chờ và cảnh báo để không bỏ sót việc. | Should | 5 | 29 | Chưa làm |
| US181 | Là giảng viên, tôi muốn xuất gói số liệu minh chứng (ma trận đánh giá–CLO, mức đạt CLO/PLO, rubric, phân tích đề, bài mẫu ẩn danh) để phục vụ kiểm định AUN-QA tiêu chí 4.5. | Should | 3 | 29 | Chưa làm |
| US182 | Là sinh viên, tôi muốn tự tạo hoặc tham gia nhóm trong thời hạn giảng viên mở để chọn được bạn cùng nhóm phù hợp. | Could | 3 | 29 | Chưa làm |
| US183 | Là giảng viên, tôi muốn sao chép một bài kiểm tra (cấu hình) sang lớp học phần của học kỳ sau để không phải thiết lập lại từ đầu. | Could | 2 | 30 | Chưa làm |

*Bảng 2.14. Product Backlog — Release 2 — Mở rộng hình thức đánh giá*

#### Release 3 — Nâng cao

| ID | User Story | Priority | Points | Sprint | Status |
|:--:|:--|:--:|:--:|:--:|:--:|
| US184 | Là giảng viên, tôi muốn xuất báo cáo cải tiến học kỳ (Word) gồm kết quả, phân tích chất lượng đề, mức đạt CLO và kế hoạch cải tiến để khép kín chu trình cải tiến theo AUN-QA. | Should | 5 | 31 | Chưa làm |
| US185 | Là giảng viên, tôi muốn soạn câu ghép cặp và câu sắp thứ tự, để đo khả năng liên hệ khái niệm và nắm trình tự quy trình. | Could | 5 | 31 | Chưa làm |
| US186 | Là giảng viên, tôi muốn nhập và xuất câu hỏi theo Moodle XML, GIFT và Aiken, để trao đổi với LMS và tận dụng ngân hàng từ nguồn mở. | Could | 5 | 31 | Chưa làm |
| US187 | Là giảng viên, tôi muốn yêu cầu sinh viên làm bài bằng Safe Exam Browser (tùy chọn) để hạn chế mở ứng dụng, trang web khác trong bài kiểm tra quan trọng. | Could | 5 | 31 | Chưa làm |
| US188 | Là sinh viên, tôi muốn làm câu ghép cặp và sắp thứ tự bằng kéo–thả hoặc chọn từ danh sách để trả lời thuận tiện cả trên máy tính và điện thoại. | Could | 3 | 31 | Chưa làm |
| US189 | Là giảng viên, tôi muốn chọn luật chấm cho câu ghép cặp và sắp thứ tự (đúng hết hoặc từng phần theo cặp, vị trí, dãy con) để điểm phản ánh mức hiểu một phần của sinh viên. | Could | 5 | 31 | Chưa làm |
| US216 | Là giảng viên, tôi muốn so sánh kết quả, chất lượng đề và mức đạt CLO của cùng học phần qua các học kỳ để thấy xu hướng và đánh giá hiệu quả các biện pháp cải tiến. | Could | 3 | 32 | Chưa làm |
| US190 | Là sinh viên, tôi muốn xem mức đạt từng CLO của mình với điểm mạnh và điểm cần cải thiện để biết cần ôn tập phần nào. | Could | 3 | 32 | Chưa làm |
| US191 | Là giảng viên, tôi muốn phân tích câu hỏi theo mô hình Rasch/IRT khi đủ cỡ mẫu để có độ khó câu ít phụ thuộc vào nhóm thí sinh cụ thể. | Could | 8 | 32 | Chưa làm |

*Bảng 2.15. Product Backlog — Release 3 — Nâng cao*

#### Phát triển sau (Won't lần này)

| ID | User Story | Priority | Points | Sprint | Status |
|:--:|:--|:--:|:--:|:--:|:--:|
| US192 | Là trưởng bộ môn, tôi muốn duyệt câu hỏi, ma trận và đề của giảng viên trên phần mềm (duyệt/trả lại kèm nhận xét) để thay việc ký duyệt trên giấy. | Won't | — | — | — |
| US193 | Là thành viên Hội đồng KH&ĐT khoa, tôi muốn nghiệm thu ngân hàng câu hỏi trực tuyến (phiếu PL7/PL9, xem PL10, biên bản điện tử) để rút ngắn thời gian nghiệm thu. | Won't | — | — | — |
| US194 | Là chuyên viên Phòng KT&ĐBCL, tôi muốn quản lý tập trung ngân hàng câu hỏi toàn trường, lập kế hoạch đầu học kỳ và tổ chức thi thử có phân tích để điều phối khảo thí thống nhất. | Won't | — | — | — |
| US195 | Là chuyên viên Phòng KT&ĐBCL, tôi muốn bốc thăm/tạo đề 3 tuần trước thi theo PL11 có Phòng Thanh tra–Pháp chế chứng kiến trên hệ thống và lập biên bản bàn giao PL12 để quy trình bảo mật đề có vết điện tử. | Won't | — | — | — |
| US196 | Là cán bộ coi thi/chấm thi chuyên trách, tôi muốn điểm danh, xử lý vi phạm, làm phách/ghép phách và chấm bài được phân công để tổ chức thi tập trung tách khỏi giảng viên dạy lớp. | Won't | — | — | — |
| US197 | Là thành viên Ban Giám hiệu, tôi muốn bảng điều khiển toàn trường (tiến độ NHCH theo khoa, chất lượng đề, mức đạt CLO/PLO các CTĐT) để ra quyết định quản lý chất lượng. | Won't | — | — | — |
| US198 | Là quản trị hệ thống, tôi muốn tích hợp với hệ thống quản lý đào tạo (lấy danh sách lớp HP/SV tự động, đẩy bảng điểm đã khóa) để loại bỏ nhập liệu hai lần. | Won't | — | — | — |
| US199 | Là quản trị hệ thống, tôi muốn đồng bộ với exam-core (KTest/caira-khaothi) để tổ chức thi tập trung quy mô lớn theo ca, phòng, máy. | Won't | — | — | — |
| US200 | Là quản trị hệ thống, tôi muốn chuyển dữ liệu từ HTQLGD/Trắc nghiệm 2.0 (bộ câu hỏi, đề, lịch sử điểm) để giảng viên không phải nhập lại ngân hàng cũ. | Won't | — | — | — |
| US201 | Là giảng viên/sinh viên, tôi muốn đăng nhập một lần bằng tài khoản Microsoft 365 của trường và dùng bài kiểm tra trong LMS qua LTI 1.3 để không phải nhớ thêm mật khẩu và làm việc ngay trên LMS. | Won't | — | — | — |
| US202 | Là giảng viên, tôi muốn tổ chức bài kiểm tra thích ứng (CAT) dựa trên tham số IRT đã hiệu chuẩn để đo năng lực chính xác hơn với ít câu hơn. | Won't | — | — | — |
| US203 | Là giảng viên, tôi muốn AI gợi ý soạn câu hỏi/phương án nhiễu và gợi ý điểm tự luận (tôi luôn là người quyết định, có công khai việc dùng AI) để giảm thời gian soạn và chấm. | Won't | — | — | — |

*Bảng 2.16. Product Backlog — Phát triển sau (Won't lần này)*


---

## 2.5. Use Case Diagram

Sơ đồ use case mô tả **ai** tương tác với hệ thống và **để làm gì**, ở hai mức: một sơ đồ tổng quan gồm các use case cấp nhóm (mỗi nhóm ứng với một cụm chức năng ở mục 2.2) và bảy sơ đồ chi tiết theo phân hệ. Mọi use case chi tiết có mã thống nhất **UC01–UC93**; mã này được dùng lại ở bảng danh mục và phần đặc tả (mục 2.6). Giai đoạn này chỉ có ba actor: **Giảng viên**, **Sinh viên**, **Quản trị hệ thống**; các vai trò Trưởng bộ môn, Hội đồng KH&ĐT khoa, Phòng KT&ĐBCL, Phòng Thanh tra – Pháp chế, cán bộ coi thi/chấm thi, Ban Giám hiệu và các hệ thống ngoài thuộc giai đoạn sau (mục 2.2.4) nên không xuất hiện trên sơ đồ. Những việc QĐ 180 giao cho các vai trò này (phản biện, nghiệm thu, chọn đề thi KTHP) được thể hiện bằng các use case "xuất hồ sơ để trình" và "ghi nhận kết quả ngoài hệ thống" của giảng viên.

Mermaid không có loại sơ đồ use case riêng, vì vậy các sơ đồ dưới đây vẽ bằng `flowchart` theo quy ước sau:

| Ký hiệu trên sơ đồ | Ý nghĩa UML |
|:--|:--|
| Hình chữ nhật viền đậm, ghi «actor» | Actor (người dùng bên ngoài hệ thống) |
| Hình bầu dục dẹt, ghi mã UCxx và tên | Use case |
| Khung nền màu có tiêu đề "Hệ thống — …" | Biên hệ thống (phân hệ) |
| Đường liền không mũi tên | Liên kết actor – use case (actor khởi tạo hoặc tham gia use case) |
| Mũi tên nét đứt «include» | Use case gốc **luôn** thực hiện use case được bao gồm; mũi tên đi từ use case gốc tới use case được bao gồm |
| Mũi tên nét đứt «extend» | Use case mở rộng **chỉ xảy ra khi thỏa điều kiện** tại một điểm của use case gốc; mũi tên đi từ use case mở rộng tới use case gốc |

*Bảng 2.17. Quy ước ký hiệu sơ đồ use case*

### 2.5.1. Sơ đồ use case tổng quan

Giảng viên là actor chính, tham gia 13/17 nhóm chức năng, từ khai báo học phần đến báo cáo mức đạt CLO. Sinh viên tham gia các nhóm tài khoản, lớp học phần, đánh giá theo rubric, làm bài trực tuyến, xem điểm – phúc khảo và xem mức đạt CLO của mình. Quản trị hệ thống chỉ giữ vai trò tối thiểu: tài khoản giảng viên, danh mục dùng chung, cấu hình quy định và thư viện mẫu xuất toàn trường, nhật ký, sao lưu và lưu trữ. Dòng thứ hai trong mỗi use case nhóm là dải mã use case chi tiết tương ứng.

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống quản lý NHCH, đề thi và đánh giá theo CLO"]
        G17(["Nhật ký, sao lưu và lưu trữ<br/>UC13–UC15"]):::uc
        G16(["Cấu hình quy định và mẫu xuất toàn trường<br/>UC09–UC12"]):::uc
        G15(["Quản trị tài khoản GV và danh mục<br/>UC07–UC08"]):::uc
        G14(["Báo cáo mức đạt CLO/PLO<br/>UC86–UC93"]):::uc
        G13(["Phân tích câu hỏi và đề<br/>UC82–UC85"]):::uc
        G12(["Công bố điểm, bảng điểm và phúc khảo<br/>UC76–UC81"]):::uc
        G11(["Chấm bài<br/>UC69–UC75"]):::uc
        G10(["Giám sát bài kiểm tra<br/>UC63–UC68"]):::uc
        G09(["Làm bài kiểm tra trực tuyến<br/>UC60–UC62"]):::uc
        G08(["Tổ chức bài kiểm tra<br/>UC55–UC59"]):::uc
        G07(["Đánh giá theo rubric<br/>UC52–UC54"]):::uc
        G06(["Lập ma trận và sinh đề<br/>UC42–UC51"]):::uc
        G05(["Soát tuân thủ và hồ sơ QĐ 180<br/>UC37–UC41"]):::uc
        G04(["Quản lý ngân hàng câu hỏi<br/>UC30–UC36"]):::uc
        G03(["Quản lý lớp học phần và sinh viên<br/>UC24–UC29"]):::uc
        G02(["Quản lý học phần và đề cương OBE<br/>UC16–UC23"]):::uc
        G01(["Quản lý tài khoản và đăng nhập<br/>UC01–UC06"]):::uc
    end

    A_SV["«actor»<br/>Sinh viên"]:::actor
    A_QT["«actor»<br/>Quản trị hệ thống"]:::actor

    A_GV --- G01
    A_GV --- G02
    A_GV --- G03
    A_GV --- G04
    A_GV --- G05
    A_GV --- G06
    A_GV --- G07
    A_GV --- G08
    A_GV --- G10
    A_GV --- G11
    A_GV --- G12
    A_GV --- G13
    A_GV --- G14

    G01 --- A_SV
    G03 --- A_SV
    G07 --- A_SV
    G09 --- A_SV
    G12 --- A_SV
    G14 --- A_SV

    G01 --- A_QT
    G15 --- A_QT
    G16 --- A_QT
    G17 --- A_QT
```

*Hình 2.2. Sơ đồ use case tổng quan của hệ thống*

### 2.5.2. Sơ đồ use case chi tiết theo phân hệ

**(1) Tài khoản và quản trị hệ thống.** Kích hoạt tài khoản lần đầu (UC02), đặt lại mật khẩu (UC03), xác nhận thông báo xử lý dữ liệu cá nhân (UC04) và xác thực hai bước (UC06) là các nhánh mở rộng của Đăng nhập (UC01); kích hoạt luôn bao gồm việc xác nhận thông báo xử lý dữ liệu cá nhân. Quản trị hệ thống giữ tham số QĐ 180 và bộ quy tắc soát lớp Trường (UC09), thư viện mẫu xuất PL1–PL13 và các biểu mẫu khác (UC11). Mặc định QT không xem được nội dung câu hỏi, đề và nhật ký hành vi làm bài (US007, US017).

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor
    A_SV["«actor»<br/>Sinh viên"]:::actor
    A_QT["«actor»<br/>Quản trị hệ thống"]:::actor

    subgraph HT["Hệ thống — Tài khoản và quản trị hệ thống"]
        UC01(["UC01 Đăng nhập"]):::uc
        UC02(["UC02 Kích hoạt tài khoản lần đầu"]):::uc
        UC03(["UC03 Đặt lại mật khẩu qua email"]):::uc
        UC04(["UC04 Xác nhận thông báo xử lý dữ liệu cá nhân"]):::uc
        UC05(["UC05 Cập nhật hồ sơ, đổi mật khẩu"]):::uc
        UC06(["UC06 Xác thực hai bước (TOTP)"]):::uc
        UC07(["UC07 Quản lý tài khoản giảng viên"]):::uc
        UC08(["UC08 Quản lý danh mục dùng chung"]):::uc
        UC09(["UC09 Cấu hình hồ sơ lớp Trường theo QĐ 180"]):::uc
        UC10(["UC10 Cấu hình quy chế đánh giá theo khóa và ngưỡng thống kê"]):::uc
        UC11(["UC11 Quản lý thư viện mẫu xuất"]):::uc
        UC12(["UC12 Phát hành thông báo xử lý dữ liệu cá nhân"]):::uc
        UC13(["UC13 Xem, xuất nhật ký hệ thống"]):::uc
        UC14(["UC14 Sao lưu và khôi phục"]):::uc
        UC15(["UC15 Quản lý thời hạn lưu trữ"]):::uc
    end


    UC02 -. "«extend»" .-> UC01
    UC03 -. "«extend»" .-> UC01
    UC04 -. "«extend»" .-> UC01
    UC06 -. "«extend»" .-> UC01
    UC02 -. "«include»" .-> UC04

    A_GV --- UC02
    A_GV --- UC03
    A_GV --- UC04
    A_GV --- UC05
    A_GV --- UC06
    A_SV --- UC02
    A_SV --- UC03
    A_SV --- UC04
    A_SV --- UC05
    A_QT --- UC07
    A_QT --- UC08
    A_QT --- UC09
    A_QT --- UC10
    A_QT --- UC11
    A_QT --- UC12
    A_QT --- UC13
    A_QT --- UC14
    A_QT --- UC15
    A_GV --- UC01
    A_SV --- UC01
    A_QT --- UC01
```

*Hình 2.3. Sơ đồ use case phân hệ Tài khoản và quản trị hệ thống*

**(2) Học phần, đề cương OBE và lớp học phần.** Khai báo học phần và đề cương (UC16) luôn bao gồm khai CLO, cây nội dung, thành phần đánh giá (kèm cờ **Thi KTHP**) và soát nhất quán; nhập đề cương từ JSON/Excel (UC21) là cách mở rộng để điền nhanh các bước này. Cờ Thi KTHP trên thành phần đánh giá quyết định quy tắc QĐ 180 cấp đề và cấp bài nào được áp ở các phân hệ sau. Giảng viên khai lại lịch thi KTHP do P. KT&ĐBCL công bố cho lớp (UC25) để hệ thống tính mốc đóng băng 30 ngày và mốc 3 tuần.

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống — Học phần, đề cương OBE và lớp học phần"]
        UC16(["UC16 Khai báo học phần và đề cương"]):::uc
        UC17(["UC17 Khai báo CLO, PLO/PI và ma trận CLO–PLO"]):::uc
        UC18(["UC18 Xây cây nội dung và đơn vị kiến thức"]):::uc
        UC19(["UC19 Khai báo thành phần đánh giá và cờ Thi KTHP"]):::uc
        UC20(["UC20 Soát nhất quán đề cương"]):::uc
        UC21(["UC21 Nhập đề cương từ JSON/Excel"]):::uc
        UC22(["UC22 Chia sẻ học phần và phân quyền dữ liệu"]):::uc
        UC23(["UC23 Xem nhật ký truy cập đề và NHCH của học phần"]):::uc
        UC24(["UC24 Tạo, lưu trữ và sao chép lớp học phần"]):::uc
        UC25(["UC25 Khai lịch thi KTHP của lớp"]):::uc
        UC26(["UC26 Nhập danh sách sinh viên"]):::uc
        UC27(["UC27 Phát tài khoản, cấp lại mật khẩu SV"]):::uc
        UC28(["UC28 Quản lý nhóm sinh viên"]):::uc
        UC29(["UC29 Xem lớp học phần và kế hoạch đánh giá"]):::uc
    end

    A_SV["«actor»<br/>Sinh viên"]:::actor

    UC16 -. "«include»" .-> UC17
    UC16 -. "«include»" .-> UC18
    UC16 -. "«include»" .-> UC19
    UC16 -. "«include»" .-> UC20
    UC21 -. "«extend»" .-> UC16

    A_GV --- UC16
    A_GV --- UC21
    A_GV --- UC22
    A_GV --- UC23
    A_GV --- UC24
    A_GV --- UC25
    A_GV --- UC26
    A_GV --- UC27
    A_GV --- UC28
    UC28 --- A_SV
    UC29 --- A_SV
```

*Hình 2.4. Sơ đồ use case phân hệ Học phần, đề cương OBE và lớp học phần*

**(3) Ngân hàng câu hỏi, soát và hồ sơ QĐ 180.** Mọi đường đưa câu vào ngân hàng hoặc đổi trạng thái câu (soạn, nhập tệp, duyệt, ghi nhận biên bản duyệt ngoài hệ thống) đều đi qua Soát tự động từng câu (UC34). Phản biện chéo trên hệ thống (UC36) là lựa chọn mở rộng khi duyệt câu. Phản biện và nghiệm thu chính thức theo QĐ 180 diễn ra ngoài hệ thống: giảng viên xuất hồ sơ (UC38, UC39) rồi ghi nhận biên bản đã ký (UC40).

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống — Ngân hàng câu hỏi, soát và hồ sơ QĐ 180"]
        UC30(["UC30 Tạo và chia sẻ ngân hàng câu hỏi"]):::uc
        UC31(["UC31 Soạn câu hỏi"]):::uc
        UC32(["UC32 Nhập câu hỏi từ tệp"]):::uc
        UC33(["UC33 Tra cứu, quản lý và xuất câu hỏi"]):::uc
        UC34(["UC34 Soát tự động từng câu"]):::uc
        UC35(["UC35 Duyệt câu và quản lý trạng thái"]):::uc
        UC36(["UC36 Phản biện chéo câu và đề"]):::uc
        UC37(["UC37 Lập hồ sơ cấu hình học phần"]):::uc
        UC38(["UC38 Soát tuân thủ và xuất hồ sơ QĐ 180"]):::uc
        UC39(["UC39 Lập PL10 đánh giá bộ câu trắc nghiệm"]):::uc
        UC40(["UC40 Ghi nhận biên bản duyệt, nghiệm thu ngoài hệ thống"]):::uc
        UC41(["UC41 Nhận nhắc hạn và đóng băng ngân hàng"]):::uc
    end


    UC31 -. "«include»" .-> UC34
    UC32 -. "«include»" .-> UC34
    UC35 -. "«include»" .-> UC34
    UC40 -. "«include»" .-> UC34
    UC36 -. "«extend»" .-> UC35

    A_GV --- UC30
    A_GV --- UC31
    A_GV --- UC32
    A_GV --- UC33
    A_GV --- UC35
    A_GV --- UC36
    A_GV --- UC37
    A_GV --- UC38
    A_GV --- UC39
    A_GV --- UC40
    A_GV --- UC41
```

*Hình 2.5. Sơ đồ use case phân hệ Ngân hàng câu hỏi, soát và hồ sơ QĐ 180*

**(4) Ma trận đề, sinh đề và rubric.** Sinh đề tự động (UC44) luôn kiểm tra khả thi của ma trận (UC43); cả đề sinh tự động và đề lập thủ công đều qua bước Sinh mã đề (UC46). Chọn ngẫu nhiên đề chính thức và dự bị (UC49) chỉ dùng cho bài giảng viên tự tổ chức; với thi KTHP, P. KT&ĐBCL chọn đề (QĐ 180 Đ5), giảng viên chỉ xuất bộ đề để bàn giao và ghi nhận kết quả bốc thăm. Rubric và bài đánh giá theo rubric thay cho ngân hàng câu hỏi với đồ án, tiểu luận, thực hành, thuyết trình (QĐ 180 Đ3.1a).

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống — Ma trận đề, sinh đề và rubric"]
        UC42(["UC42 Lập ma trận đề (bảng đặc tả)"]):::uc
        UC43(["UC43 Khai ràng buộc và kiểm tra khả thi"]):::uc
        UC44(["UC44 Sinh đề tự động theo ma trận"]):::uc
        UC45(["UC45 Lập đề thủ công"]):::uc
        UC46(["UC46 Sinh mã đề"]):::uc
        UC47(["UC47 Soát và chốt đề"]):::uc
        UC48(["UC48 Lập đề tự luận và ngân hàng đề"]):::uc
        UC49(["UC49 Chọn đề chính thức, dự bị và ghi nhận kết quả bốc thăm"]):::uc
        UC50(["UC50 Xuất đề bản SV, bản GV và phiếu đáp án"]):::uc
        UC51(["UC51 Sinh bộ phiếu vấn đáp"]):::uc
        UC52(["UC52 Soạn và kiểm tra rubric"]):::uc
        UC53(["UC53 Giao bài đánh giá theo rubric"]):::uc
        UC54(["UC54 Nộp sản phẩm, đăng ký đề tài"]):::uc
    end

    A_SV["«actor»<br/>Sinh viên"]:::actor

    UC44 -. "«include»" .-> UC43
    UC44 -. "«include»" .-> UC46
    UC45 -. "«include»" .-> UC46

    A_GV --- UC42
    A_GV --- UC43
    A_GV --- UC44
    A_GV --- UC45
    A_GV --- UC47
    A_GV --- UC48
    A_GV --- UC49
    A_GV --- UC50
    A_GV --- UC51
    A_GV --- UC52
    A_GV --- UC53
    UC53 --- A_SV
    UC54 --- A_SV
```

*Hình 2.6. Sơ đồ use case phân hệ Ma trận đề, sinh đề và rubric*

**(5) Tổ chức kiểm tra, làm bài trực tuyến và giám sát.** Tổ chức bài kiểm tra (UC55) luôn gồm chọn bộ mã đề – phân mã đề và kiểm tra sẵn sàng; kênh giấy và vấn đáp là các nhánh mở rộng. Các thao tác xử lý sự cố trong giờ (UC64–UC68) mở rộng từ Giám sát bài kiểm tra (UC63).

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống — Tổ chức kiểm tra, làm bài trực tuyến và giám sát"]
        UC55(["UC55 Tổ chức bài kiểm tra"]):::uc
        UC56(["UC56 Chọn bộ mã đề và phân mã đề"]):::uc
        UC57(["UC57 Kiểm tra sẵn sàng và mở bài"]):::uc
        UC58(["UC58 Tổ chức kiểm tra trên giấy"]):::uc
        UC59(["UC59 Tổ chức vấn đáp và bốc phiếu"]):::uc
        UC63(["UC63 Giám sát bài kiểm tra"]):::uc
        UC64(["UC64 Khóa, mở khóa lượt làm theo máy"]):::uc
        UC65(["UC65 Gia hạn, mở lại lượt, nộp hộ"]):::uc
        UC66(["UC66 Ép nộp, đánh dấu vắng, đóng bài"]):::uc
        UC67(["UC67 Kích hoạt đề dự bị, gửi đính chính"]):::uc
        UC68(["UC68 Lập biên bản đề nghị xử lý vi phạm"]):::uc
        UC60(["UC60 Xem lịch và danh sách bài kiểm tra"]):::uc
        UC61(["UC61 Làm bài kiểm tra trực tuyến"]):::uc
        UC62(["UC62 Khôi phục bài khi rớt mạng, đổi máy"]):::uc
    end

    A_SV["«actor»<br/>Sinh viên"]:::actor

    UC55 -. "«include»" .-> UC56
    UC55 -. "«include»" .-> UC57
    UC58 -. "«extend»" .-> UC55
    UC59 -. "«extend»" .-> UC55
    UC64 -. "«extend»" .-> UC63
    UC65 -. "«extend»" .-> UC63
    UC66 -. "«extend»" .-> UC63
    UC67 -. "«extend»" .-> UC63
    UC68 -. "«extend»" .-> UC63
    UC62 -. "«extend»" .-> UC61

    A_GV --- UC55
    A_GV --- UC58
    A_GV --- UC59
    A_GV --- UC63
    A_GV --- UC64
    A_GV --- UC65
    A_GV --- UC66
    A_GV --- UC67
    A_GV --- UC68
    UC60 --- A_SV
    UC61 --- A_SV
    UC62 --- A_SV
```

*Hình 2.7. Sơ đồ use case phân hệ Tổ chức kiểm tra, làm bài trực tuyến và giám sát*

**(6) Chấm, điểm và phúc khảo.** Chấm phiếu OMR (UC70) dùng lại bộ chấm tự động (UC69) sau khi nhận dạng phiếu. Phân công đồng chấm – chấm hai vòng và chấm nhóm mở rộng từ Chấm tự luận, vấn đáp và rubric (UC72). Công bố điểm (UC76) là nơi duy nhất ghi sự kiện công bố; sinh viên gửi phúc khảo từ màn hình xem điểm, hạn phúc khảo tính từ sự kiện công bố.

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống — Chấm, điểm và phúc khảo"]
        UC69(["UC69 Chấm tự động bài trắc nghiệm"]):::uc
        UC70(["UC70 Chấm phiếu trả lời OMR"]):::uc
        UC71(["UC71 Nhập điểm, bài làm trên giấy"]):::uc
        UC72(["UC72 Chấm tự luận, vấn đáp và rubric"]):::uc
        UC73(["UC73 Phân công đồng chấm, chấm hai vòng"]):::uc
        UC74(["UC74 Chấm nhóm, điều chỉnh điểm cá nhân"]):::uc
        UC75(["UC75 Điều chỉnh điểm do sai đề"]):::uc
        UC76(["UC76 Công bố điểm"]):::uc
        UC79(["UC79 Xử lý phúc khảo"]):::uc
        UC80(["UC80 Lập bảng điểm học phần"]):::uc
        UC81(["UC81 Khóa bảng điểm và xuất Excel"]):::uc
        UC77(["UC77 Xem điểm, bài làm và nhận xét"]):::uc
        UC78(["UC78 Gửi yêu cầu phúc khảo"]):::uc
    end

    A_SV["«actor»<br/>Sinh viên"]:::actor

    UC70 -. "«include»" .-> UC69
    UC73 -. "«extend»" .-> UC72
    UC74 -. "«extend»" .-> UC72
    UC78 -. "«extend»" .-> UC77

    A_GV --- UC69
    A_GV --- UC70
    A_GV --- UC71
    A_GV --- UC72
    A_GV --- UC73
    A_GV --- UC74
    A_GV --- UC75
    A_GV --- UC76
    A_GV --- UC79
    A_GV --- UC80
    A_GV --- UC81
    UC77 --- A_SV
    UC78 --- A_SV
```

*Hình 2.8. Sơ đồ use case phân hệ Chấm, điểm và phúc khảo*

**(7) Phân tích và báo cáo CLO.** Báo cáo cải tiến học kỳ (UC89) luôn gồm báo cáo mức đạt CLO và báo cáo dấu hiệu bất thường; so sánh các kỳ và phân tích Rasch/IRT chỉ mở khi đủ dữ liệu.

```mermaid
flowchart LR
    classDef actor fill:#ffffff,stroke:#1f2937,stroke-width:2px,color:#111827,font-weight:bold
    classDef uc fill:#eef4ff,stroke:#3b5b99,color:#111827

    A_GV["«actor»<br/>Giảng viên"]:::actor

    subgraph HT["Hệ thống — Phân tích và báo cáo CLO"]
        UC82(["UC82 Thống kê điểm và độ tin cậy đề"]):::uc
        UC83(["UC83 Phân tích câu hỏi và đề xuất xử lý câu"]):::uc
        UC84(["UC84 Phân tích câu tự luận, ý, tiêu chí rubric"]):::uc
        UC85(["UC85 Phân tích Rasch/IRT"]):::uc
        UC86(["UC86 Báo cáo mức đạt CLO"]):::uc
        UC87(["UC87 Tổng hợp đóng góp PLO"]):::uc
        UC88(["UC88 Báo cáo dấu hiệu bất thường"]):::uc
        UC89(["UC89 Báo cáo cải tiến học kỳ"]):::uc
        UC90(["UC90 So sánh các kỳ"]):::uc
        UC91(["UC91 Xuất minh chứng AUN-QA"]):::uc
        UC92(["UC92 Xem trang chủ và bảng điều khiển giảng viên"]):::uc
        UC93(["UC93 Xem mức đạt CLO của mình"]):::uc
    end

    A_SV["«actor»<br/>Sinh viên"]:::actor

    UC85 -. "«extend»" .-> UC83
    UC87 -. "«extend»" .-> UC86
    UC89 -. "«include»" .-> UC86
    UC89 -. "«include»" .-> UC88
    UC90 -. "«extend»" .-> UC89

    A_GV --- UC82
    A_GV --- UC83
    A_GV --- UC84
    A_GV --- UC85
    A_GV --- UC86
    A_GV --- UC87
    A_GV --- UC88
    A_GV --- UC89
    A_GV --- UC90
    A_GV --- UC91
    A_GV --- UC92
    UC93 --- A_SV
```

*Hình 2.9. Sơ đồ use case phân hệ Phân tích và báo cáo CLO*

## 2.6. Đặc tả Use Case

Bảng dưới liệt kê đủ 93 use case của bảy sơ đồ chi tiết, kèm actor và user story hiện thực hóa. Toàn bộ 204 user story trong phạm vi giai đoạn này (US001–US216, trừ 12 US *Won't* US192–US203) đều được gắn vào ít nhất một use case. Mười tám use case **in đậm** là các use case chính phủ trọn vòng đời khảo thí của giảng viên, được đặc tả ở các mục 2.6.1–2.6.18. Luồng và quy tắc trong đặc tả lấy từ tiêu chí chấp nhận của các US liên quan ở Phụ lục A; bước ghi "[Từ R2]" dựa vào chức năng của Release 2; các con số mặc định (số lần, thời hạn, ngưỡng) đều là tham số cấu hình được (NFR15).

Hai quy ước xuyên suốt các đặc tả (US021, US027):

- **Quy tắc QĐ 180 cấp đề và cấp bài** (30–50 câu/đề trắc nghiệm, ≥ 2 mã đề, thời lượng 60/90 phút, 1 đề chính thức + 1 đề dự bị, đóng băng 30 ngày, cửa sổ sinh/xuất đề) chỉ kích hoạt khi bài kiểm tra thuộc thành phần đánh giá có **cờ Thi KTHP**; bài khác chỉ nhận Cảnh báo (ĐX).
- **Quy tắc cấp ngân hàng** (cơ cấu độ khó ~25/35/25/15, khoảng 100 câu trắc nghiệm/TC, > 50 câu vấn đáp, ≥ 5 đề tự luận/TC) chỉ áp cho ngân hàng có mục đích Thi KTHP, ở mức **Cảnh báo**. Cơ cấu độ khó của **đề** không bị ràng buộc; nếu hồ sơ học phần khai "cấu trúc đề của bộ môn" thì đề lệch cấu trúc chỉ bị Cảnh báo.

| Mã | Tên use case | Actor | User story liên quan |
|:--:|:--|:--|:--|
| | **Tài khoản và quản trị hệ thống** | | |
| **UC01** | **Đăng nhập** (đặc tả 2.6.1) | GV, SV, QT | US001, US002 |
| UC02 | Kích hoạt tài khoản lần đầu | GV, SV | US014 |
| UC03 | Đặt lại mật khẩu qua email | GV, SV | US097 |
| UC04 | Xác nhận thông báo xử lý dữ liệu cá nhân | GV, SV | US005 |
| UC05 | Cập nhật hồ sơ, đổi mật khẩu | GV, SV | US003 |
| UC06 | Xác thực hai bước (TOTP) | QT, GV | US210 |
| UC07 | Quản lý tài khoản giảng viên | QT | US002, US015 |
| UC08 | Quản lý danh mục dùng chung (khoa/bộ môn, năm học – học kỳ, phòng máy – dải IP, xác nhận CTĐT/PLO do GV đề xuất) | QT | US006, US098, US099 |
| UC09 | Cấu hình hồ sơ lớp Trường theo QĐ 180 (tham số, cờ khóa, bộ quy tắc soát) | QT | US016, US027 |
| UC10 | Cấu hình quy chế đánh giá theo khóa và ngưỡng thống kê | QT | US009, US094 |
| UC11 | Quản lý thư viện mẫu xuất | QT | US204 |
| UC12 | Phát hành thông báo xử lý dữ liệu cá nhân | QT | US004 |
| UC13 | Xem, xuất nhật ký hệ thống | QT | US017 |
| UC14 | Sao lưu và khôi phục | QT | US018 |
| UC15 | Quản lý thời hạn lưu trữ | QT | US172 |
| | **Học phần, đề cương OBE và lớp học phần** | | |
| **UC16** | **Khai báo học phần và đề cương** (đặc tả 2.6.2) | GV | US008, US010, US132 |
| UC17 | Khai báo CLO, PLO/PI và ma trận CLO–PLO | GV | US019, US099 |
| UC18 | Xây cây nội dung và đơn vị kiến thức | GV | US020, US130 |
| UC19 | Khai báo thành phần đánh giá và cờ Thi KTHP | GV | US021 |
| UC20 | Soát nhất quán đề cương | GV | US100, US101 |
| UC21 | Nhập đề cương từ JSON/Excel | GV | US102, US131 |
| UC22 | Chia sẻ học phần và phân quyền dữ liệu | GV | US007, US011 |
| UC23 | Xem nhật ký truy cập đề và NHCH của học phần | GV | US207 |
| UC24 | Tạo, lưu trữ và sao chép lớp học phần | GV | US012, US134 |
| UC25 | Khai lịch thi KTHP của lớp | GV | US205 |
| **UC26** | **Nhập danh sách sinh viên** (đặc tả 2.6.3) | GV | US013, US022 |
| UC27 | Phát tài khoản, cấp lại mật khẩu SV | GV | US023 |
| UC28 | Quản lý nhóm sinh viên | GV, SV | US133, US182 |
| UC29 | Xem lớp học phần và kế hoạch đánh giá | SV | US024 |
| | **Ngân hàng câu hỏi, soát và hồ sơ QĐ 180** | | |
| UC30 | Tạo và chia sẻ ngân hàng câu hỏi | GV | US025, US135 |
| **UC31** | **Soạn câu hỏi** (đặc tả 2.6.4) | GV | US026, US029, US030, US031, US032, US033, US034, US136, US137, US185 |
| **UC32** | **Nhập câu hỏi từ tệp (Word, Excel, .md, Moodle XML/GIFT/Aiken)** (đặc tả 2.6.5) | GV | US038, US039, US142, US186 |
| UC33 | Tra cứu, quản lý và xuất câu hỏi | GV | US036, US103, US140, US141, US143, US144 |
| UC34 | Soát tự động từng câu | GV | US037, US040 |
| UC35 | Duyệt câu và quản lý trạng thái | GV | US035, US040 |
| UC36 | Phản biện chéo câu và đề | GV | US138, US139 |
| UC37 | Lập hồ sơ cấu hình học phần | GV | US028, US112, US113, US114, US115, US116, US208 |
| **UC38** | **Soát tuân thủ và xuất hồ sơ QĐ 180** (đặc tả 2.6.6) | GV | US037, US042, US043, US145, US213 |
| UC39 | Lập PL10 đánh giá bộ câu trắc nghiệm | GV | US177, US209 |
| **UC40** | **Ghi nhận biên bản duyệt, nghiệm thu ngoài hệ thống** (đặc tả 2.6.7) | GV | US146, US212 |
| UC41 | Nhận nhắc hạn và đóng băng ngân hàng | GV | US046, US147 |
| | **Ma trận đề, sinh đề và rubric** | | |
| **UC42** | **Lập ma trận đề (bảng đặc tả)** (đặc tả 2.6.8) | GV | US041, US047, US048, US104 |
| UC43 | Khai ràng buộc và kiểm tra khả thi | GV | US049, US050, US148 |
| **UC44** | **Sinh đề tự động theo ma trận** (đặc tả 2.6.9) | GV | US051, US052, US149, US152 |
| UC45 | Lập đề thủ công | GV | US053, US105 |
| UC46 | Sinh mã đề | GV | US055 |
| UC47 | Soát và chốt đề | GV | US054, US056, US062 |
| UC48 | Lập đề tự luận và ngân hàng đề | GV | US057, US150, US151, US211, US214 |
| UC49 | Chọn đề chính thức, dự bị và ghi nhận kết quả bốc thăm | GV | US058 |
| UC50 | Xuất đề bản SV, bản GV và phiếu đáp án | GV | US059, US060, US061 |
| UC51 | Sinh bộ phiếu vấn đáp | GV | US117 |
| UC52 | Soạn và kiểm tra rubric | GV | US118, US119, US120 |
| UC53 | Giao bài đánh giá theo rubric | GV, SV | US121, US122, US153, US155, US156 |
| UC54 | Nộp sản phẩm, đăng ký đề tài | SV | US123, US154 |
| | **Tổ chức kiểm tra, làm bài trực tuyến và giám sát** | | |
| **UC55** | **Tổ chức bài kiểm tra** (đặc tả 2.6.10) | GV | US044, US045, US064, US065, US066, US069, US106, US157, US183, US187 |
| UC56 | Chọn bộ mã đề và phân mã đề | GV | US063 |
| UC57 | Kiểm tra sẵn sàng và mở bài | GV | US068 |
| UC58 | Tổ chức kiểm tra trên giấy | GV | US158, US159, US160 |
| UC59 | Tổ chức vấn đáp và bốc phiếu | GV | US158, US161 |
| UC60 | Xem lịch và danh sách bài kiểm tra | SV | US069, US070 |
| **UC61** | **Làm bài kiểm tra trực tuyến** (đặc tả 2.6.11) | SV | US071, US072, US073, US074, US075, US076, US077, US081, US162, US188 |
| UC62 | Khôi phục bài khi rớt mạng, đổi máy | SV | US080 |
| **UC63** | **Giám sát bài kiểm tra** (đặc tả 2.6.12) | GV | US078, US108 |
| UC64 | Khóa, mở khóa lượt làm theo máy | GV | US079 |
| UC65 | Gia hạn, mở lại lượt, nộp hộ | GV | US107 |
| UC66 | Ép nộp, đánh dấu vắng, đóng bài | GV | US082 |
| UC67 | Kích hoạt đề dự bị, gửi đính chính | GV | US067 |
| UC68 | Lập biên bản đề nghị xử lý vi phạm | GV | US163 |
| | **Chấm, điểm và phúc khảo** | | |
| UC69 | Chấm tự động bài trắc nghiệm | GV | US083, US084, US109, US164, US189 |
| **UC70** | **Chấm phiếu trả lời OMR** (đặc tả 2.6.13) | GV | US124, US125, US126, US127 |
| UC71 | Nhập điểm, bài làm trên giấy | GV | US085, US110 |
| **UC72** | **Chấm tự luận, vấn đáp và rubric** (đặc tả 2.6.14) | GV | US165, US167, US168 |
| UC73 | Phân công đồng chấm, chấm hai vòng | GV | US166, US215 |
| UC74 | Chấm nhóm, điều chỉnh điểm cá nhân | GV | US169 |
| **UC75** | **Điều chỉnh điểm do sai đề** (đặc tả 2.6.15) | GV | US109, US128, US129 |
| UC76 | Công bố điểm | GV | US086 |
| UC77 | Xem điểm, bài làm và nhận xét | SV | US087 |
| UC78 | Gửi yêu cầu phúc khảo | SV | US170 |
| **UC79** | **Xử lý phúc khảo** (đặc tả 2.6.16) | GV | US171 |
| UC80 | Lập bảng điểm học phần | GV | US088, US089 |
| UC81 | Khóa bảng điểm và xuất Excel | GV | US090, US091 |
| | **Phân tích và báo cáo CLO** | | |
| UC82 | Thống kê điểm và độ tin cậy đề | GV | US092, US173 |
| **UC83** | **Phân tích câu hỏi và đề xuất xử lý câu** (đặc tả 2.6.17) | GV | US093, US111, US174, US176 |
| UC84 | Phân tích câu tự luận, ý, tiêu chí rubric | GV | US175 |
| UC85 | Phân tích Rasch/IRT | GV | US191 |
| **UC86** | **Báo cáo mức đạt CLO** (đặc tả 2.6.18) | GV | US095, US096 |
| UC87 | Tổng hợp đóng góp PLO | GV | US178 |
| UC88 | Báo cáo dấu hiệu bất thường | GV | US179 |
| UC89 | Báo cáo cải tiến học kỳ | GV | US184 |
| UC90 | So sánh các kỳ | GV | US216 |
| UC91 | Xuất minh chứng AUN-QA | GV | US181 |
| UC92 | Xem trang chủ và bảng điều khiển giảng viên | GV | US180, US206 |
| UC93 | Xem mức đạt CLO của mình | SV | US190 |

*Bảng 2.18. Danh mục use case*

### 2.6.1. Use Case: Đăng nhập

| | |
|:--|:--|
| **Tên Use Case** | UC01 - Đăng nhập |
| **Actor** | Giảng viên, Sinh viên, Quản trị hệ thống |
| **Mô tả** | Người dùng xác thực bằng tên đăng nhập và mật khẩu để vào đúng không gian làm việc theo vai trò. Lần đầu đăng nhập, người dùng phải kích hoạt tài khoản (UC02, gồm xác nhận thông báo xử lý dữ liệu cá nhân – UC04); quên mật khẩu thì đặt lại qua email (UC03); từ R2, tài khoản QT bắt buộc xác thực hai bước (UC06). |
| **Tiền điều kiện** | Tài khoản đã được tạo: GV do QT tạo (UC07), SV được tạo khi GV nhập danh sách lớp (UC26). Tài khoản không ở trạng thái "Đã khóa" hoặc "Hết hiệu lực". |
| **Luồng chính** | 1. Người dùng mở trang đăng nhập, nhập tên đăng nhập (email với GV/QT, mã SV với SV) và mật khẩu, bấm "Đăng nhập". <br>2. Hệ thống kiểm tra tài khoản tồn tại, trạng thái và mật khẩu. <br>3. Hệ thống kiểm tra tài khoản đã kích hoạt và người dùng đã xác nhận phiên bản thông báo xử lý dữ liệu cá nhân hiện hành. <br>4. Hệ thống tạo phiên, đưa bộ đếm lần sai về 0 và ghi nhật ký "đăng nhập thành công". <br>5. Hệ thống chuyển tới không gian theo vai trò trong ≤ 2 giây (p95): GV → "Trang chủ giảng viên" (học phần, lớp, bài kiểm tra sắp tới, việc cần làm — UC92); SV → "Lớp học của tôi"; QT → "Quản trị". |
| **Luồng thay thế** | 1a. Người dùng chọn "Quên mật khẩu" (UC03), nhập email hoặc mã SV: hệ thống luôn hiển thị "Nếu thông tin khớp một tài khoản, hướng dẫn đặt lại đã được gửi tới email đã đăng ký"; liên kết đặt lại hiệu lực 30 phút, dùng một lần; đặt lại xong mọi phiên khác bị hủy. <br>3a. Tài khoản "Chưa kích hoạt" (SV mới hoặc GV mới do QT tạo) → thực hiện UC02: hệ thống chuyển tới màn hình "Đổi mật khẩu lần đầu", mọi URL khác đều chuyển hướng về đây; người dùng đặt mật khẩu mới (≥ 8 ký tự, có chữ và số, khác mật khẩu kích hoạt, không chứa mã SV) và xác nhận thông báo xử lý dữ liệu cá nhân → tài khoản "Đang hoạt động", lưu thời điểm kích hoạt; tiếp tục bước 4. <br>3b. QT vừa phát hành phiên bản thông báo mới có yêu cầu xác nhận lại → thực hiện UC04: hiển thị toàn văn thông báo, nút "Tôi đã đọc và hiểu" chỉ bật khi đã cuộn hết; khi xác nhận, hệ thống ghi bằng chứng không sửa được (tài khoản, số phiên bản, thời điểm, IP); tiếp tục bước 4. <br>3c. [Từ R2] Tài khoản đã bật xác thực hai bước (bắt buộc với QT, tùy chọn với GV) → thực hiện UC06: sau mật khẩu đúng, người dùng nhập mã TOTP 6 chữ số (chu kỳ 30 giây, chấp nhận lệch ±1 chu kỳ); tài khoản QT chưa đăng ký TOTP bị chuyển tới màn hình đăng ký (quét mã QR, xác nhận mã, nhận 10 mã khôi phục dùng một lần) và chưa vào được trang Quản trị; mất điện thoại thì đăng nhập bằng một mã khôi phục (còn 9 mã, người dùng nhận email cảnh báo). <br>5a. Tài khoản có cả vai trò GV và QT → mặc định vào vai trò GV, có nút "Chuyển vai trò"; mỗi lần chuyển được ghi nhật ký. |
| **Luồng ngoại lệ** | 2a. Tên đăng nhập không tồn tại hoặc mật khẩu sai → hiển thị một thông báo chung "Tên đăng nhập hoặc mật khẩu không đúng" (không nói trường nào sai), ghi nhật ký "đăng nhập thất bại", tăng bộ đếm; quay lại bước 1. <br>2b. Sai lần thứ 5 trong 15 phút → tài khoản khóa tạm 15 phút, hiển thị "Tài khoản tạm khóa do đăng nhập sai nhiều lần. Thử lại sau 15 phút hoặc dùng Quên mật khẩu" và gửi email cho chủ tài khoản; trong thời gian khóa, nhập đúng mật khẩu vẫn bị từ chối (QT, hoặc GV với SV lớp mình, mở khóa được). <br>2c. Tài khoản bị QT khóa → "Tài khoản đã bị khóa, liên hệ quản trị"; tài khoản GV thỉnh giảng quá hạn hiệu lực ở trạng thái "Hết hiệu lực" → từ chối đăng nhập. <br>3d. Mật khẩu kích hoạt quá 14 ngày → "Mật khẩu kích hoạt đã hết hạn, liên hệ giảng viên lớp học phần để được cấp lại". <br>3e. [Từ R2] Nhập sai mã TOTP 5 lần liên tiếp → tài khoản khóa tạm như luồng 2b, nhật ký ghi "xác thực hai bước thất bại"; mã đúng đã dùng bị từ chối nếu nhập lại trong cùng chu kỳ. |
| **Hậu điều kiện** | Người dùng có phiên hợp lệ với quyền theo vai trò; mọi lần đăng nhập thành công/thất bại, chuyển vai trò, khóa tạm được ghi nhật ký. Phiên GV/QT kết thúc sau 30 phút không thao tác (cảnh báo trước 2 phút); phiên SV đang làm bài không bị cắt giữa chừng. |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ2, Đ5: phần mềm phân quyền theo chức năng, chỉ người được phân quyền mới dùng chức năng. SV luôn đăng nhập bằng tài khoản cá nhân có mật khẩu, không đăng nhập chỉ bằng số báo danh. Tham số QT cấu hình: số lần sai (5), cửa sổ đếm (15 phút), thời gian khóa (15 phút), thời gian chờ phiên (30 phút), hạn mật khẩu kích hoạt (14 ngày). Mật khẩu băm Argon2id/bcrypt, chỉ HTTPS; xác thực hai bước bắt buộc cho QT từ R2 (NFR09). Luật 91/2025: xác nhận thông báo xử lý dữ liệu cá nhân trước khi dùng hệ thống. |
| **User story liên quan** | US001, US002, US005, US014, US097, US206, US210 |

*Bảng 2.19. Đặc tả Use Case Đăng nhập*

### 2.6.2. Use Case: Khai báo học phần và đề cương

| | |
|:--|:--|
| **Tên Use Case** | UC16 - Khai báo học phần và đề cương |
| **Actor** | Giảng viên |
| **Mô tả** | GV khai báo học phần, tạo phiên bản đề cương theo năm học/khóa, khai CLO và ma trận CLO–PLO (UC17), cây phần – chương – mục (UC18), thành phần đánh giá kèm cờ Thi KTHP (UC19); hệ thống soát nhất quán (UC20) rồi cho đưa đề cương vào áp dụng. Có thể nhập nhanh từ tệp JSON/Excel (UC21). |
| **Tiền điều kiện** | GV đã đăng nhập. QT đã khai danh mục khoa/bộ môn, năm học – học kỳ, khóa tuyển và bộ quy chế đánh giá theo khóa (UC08, UC10). |
| **Luồng chính** | 1. GV chọn "Học phần của tôi > Thêm học phần", nhập mã, tên tiếng Việt/tiếng Anh, số tín chỉ, phân bổ tiết (LT, TH, đồ án, tự học), số tuần, bộ môn, loại học phần, hình thức thi KTHP và bấm "Lưu". <br>2. Hệ thống kiểm tra mã học phần duy nhất và quy đổi tín chỉ – tiết, tạo học phần và gán GV làm "Chủ HP". <br>3. GV tạo phiên bản đề cương (năm học bắt đầu, khóa áp dụng, số QĐ ban hành, tệp đề cương gốc PDF/DOCX); hệ thống tạo phiên bản ở trạng thái "Nháp". <br>4. GV khai CLO (mã, nội dung, miền, mức Bloom, cờ cốt lõi), ngưỡng đạt CLO và ma trận CLO–PLO mức I/R/M/A theo CTĐT đã có trong danh mục (UC17). <br>5. GV xây cây phần – chương – mục có số tiết, tuần dạy, CLO dạy (UC18). <br>6. GV khai các thành phần đánh giá: nhóm, tên, hình thức, trọng số %, phân bổ CLO %, tuần, phạm vi chương, phương thức trực tiếp/trực tuyến, kênh (tổ chức trên hệ thống / nhập điểm từ ngoài) và bật cờ "Thi KTHP" cho thành phần thi kết thúc học phần (UC19); thành phần có cờ mang nhãn "Thi KTHP — áp quy tắc QĐ 180 cấp đề và cấp bài". <br>7. Sau mỗi lần lưu, hệ thống soát nhất quán trong ≤ 2 giây (UC20): bảng phủ CLO (vd "CLO1 = 15% · CLO2 = 35% · CLO3 = 50% → tổng 100%"), CLO mồ côi, CLO không được dạy, "kiểm tra thứ chưa dạy", quy chế đánh giá của khóa. <br>8. GV bấm "Đưa vào áp dụng"; hệ thống xác nhận không còn lỗi Chặn và chuyển phiên bản sang "Đang áp dụng". |
| **Luồng thay thế** | 1a. GV chọn "Nhập đề cương từ JSON" (UC21): hệ thống ánh xạ `meta` → học phần, `clos` → CLO, `plo_matrix` → ma trận CLO–PLO, `ke_hoach` → cây chương – mục, `danh_gia` → thành phần đánh giá, `nguong_clo` → ngưỡng đạt; hiển thị bản xem trước (vd DBS201 · 3 TC · 3 CLO · 6 chương 45 tiết LT · 5 thành phần tổng 100%); các trường lược đồ chưa có (hình thức, cờ Thi KTHP, trực tuyến) được gợi ý theo tên và gắn "Cần xác nhận", phiên bản chưa đưa vào áp dụng được cho tới khi GV xác nhận hết; tiếp tục bước 7. <br>1b. [Từ R2] GV nhập từ Excel theo mẫu (sheet HOCPHAN, CLO, PLO_MATRAN, NOIDUNG, MA_ND, DANHGIA): lỗi được liệt kê theo sheet – dòng – cột; dữ liệu ghi toàn bộ hoặc không ghi gì. <br>1c. Hình thức thi KTHP là đồ án, tiểu luận, thực hành hoặc thực tập → hệ thống thông báo "Theo QĐ 180 Đ3.1a, không lập NHCH thi KTHP cho hình thức này — đánh giá bằng rubric" và không tính chỉ tiêu ngân hàng cho học phần. <br>3a. [Từ R2] Học phần đã có phiên bản đang áp dụng → GV chọn "Sao chép cho năm học mới" (tích các khối cần chép, kèm bảng ánh xạ CLO/chương cũ → mới) hoặc "Tiếp tục áp dụng"; phiên bản cũ không thay đổi. <br>4a. CTĐT chưa có trong danh mục → GV tạo đề xuất và dán bảng PLO/PI (Mã, Nội dung); CTĐT mang nhãn "Do GV đề xuất — chờ QT xác nhận", GV đề xuất dùng được ngay cho ma trận của học phần mình, GV khác chỉ thấy sau khi QT xác nhận (UC08); ma trận CLO–PLO trống chỉ Cảnh báo, không chặn. <br>6a. GV bật cờ Thi KTHP cho thành phần thứ hai trong cùng phiên bản → Cảnh báo "Phiên bản đã có thành phần Thi KTHP: Thi cuối kỳ" kèm ô lý do bắt buộc; vẫn lưu được. <br>7a. Kết quả soát mức Cảnh báo (vd bài thi tổng hợp đo 2 CLO) → GV chọn "Chấp nhận có lý do"; lý do được lưu và in trong báo cáo soát. |
| **Luồng ngoại lệ** | 1d. Tệp JSON sai cú pháp hoặc thiếu khóa bắt buộc (`meta.ma_hp`, `meta.ten_vi`, `clos`) → báo lỗi kèm đường dẫn khóa (vd "clos[2].bloom: thiếu") và không nhập gì. <br>2a. Mã học phần đã tồn tại → "Mã học phần DBS201 đã có (chủ HP: [tên GV])" kèm nút "Gửi yêu cầu tham gia" (UC22); không tạo bản trùng. <br>2b. Số tín chỉ và số tiết không khớp quy đổi (1 TC = 15 tiết LT hoặc 30 tiết TH) → cảnh báo vàng "3 TC tương ứng 45 tiết LT quy đổi, hiện khai 40", vẫn cho lưu. <br>6b. Phân bổ CLO của một thành phần khác 100% → từ chối "Phân bổ CLO của thành phần phải bằng 100% (hiện 90%)". <br>6c. GV bỏ cờ Thi KTHP của thành phần đang được ngân hàng mục đích Thi KTHP gắn vào hoặc đã có lịch thi KTHP → chặn "Thành phần đang là căn cứ thi KTHP của: 1 ngân hàng, 2 lịch thi — hãy gỡ liên kết trước". <br>8a. Tổng trọng số các thành phần khác 100% hoặc còn lỗi Chặn → không đưa vào áp dụng, hiển thị danh sách lỗi (thanh trạng thái đỏ "Tổng trọng số 95%/100%"). <br>8b. Phiên bản đang được lớp học phần hoặc bài kiểm tra sử dụng mà GV thêm/xóa CLO, đổi trọng số hay cấu trúc chương → chặn "Phiên bản đang được dùng bởi lớp DBS201-01 — hãy tạo phiên bản mới". |
| **Hậu điều kiện** | Học phần có phiên bản đề cương "Đang áp dụng" với CLO, cây nội dung và thành phần đánh giá tổng 100%, trong đó thành phần có cờ Thi KTHP là căn cứ cho lịch thi KTHP (UC25), mục đích ngân hàng Thi KTHP (UC30) và các quy tắc QĐ 180 cấp đề, cấp bài. Mọi thay đổi được lưu lịch sử. |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ1 (ngân hàng bao quát toàn bộ đề cương), Đ3.1a (không lập NHCH cho tiểu luận, thực hành, đồ án, thực tập, khóa luận), Đ3.1d (bám sát chuẩn đầu ra học phần). Cờ Thi KTHP chỉ đặt trên thành phần đánh giá, không đặt trên bài kiểm tra; thành phần hình thức rubric vẫn gắn được cờ nhưng không có quy tắc NHCH. Quy chế theo khóa tuyển (TT 56/2026: ≥ 3 điểm thành phần, học phần < 2 TC ≥ 2; thi cuối kỳ ≥ 50%; đánh giá trực tuyến ≤ 50%) chỉ ở mức Cảnh báo, tham số do QT khai theo khóa. Ngưỡng đạt CLO mặc định (ĐX): cá nhân ≥ 5,0/10, lớp ≥ 70% SV đạt. Không xóa được CLO, chương đang được câu hỏi hoặc thành phần đánh giá tham chiếu. |
| **User story liên quan** | US008, US010, US019, US020, US021, US099, US100, US101, US102, US131, US132 |

*Bảng 2.20. Đặc tả Use Case Khai báo học phần và đề cương*

### 2.6.3. Use Case: Nhập danh sách sinh viên

| | |
|:--|:--|
| **Tên Use Case** | UC26 - Nhập danh sách sinh viên |
| **Actor** | Giảng viên |
| **Mô tả** | GV nhập danh sách sinh viên của lớp học phần từ tệp Excel; hệ thống kiểm tra từng dòng, gắn tài khoản sẵn có vào lớp và tạo tài khoản "Chưa kích hoạt" cho sinh viên mới. |
| **Tiền điều kiện** | Lớp học phần đã được tạo (UC24); GV là GV phụ trách hoặc đồng giảng của lớp. QT đã cấu hình mẫu mã SV. |
| **Luồng chính** | 1. GV mở lớp học phần, chọn "Nhập danh sách SV" và tải lên tệp .xlsx (mẫu STT, Mã SV, Họ đệm, Tên, Ngày sinh dd/mm/yyyy, Lớp sinh hoạt, Email; hoặc tệp xuất từ hệ thống đào tạo). <br>2. Hệ thống đọc tệp và đề xuất ánh xạ cột nguồn → trường đích; GV xác nhận (ánh xạ được nhớ cho lần sau). Các cột ngoài danh sách (CCCD, địa chỉ, số điện thoại…) bị bỏ qua và không được lưu. <br>3. Hệ thống kiểm tra từng dòng (mẫu mã SV, ngày sinh hợp lệ, mã lặp trong tệp, email) và đối chiếu với tài khoản có sẵn. <br>4. Hệ thống hiển thị bản xem trước kèm tổng hợp (vd "120 dòng: 112 mới · 3 đã có tài khoản · 2 đã trong lớp · 3 lỗi") và lỗi theo từng dòng. <br>5. GV bấm "Nhập". <br>6. Hệ thống gắn SV đã có tài khoản vào lớp (không tạo mới, không đổi mật khẩu) và tạo tài khoản "Chưa kích hoạt" với mật khẩu kích hoạt ngẫu nhiên 10 ký tự cho SV mới; chỉ các dòng hợp lệ được nhập. <br>7. Hệ thống hiển thị kết quả, cho tải báo cáo lỗi .xlsx và gợi ý phát phiếu tài khoản, gửi email kích hoạt (UC27). |
| **Luồng thay thế** | 1a. Thêm lẻ một SV: GV nhập mã SV; nếu SV đã có tài khoản thì gắn vào lớp, nếu chưa thì GV nhập họ tên, ngày sinh, lớp sinh hoạt, email để hệ thống tạo tài khoản "Chưa kích hoạt". <br>1b. Nhập lại tệp cập nhật ở chế độ "Đồng bộ": SV mới được thêm; SV có trong lớp nhưng không có trong tệp được liệt kê để GV chọn rút (hệ thống không tự rút). <br>1c. GV chọn "Rút khỏi lớp" cho một SV: nếu SV chưa có bài làm/điểm thì SV được gỡ khỏi lớp; nếu đã có thì không xóa dữ liệu mà chuyển "Đã rút" — SV không được giao bài kiểm tra mới, bài làm và điểm cũ giữ nguyên, hiện mờ trong bảng điểm; nhật ký ghi người thao tác, thời điểm. <br>3a. Email sai định dạng → chỉ Cảnh báo, dòng vẫn được nhập nhưng bỏ email. <br>3b. Họ tên/ngày sinh trong tệp khác dữ liệu hệ thống → Cảnh báo "lệch dữ liệu", giữ dữ liệu hệ thống. <br>6a. Lớp đang có bài kiểm tra mở → hệ thống hỏi "Cho SV này tham gia bài kiểm tra đang mở: [tên bài]?". |
| **Luồng ngoại lệ** | 1d. Tệp không đúng định dạng .xlsx hoặc lớn hơn 5 MB → từ chối tệp, không đọc dữ liệu. <br>3c. Mã SV sai mẫu, ngày sinh không hợp lệ (vd "31/02/2006") hoặc mã SV lặp → báo lỗi đúng dòng (vd "Dòng 5, 12: mã SV0007 bị lặp"); các dòng lỗi không được nhập. |
| **Hậu điều kiện** | Lớp có danh sách SV; SV mới có tài khoản "Chưa kích hoạt" chờ kích hoạt (UC02); thao tác nhập, thêm, rút được ghi nhật ký. |
| **Quy tắc nghiệp vụ** | Tối thiểu hóa dữ liệu cá nhân (Luật 91/2025): chỉ lưu mã SV, họ tên, ngày sinh, lớp sinh hoạt, email. Mẫu mã SV (biểu thức chính quy) do QT cấu hình. Mật khẩu kích hoạt hết hạn sau 14 ngày; GV không bao giờ xem được mật khẩu do SV tự đặt. Tệp .xlsx ≤ 5 MB, nhập theo giao dịch (NFR19). |
| **User story liên quan** | US012, US013, US022, US023 |

*Bảng 2.21. Đặc tả Use Case Nhập danh sách sinh viên*

### 2.6.4. Use Case: Soạn câu hỏi

| | |
|:--|:--|
| **Tên Use Case** | UC31 - Soạn câu hỏi |
| **Actor** | Giảng viên (chủ ngân hàng hoặc được chia sẻ quyền Đồng soạn) |
| **Mô tả** | GV soạn câu hỏi mọi dạng (trắc nghiệm một đáp án, nhiều đáp án, đúng/sai nhiều ý, trả lời ngắn, ghép cặp, sắp thứ tự, câu chùm, tự luận, vấn đáp) kèm siêu dữ liệu; hệ thống soát tự động (UC34), cấp mã câu bất biến và quản lý phiên bản. |
| **Tiền điều kiện** | Ngân hàng đã được tạo theo học phần, loại và mục đích, gắn phiên bản đề cương (UC30). Hồ sơ cấu hình hiệu lực (lớp Trường hoặc hồ sơ học phần) đã xác định. |
| **Luồng chính** | 1. GV mở ngân hàng, chọn "Thêm câu" và chọn dạng câu (danh sách dạng lọc theo hồ sơ và mục đích ngân hàng). <br>2. GV soạn câu dẫn, dữ kiện, phương án bằng trình soạn có LaTeX, ảnh, bảng; bấm "Xem trước" để xem như SV trên máy tính và điện thoại rộng 360 px. <br>3. GV khai đáp án (và luật chấm với dạng chấm từng phần; đáp án chia ý – điểm với câu tự luận, vấn đáp). <br>4. GV khai siêu dữ liệu: chương/mục, CLO, mức độ khó (mã M1–M4), Bloom, điểm, thời gian trả lời, giải thích, phân tích từng phương án nhiễu, nguồn, cờ "không đảo phương án" và các thuộc tính mở rộng theo hồ sơ học phần. <br>5. GV bấm "Lưu". <br>6. Hệ thống chạy các quy tắc phạm vi Câu (UC34) trong ≤ 1 giây và hiển thị lỗi ngay tại trường (viền đỏ = Chặn, vàng = Cảnh báo) kèm mã quy tắc. <br>7. Hệ thống cấp mã câu bất biến theo mẫu của hồ sơ (vd `DBS201-C2-001`), lưu câu ở trạng thái "Nháp", phiên bản v1, ghi người soạn và thời điểm; mức độ khó hiển thị theo hình thức (M1 là "Tương đối dễ" với câu trắc nghiệm, "Dễ" với câu tự luận; M2–M4 là "Trung bình", "Tương đối khó", "Khó"). |
| **Luồng thay thế** | 1a. Ngân hàng mục đích Thi KTHP và tham số "dạng TN khác được phép" đang tắt (mặc định) → dạng "Nhiều đáp án", "Đúng/sai nhiều ý" không hiện, kèm chú thích "QĐ 180 Đ3.2b: thi KTHP chỉ dùng TN 1 đáp án"; ở ngân hàng mục đích "Kiểm tra thành phần" các dạng này hiện bình thường và câu được gắn nhãn "ĐX". <br>1b. [Từ R2] Câu chùm (hồ sơ học phần đã bật): GV nhập dữ kiện chung, thời gian đọc và 3–5 câu con, mỗi câu con có siêu dữ liệu riêng; hệ thống cấp mã chùm (vd `CH-C5-001`) và mã câu con, hiển thị "dấu chân" chùm và tổng thời gian. <br>3a. Câu đúng/sai 4 ý: dùng thang mặc định đúng 1/2/3/4 ý → 0,1/0,25/0,5/1 × điểm câu; GV sửa được thang và thang được ghi vào phiên bản câu. <br>5a. Sửa nội dung câu đã có → hệ thống tạo phiên bản mới (v2, v3…), mã câu giữ nguyên; đề đã khóa vẫn dùng phiên bản cũ; nếu câu đang "Đã duyệt" thì phiên bản mới ở "Nháp" và phiên bản đã duyệt tiếp tục được rút vào đề cho tới khi bản mới được duyệt. <br>5b. Chỉ sửa trường phân loại (chương, CLO, mức độ khó, MA_ND) → không tạo phiên bản nội dung mới, chỉ ghi nhật ký giá trị cũ → mới. <br>6a. [Từ R2] Câu gần trùng với câu có sẵn (độ tương đồng ≥ 0,80) → cảnh báo "Gần trùng với A-C1-013 (86 %)" kèm so sánh; GV chọn vẫn lưu, khai "không chung đề" hoặc hủy. |
| **Luồng ngoại lệ** | 2a. Ảnh lớn hơn 5 MB hoặc không phải PNG/JPG/SVG/WebP → từ chối kèm giới hạn; thẻ `<script>` trong nội dung dán vào bị loại bỏ khi lưu. <br>4a. Thời gian trả lời bằng 0 hoặc lớn hơn 3600 giây → "Thời gian trả lời phải trong khoảng 1–3600 giây". <br>5c. Ngân hàng mục đích Thi KTHP đang đóng băng (từ 30 ngày trước ngày thi KTHP của lớp — UC41) → từ chối thêm/sửa/duyệt câu "Ngân hàng đang đóng băng đến hết 20/12/2026 (QĐ 180 Đ4.2)"; GV chỉ sửa được qua "Sửa sai sót (QĐ 180 Đ6a)" với lý do ≥ 20 ký tự, hệ thống ghi nhật ký và sinh "Thông báo chỉnh sửa" để gửi P. KT&ĐBCL. <br>6b. Câu trắc nghiệm có dưới 4 phương án → Chặn "QĐ 180: câu TN phải có ít nhất 4 phương án"; câu chỉ lưu được ở "Nháp" kèm cờ lỗi. <br>6c. Câu một đáp án có 0 hoặc từ 2 phương án đúng → không cho lưu "Câu một đáp án phải có đúng 1 phương án đúng"; hai phương án trùng nội dung → Chặn "Phương án B và C trùng nội dung". <br>6d. Câu tự luận có tổng điểm các ý khác điểm câu → Chặn "Tổng điểm các ý (2,75) khác điểm câu (3,0)"; ý dưới 0,1 điểm → Chặn "Ý nhỏ nhất 0,1 điểm (QĐ 180 Đ3.2a)". <br>6e. Thiếu CLO → câu vẫn lưu ở "Nháp" nhưng báo Chặn "Thiếu CLO", không gửi phản biện hay duyệt được; công thức LaTeX sai cú pháp → đánh dấu đỏ "Công thức không hợp lệ". |
| **Hậu điều kiện** | Câu được lưu ở "Nháp" với mã bất biến, phiên bản và kết quả soát; sẵn sàng để duyệt (UC35) hoặc gửi phản biện (UC36). |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ3.2b: câu trắc nghiệm ≥ 4 phương án, chỉ 1 đáp án đúng; các dạng trắc nghiệm khác tắt cho ngân hàng Thi KTHP (VĐM06). QĐ 180 Đ3.2a: câu tự luận chia nhiều ý, ý nhỏ nhất 0,1 điểm. QĐ 180 Đ3.1c: câu hỏi phải có đáp án. Mức độ khó lưu mã M1–M4, nhãn hiển thị theo hình thức (VĐM05). Mã câu không bao giờ tái dùng, kể cả khi câu bị Loại bỏ. Phiên bản đã được bài làm tham chiếu là bất biến. Số phương án tối đa mặc định 6. |
| **User story liên quan** | US026, US029, US030, US031, US032, US033, US034, US046, US136, US137, US143, US185 |

*Bảng 2.22. Đặc tả Use Case Soạn câu hỏi*

### 2.6.5. Use Case: Nhập câu hỏi từ tệp

| | |
|:--|:--|
| **Tên Use Case** | UC32 - Nhập câu hỏi từ tệp (Word, Excel, .md, Moodle XML/GIFT/Aiken) |
| **Actor** | Giảng viên |
| **Mô tả** | GV nhập hàng loạt câu hỏi từ Word soạn theo ký hiệu (kiểu Trắc nghiệm 2.0) hoặc Excel (rút gọn kiểu KTest hoặc đủ cột); từ R2 hỗ trợ thêm tệp .md theo mẫu DBS201, từ R3 Moodle XML/GIFT/Aiken. Hệ thống xem trước, báo lỗi từng dòng/câu và chỉ lưu khi GV xác nhận. |
| **Tiền điều kiện** | Ngân hàng đích đã được tạo (UC30); GV là chủ hoặc có quyền Đồng soạn; ngân hàng không trong thời gian đóng băng (UC41). |
| **Luồng chính** | 1. GV chọn "Nhập câu hỏi" và định dạng tệp; có thể bấm "Tải mẫu" (mẫu Word sinh sẵn khung; mẫu Excel rút gọn hoặc đầy đủ sinh theo hồ sơ học phần, có danh sách chọn). <br>2. GV tải tệp lên (Excel tối đa 2.000 dòng/lần; ảnh đi kèm trong gói .zip). <br>3. Hệ thống phân tích tệp: với Word, nhận dạng phương án `[<$>]`, phương án tô đỏ = đáp án đúng, tô đỏ + gạch chân = đúng và không đảo, ký hiệu mức `[D]`/`[TB]`/`[K]`; với Excel, ánh xạ cột; chuyển công thức Equation (OMML) sang LaTeX và lưu ảnh nhúng. <br>4. Hệ thống đề xuất bảng ánh xạ ký hiệu mức sang mức độ khó (mặc định `[D]` → M1, `[TB]` → M2, `[K]` → M3); vì ký hiệu của Trắc nghiệm 2.0 là mức nhận thức (nhận biết/thông hiểu/vận dụng) chứ không phải độ khó, GV phải xem và xác nhận (hoặc sửa) bảng ánh xạ; chưa xác nhận thì nút "Lưu" bị vô hiệu. <br>5. Hệ thống chạy soát phạm vi Câu (UC34) và hiển thị màn xem trước: số dòng/câu hợp lệ, lỗi, cảnh báo và 10 câu đầu dạng thẻ câu. <br>6. GV xem báo cáo lỗi (tải được Excel có tô màu ô lỗi) và chọn "Nhập các dòng hợp lệ". <br>7. Hệ thống lưu các câu hợp lệ ở trạng thái "Nháp", cấp mã bất biến và hiển thị báo cáo nhập. |
| **Luồng thay thế** | 2a. Tệp Excel rút gọn kiểu KTest (không có cột chương, độ khó) → GV đặt giá trị mặc định cho cả lô (vd chương C2, độ khó M2) trước khi lưu; câu thiếu CLO được gắn cờ "cần bổ sung siêu dữ liệu". <br>2b. [Từ R2] Tệp .md theo mẫu bản ghi DBS201 (hồ sơ DBS201 đã nạp) → nhập đủ các trường của hồ sơ; trạng thái "Đang dùng" trong tệp được ánh xạ sang "Đã duyệt", kỳ đã dùng lưu vào lịch sử dùng ngoài hệ thống. <br>2c. [Từ R3] Moodle XML/GIFT/Aiken → dạng câu chưa hỗ trợ được liệt kê "bỏ qua — dạng chưa hỗ trợ". <br>2d. [Từ R2] Tệp là đề tự luận kèm đáp án theo mẫu PL3/PL4 → dùng chức năng nhập đề tự luận của ngân hàng đề (UC48): mỗi "Đề số" thành một đề Nháp, mỗi câu thành câu tự luận chia ý – điểm. <br>3a. [Từ R2] Word có câu cha `[<#>]` kèm câu con → nếu hồ sơ đã bật câu chùm thì tạo 1 chùm và các câu con; nếu chưa bật thì báo "Hồ sơ HP chưa bật câu chùm" và không nhập khối đó. <br>5a. Hai dòng trùng hoàn toàn trong tệp → dòng sau đánh dấu "Trùng hoàn toàn với dòng 14" và mặc định không nhập. <br>6a. GV chọn "Hủy" → không câu nào được lưu. |
| **Luồng ngoại lệ** | 3b. Câu Word không có phương án tô đỏ hoặc có 2 phương án tô đỏ trong câu một đáp án → báo "Câu 30: không xác định được đáp án đúng", "Câu 31: có 2 đáp án đúng trong câu một đáp án" kèm 50 ký tự đầu câu dẫn. <br>3c. Excel: đáp án không trỏ tới phương án có thật hoặc chương không có trong đề cương → báo "Dòng 37 – cột Đáp án – 'E' không trỏ tới phương án có thật", "Dòng 52 – cột CHUONG – 'C9' không có trong đề cương". <br>3d. Công thức không chuyển được sang LaTeX → giữ dạng ảnh và gắn Cảnh báo "công thức dạng ảnh". <br>3e. Mã câu trong tệp trùng mã đã cấp (kể cả câu Loại bỏ) → "Mã đã tồn tại (Loại bỏ) — không tái dùng"; mặc định bỏ qua dòng trùng mã, không ghi đè (cập nhật hàng loạt qua Excel: VĐM28). |
| **Hậu điều kiện** | Các câu hợp lệ được thêm vào ngân hàng ở "Nháp" với mã bất biến; báo cáo nhập được lưu; câu thiếu siêu dữ liệu được gắn cờ để GV bổ sung. |
| **Quy tắc nghiệp vụ** | Câu nhập từ tệp phải qua cùng bộ soát như câu soạn tay (QĐ 180 Đ3.2b: ≥ 4 phương án, 1 đáp án đúng). Ký hiệu nhận dạng Word và bảng ánh xạ mức khai trong hồ sơ, thay đổi không cần sửa mã nguồn (VĐM05). Tệp .xlsx ≤ 5 MB, ≤ 2.000 dòng/lần, nhập 2.000 dòng ≤ 10 giây (NFR03, NFR19). |
| **User story liên quan** | US038, US039, US142, US143, US186, US211 |

*Bảng 2.23. Đặc tả Use Case Nhập câu hỏi từ tệp*

### 2.6.6. Use Case: Soát tuân thủ và xuất hồ sơ QĐ 180

| | |
|:--|:--|
| **Tên Use Case** | UC38 - Soát tuân thủ và xuất hồ sơ QĐ 180 |
| **Actor** | Giảng viên |
| **Mô tả** | GV soát toàn ngân hàng theo bộ quy tắc hiệu lực (lớp Trường theo QĐ 180 và hồ sơ học phần), xem bảng tiến độ lấp ngân hàng so với định mức, rồi xuất hồ sơ theo mẫu QĐ 180 ra Word để trình ký ngoài hệ thống: PL3, PL4, PL5 (R1); PL1, PL2, PL6, PL8, PL12, PL13 (R2). PL10 lập ở UC39. |
| **Tiền điều kiện** | Ngân hàng đã có câu. QT đã đặt tham số lớp Trường và bộ quy tắc soát (UC09) và, nếu có, nạp mẫu Word các phụ lục vào thư viện mẫu xuất (UC11). Hồ sơ học phần (nếu có) đã lập (UC37). |
| **Luồng chính** | 1. GV mở ngân hàng và bấm "Soát toàn ngân hàng". <br>2. Hệ thống chạy mọi quy tắc phạm vi Câu và Ngân hàng đang hiệu lực (≤ 30 giây với 200 câu) và trả báo cáo: tổng lỗi theo mức và theo quy tắc; danh sách "mã câu – quy tắc – mức – thông điệp", mỗi dòng có liên kết mở câu tại đúng trường lỗi; báo cáo xuất được Excel. Với ngân hàng mục đích Thi KTHP, báo cáo có thêm 4 quy tắc cấp ngân hàng NH-01…NH-04 ở mức Cảnh báo. <br>3. GV lọc báo cáo (vd "Mức = Chặn, quy tắc = CH-01") và mở từng câu để sửa; câu sửa xong và lưu tự biến mất khỏi báo cáo. <br>4. GV mở "Bảng tiến độ lấp ngân hàng". <br>5. Hệ thống hiển thị số câu "Đã duyệt" so với định mức (vd ngân hàng trắc nghiệm Thi KTHP của học phần 3 TC: "180/300 câu (60 %)"), cơ cấu độ khó thực tế 33/39/19/8 % so với cơ cấu ngân hàng ~25/35/25/15 % (mức lệch quá ± 5 điểm % mang Cảnh báo, tô vàng), số câu cần thêm từng mức (15/35/40/30), số câu theo chương so với tỷ lệ số tiết; mọi chỉ báo định mức chỉ ở mức Cảnh báo, không chặn thao tác nào. <br>6. GV chọn "Xuất hồ sơ QĐ 180" và chọn phụ lục: PL5 với ngân hàng trắc nghiệm; PL3, PL4 với ngân hàng đề tự luận (UC48). <br>7. Hệ thống điền dữ liệu vào mẫu lấy từ thư viện mẫu xuất: PL5 có phần đầu (học phần, mã, số TC, GV biên soạn, học kỳ), 4 nhóm mức M1–M4 ghi nhãn trắc nghiệm, mỗi nhóm có số câu, tỷ lệ %, thời gian trả lời phút/câu, từng câu có phương án và đáp án; PL3/PL4 lập theo từng "Đề số" (mỗi đề một phần ngắt trang: "Đề số", thời gian làm bài, "Được/Không được sử dụng tài liệu", "Câu n: (… điểm)", đáp án từng ý và điểm, tổng 10 điểm). <br>8. GV tải tệp .docx; công thức là Equation sửa được, ảnh đúng vị trí; thao tác xuất được ghi nhật ký. |
| **Luồng thay thế** | 2a. Hồ sơ vừa đổi phiên bản → hệ thống hiển thị "Kết quả soát đã cũ so với hồ sơ v4 — chạy lại?"; kết quả cũ gắn nhãn phiên bản hồ sơ đã dùng. <br>2b. Quy tắc Chặn mới làm một số câu "Đã duyệt" vi phạm → các câu này không bị tự đổi trạng thái mà gắn cờ "vi phạm quy tắc mới" trên danh sách và bảng tiến độ để GV quyết định (VĐM27). <br>3a. Câu chỉ còn Cảnh báo khi duyệt → GV xác nhận từng cảnh báo và nhập lý do ≥ 10 ký tự; báo cáo hiển thị "Cảnh báo đã chấp nhận". <br>5a. Ngân hàng mục đích "Kiểm tra thành phần" → các chỉ báo định mức QĐ 180 chỉ hiện dạng thông tin tham khảo, không Cảnh báo. <br>5b. Có ma trận Đã chốt và mục tiêu n đề gốc không trùng câu → mỗi ô hiển thị "cần/đề – mục tiêu (× n) – đã có – Nháp/Chờ phản biện – còn thiếu" và dòng "Số đề gốc không trùng câu tối đa hiện tại = 2, do ô C2 · Tương đối dễ (45/60)". <br>5c. Ngân hàng vấn đáp mục đích Thi KTHP → Cảnh báo "Chưa đạt: cần > 50 câu (thiếu 9)"; ngân hàng tự luận → số đề trong ngân hàng đề so với định mức ≥ 5 đề/TC. <br>6a. [Từ R2] GV xuất PL1, PL2, PL6, PL8: PL1 điền tên, mã học phần, số TC, hình thức thi và tháng hoàn thành; PL2 là bảng phân công biên soạn (từng GV, "từ câu … đến câu …" hoặc "từ đề … đến đề …", số câu/đề); PL8 mỗi câu một bảng 6 tiêu chí, mỗi tiêu chí có cột "Nhận xét" và "Đề nghị sửa", kèm ô "Mức độ khó" và "Kết luận" để trống cho người phản biện; PL6 lập cho từng "Đề số" tự luận. <br>6b. GV cần PL10 → thực hiện UC39 (R2): số câu, tỷ lệ theo M1–M4, thời gian trả lời ngắn nhất/dài nhất/trung bình theo mức, mục D điền sẵn từ 1–3 ma trận Đã chốt, đề nghị bổ sung theo chương. <br>6c. [Từ R2] GV xuất PL12 (bàn giao) và PL13 (phương án đề theo lớp học phần, lấy từ lịch thi KTHP của lớp và mục D của PL10); chưa có biên bản nghiệm thu thì hiện cảnh báo "Chưa có biên bản nghiệm thu" nhưng vẫn cho xuất. <br>7a. GV chọn "gồm cả câu chưa duyệt" → tệp có dấu chìm "DỰ THẢO", câu chưa duyệt được đánh dấu (mặc định chỉ xuất câu "Đã duyệt"). <br>7b. Hồ sơ học phần khai cơ cấu ngân hàng riêng (vd 40/30/20/10) hoặc thang độ khó riêng → PL5, PL10 và bảng tiến độ quy về M1–M4 theo ánh xạ và gắn nhãn "khác định mức Trường". |
| **Luồng ngoại lệ** | 6d. Không có câu/đề nào thỏa điều kiện xuất → "Không có câu nào để xuất", không tạo tệp. <br>7c. Thư viện mẫu xuất chưa có mẫu Trường cho phụ lục → dùng mẫu mặc định kèm cảnh báo "Chưa có mẫu PL5 chính thức của Trường". |
| **Hậu điều kiện** | Có báo cáo soát gắn phiên bản hồ sơ; bảng tiến độ cập nhật; các tệp phụ lục được xuất (chân trang ghi phiên bản mẫu) và ghi nhật ký. Sau khi phản biện, nghiệm thu và ký ngoài hệ thống, GV đính kèm bản scan và ghi nhận kết luận (UC40). |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ3.2b: cơ cấu ~25/35/25/15 là cơ cấu của **ngân hàng** trắc nghiệm (không phải của từng đề), khoảng 100 câu/TC; Đ3.2a: ≥ 5 đề tự luận/TC; Đ3.2c: > 50 câu vấn đáp/học phần. Quy tắc cấp ngân hàng chỉ áp cho mục đích Thi KTHP, ở mức Cảnh báo vì QĐ 180 ghi "khoảng"; dung sai ±5 điểm % là ĐX (VĐM03). Chỉ câu "Đã duyệt" được đếm vào "đã có". Hồ sơ học phần chỉ được siết, không được nới quy tắc Chặn có cờ khóa của lớp Trường. Đ3.1c: biểu mẫu thống nhất toàn Trường — mẫu lấy từ thư viện mẫu xuất (UC11). PL7, PL9 (Hội đồng khoa) và PL11 (P. KT&ĐBCL) không xuất ở giai đoạn này, chỉ đính kèm bản scan (UC40). |
| **User story liên quan** | US027, US028, US037, US040, US042, US043, US145, US209, US213 |

*Bảng 2.24. Đặc tả Use Case Soát tuân thủ và xuất hồ sơ QĐ 180*

### 2.6.7. Use Case: Ghi nhận biên bản duyệt, nghiệm thu ngoài hệ thống

| | |
|:--|:--|
| **Tên Use Case** | UC40 - Ghi nhận biên bản duyệt, nghiệm thu ngoài hệ thống |
| **Actor** | Giảng viên |
| **Mô tả** | Phản biện, nghiệm thu và duyệt theo QĐ 180 diễn ra ngoài hệ thống ở giai đoạn này. GV đính kèm biên bản đã ký (phản biện PL6/PL8, nghiệm thu của Hội đồng khoa PL7/PL9, Trưởng bộ môn duyệt) cho câu, đề hoặc ma trận và nhập kết luận; hệ thống cập nhật trạng thái, gắn nhãn nghiệm thu và dùng nhãn này làm điều kiện để đề thi KTHP được phát hành. |
| **Tiền điều kiện** | Ngân hàng có câu, đề hoặc ma trận cần ghi nhận; hồ sơ đã được xuất (UC38) và ký ngoài hệ thống. |
| **Luồng chính** | 1. GV mở mục "Hồ sơ minh chứng" của ngân hàng và chọn "Ghi nhận biên bản". <br>2. GV nhập loại biên bản (phản biện PL6/PL8 / nghiệm thu Hội đồng khoa PL7 (tự luận) hoặc PL9 (trắc nghiệm) / Trưởng bộ môn duyệt), phạm vi (câu, đề hoặc ma trận), ngày, số biên bản, người hoặc hội đồng ký, kết luận chung và tải tệp scan. <br>3. Hệ thống lưu bản ghi và tệp vào "Hồ sơ minh chứng". <br>4. Với phạm vi câu, GV nhập bảng kết luận từng câu (mã câu, Đạt / Cần sửa / Loại bỏ, ghi chú) — vd 120 câu của biên bản PL9 số 12/BB — và bấm "Áp dụng". <br>5. Hệ thống soát lại từng câu (UC34) rồi áp kết luận: câu "Đạt" không còn lỗi Chặn → "Đã duyệt", mang nhãn "Đã nghiệm thu — BB số 12/BB" (thay nhãn "Duyệt nội bộ — chưa nghiệm thu" nếu có); "Cần sửa" → "Cần sửa" kèm ghi chú; "Loại bỏ" → "Loại bỏ". <br>6. Hệ thống hiển thị kết quả áp dụng; thẻ câu/đề có liên kết tới biên bản đã duyệt nó. |
| **Luồng thay thế** | 2a. Phạm vi đề: đề tự luận Đã chốt "Đề số 03" thuộc thành phần có cờ Thi KTHP được đính kèm PL7 kết luận "Đạt" → đề mang nhãn "Đã nghiệm thu — BB số …". <br>2b. Phạm vi ma trận: ma trận Đã chốt được đính kèm biên bản Trưởng bộ môn duyệt → ma trận mang nhãn "Đã duyệt ngoài hệ thống — BB số …". <br>2c. [Từ R2] Loại "Rà soát tổng thể" ngày 15/09/2026 → ngân hàng hiển thị "Rà soát gần nhất: 15/09/2026 — hạn kế tiếp: 15/09/2028"; bảng kết luận Giữ / Cần sửa / Loại bỏ được áp như bước 5 và bản ghi hiển thị thống kê (vd "Giữ 30 · Cần sửa 7 · Loại bỏ 3"). <br>4a. GV duyệt câu thuộc ngân hàng mục đích Thi KTHP khi chưa có biên bản (UC35) → chọn "Duyệt nội bộ — chưa nghiệm thu": câu chuyển "Đã duyệt" với nhãn này và dùng được cho bài không thuộc thi KTHP; nhãn được thay khi GV áp một biên bản kết luận "Đạt" cho câu. |
| **Luồng ngoại lệ** | 2d. Tệp không phải PDF/JPG/PNG hoặc lớn hơn 20 MB → từ chối tệp. <br>5a. Câu còn lỗi Chặn → giữ nguyên trạng thái và được liệt kê; dòng có mã không tồn tại → "Không tìm thấy mã", các dòng khác vẫn được áp dụng. <br>6a. GV chuyển một đề thuộc thi KTHP chưa có biên bản kết luận "Đạt" (PL7/PL9 hoặc Trưởng bộ môn duyệt) sang "Đã phát hành" → từ chối "Đề thi KTHP chưa có biên bản nghiệm thu/duyệt (QĐ 180 Đ3.1c)". <br>6b. GV cố xóa biên bản đã áp dụng → không cho xóa, chỉ cho đánh dấu "thay thế bởi" một biên bản mới. |
| **Hậu điều kiện** | Biên bản và kết luận được lưu làm minh chứng không xóa được; câu, đề, ma trận mang nhãn nghiệm thu/duyệt; đề thi KTHP đủ điều kiện phát hành; câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" tiếp tục bị loại khỏi nguồn rút đề thi KTHP. |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ4.1c–f: phản biện (PL6, PL8), thẩm định, Hội đồng KH&ĐT khoa nghiệm thu (PL7, PL9), Trưởng bộ môn duyệt; Đ4.2: rà soát tổng thể 2 năm/lần. Giai đoạn này không làm luồng duyệt nhiều cấp trên phần mềm (E12). Ghi nhận biên bản không vượt qua được lỗi Chặn (US040). Câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" bị Chặn khi rút vào đề thuộc thi KTHP (US051, US054). |
| **User story liên quan** | US035, US040, US146, US212 |

*Bảng 2.25. Đặc tả Use Case Ghi nhận biên bản duyệt, nghiệm thu ngoài hệ thống*

### 2.6.8. Use Case: Lập ma trận đề

| | |
|:--|:--|
| **Tên Use Case** | UC42 - Lập ma trận đề (bảng đặc tả) |
| **Actor** | Giảng viên |
| **Mô tả** | GV lập ma trận đề cho một thành phần đánh giá bằng cách chọn các chiều (CLO, chương, mức độ khó, Bloom, loại câu, thuộc tính mở rộng) và khai số câu, điểm từng ô; hệ thống kiểm tra theo QĐ 180 và hồ sơ học phần rồi cho chốt ma trận. |
| **Tiền điều kiện** | Đề cương đang áp dụng có CLO, cây chương và thành phần đánh giá (UC16); học phần có ngân hàng câu hỏi; hồ sơ cấu hình hiệu lực đã xác định. |
| **Luồng chính** | 1. GV chọn thành phần đánh giá (vd "Thi cuối kỳ", trắc nghiệm, có cờ Thi KTHP) và bấm "Tạo ma trận". <br>2. GV chọn tối đa 3 chiều chính (vd "Chương × Độ khó"), bộ lọc chung (vd loại câu = trắc nghiệm một đáp án) và lưới biên nếu cần. <br>3. Hệ thống dựng lưới theo mức M1–M4 (hoặc thang riêng của hồ sơ học phần), vd 5 hàng × 4 cột; mỗi ô có trường "Số câu" và "Điểm/câu". <br>4. GV bấm "Gợi ý theo số tiết" hoặc "Gợi ý theo trọng số CLO"; hệ thống phân bổ số câu theo phương pháp phần dư lớn nhất (tổng luôn bằng số câu của đề, vd 5/10/10/10/15 câu cho các chương 4/8/8/8/12 tiết) và giữ nguyên các ô GV đã ghim. <br>5. GV chỉnh số câu, điểm từng ô; dòng tổng và cột tổng cập nhật tức thì. <br>6. GV bấm "Kiểm tra"; hệ thống kiểm số câu, tổng điểm, độ phủ CLO, cơ cấu độ khó so với cấu trúc đề của bộ môn (nếu hồ sơ khai), độ lệch so với thời lượng giảng dạy và trả danh sách Chặn/Cảnh báo. <br>7. Khi không còn lỗi Chặn, GV bấm "Chốt ma trận"; ma trận chuyển "Đã chốt" với phiên bản v1. |
| **Luồng thay thế** | 1a. Sao chép ma trận từ kỳ trước → ma trận mới ở "Nháp"; giá trị chiều không còn trong đề cương mới (CLO đổi mã, chương bị gộp) được tô đỏ để GV ánh xạ lại trước khi chốt. <br>2a. [Từ R2] Hồ sơ học phần có thuộc tính mở rộng KHOI (A/B1/B2 gắn CLO) → nhãn hàng hiển thị CLO suy ra (A → CLO2, B1/B2 → CLO3); lưới biên "KHOI × Chương" được lưu như ràng buộc tổng theo hàng/cột, không sinh thêm ô. <br>6a. Hồ sơ học phần khai "cấu trúc đề của bộ môn" cho thành phần (vd cơ cấu 30/40/20/10) mà ma trận có 40/30/20/10 → Cảnh báo "Cơ cấu độ khó khác cấu trúc bộ môn: M1 40% so với 30%; M2 30% so với 40%" kèm ô lý do bắt buộc; lý do được in vào bản GV của đề. Hồ sơ không khai cấu trúc đề → chỉ hiện thông tin so sánh với cơ cấu ngân hàng ~25/35/25/15, không cảnh báo, không chặn. <br>6b. Thành phần không có cờ Thi KTHP (vd "Kiểm tra TN giữa kỳ (thành phần 4)") → quy tắc 30–50 câu chỉ hiển thị dạng thông tin; quy tắc tổng điểm, độ phủ CLO và so sánh với cấu trúc đề của bộ môn vẫn áp dụng. <br>6c. Chương có tỷ lệ câu lệch quá 10 điểm % so với tỷ lệ tiết → Cảnh báo "Chương X lệch thời lượng giảng dạy: 30% câu / 15% tiết", vẫn cho lưu. <br>7a. Sửa ma trận "Đã chốt" đã có đề sinh ra → hệ thống tạo v2 ở "Nháp", v1 giữ nguyên và các đề cũ vẫn trỏ v1; ma trận ở trạng thái "Khóa" (đã có đề phát hành) chỉ cho "Tạo phiên bản mới". <br>7b. Trưởng bộ môn duyệt ma trận ngoài hệ thống → GV ghi nhận biên bản (UC40), ma trận mang nhãn "Đã duyệt ngoài hệ thống — BB số …". |
| **Luồng ngoại lệ** | 2b. Chọn chiều chính thứ 4 → từ chối "Ma trận chính tối đa 3 chiều; chiều còn lại hãy khai dạng lưới biên hoặc bộ lọc". <br>5a. Số câu âm hoặc lẻ thập phân, điểm/câu không là bội của bước điểm (mặc định 0,01) → ô báo lỗi đỏ, ma trận không lưu được. <br>6d. Thành phần có cờ Thi KTHP, hình thức trắc nghiệm, ma trận 28 câu → Chặn "Đề TN thi KTHP phải có 30–50 câu (QĐ 180 Đ5)", nút "Chốt ma trận" bị vô hiệu; tổng điểm 9,8 trên thang 10 → Chặn "Tổng điểm 9,8 ≠ 10"; CLO của thành phần không có ô nào đo → Chặn "CLO3 của thành phần đánh giá chưa được đo"; ô gắn CLO không thuộc thành phần → Cảnh báo. |
| **Hậu điều kiện** | Ma trận ở trạng thái "Đã chốt", có phiên bản, là đầu vào cho sinh đề tự động (UC44), lập đề thủ công (UC45) và mục D của PL10 (UC39). |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ5: đề trắc nghiệm thi KTHP 30–50 câu tùy số tín chỉ (chỉ khi thành phần có cờ Thi KTHP); Đ3.1d: bám đề cương và chuẩn đầu ra. Cơ cấu ~25/35/25/15 là cơ cấu của ngân hàng (Đ3.2b), không áp làm mức Chặn cho đề; cơ cấu độ khó của đề do bộ môn quy định (Đ5) và chỉ Cảnh báo khi lệch cấu trúc đã khai; không dùng mức "Chặn — cho phép ngoại lệ" (VĐM03). Ma trận chính tối đa 3 chiều. Trạng thái: Nháp → Đã chốt → Khóa (tự động khi có đề phát hành). Mức Chặn/Cảnh báo lấy từ bộ quy tắc Trường (US027) và hồ sơ học phần (US028). |
| **User story liên quan** | US028, US041, US047, US048, US104 |

*Bảng 2.26. Đặc tả Use Case Lập ma trận đề*

### 2.6.9. Use Case: Sinh đề tự động theo ma trận

| | |
|:--|:--|
| **Tên Use Case** | UC44 - Sinh đề tự động theo ma trận |
| **Actor** | Giảng viên |
| **Mô tả** | Hệ thống rút ngẫu nhiên có seed các câu "Đã duyệt" thỏa ma trận và ràng buộc cấp đề để tạo một hoặc nhiều đề gốc; mỗi đề được sinh mã đề (UC46: trộn câu và phương án, đáp án theo mã) rồi GV soát và chốt đề (UC47). Với bài GV tự tổ chức, GV chọn đề chính thức và dự bị (UC49); với thi KTHP, GV chỉ xuất bộ đề để bàn giao cho P. KT&ĐBCL. |
| **Tiền điều kiện** | Ma trận ở trạng thái "Đã chốt" (UC42); ràng buộc cấp đề đã khai (UC43); ngân hàng có câu "Đã duyệt". |
| **Luồng chính** | 1. GV mở ma trận và bấm "Kiểm tra khả thi" (UC43). <br>2. Hệ thống tính số câu khả dụng mỗi ô (câu "Đã duyệt", sau khi loại câu đã dùng ở k kỳ gần nhất; với ma trận của thành phần có cờ Thi KTHP còn loại câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu") và báo "Khả thi — tối đa n đề gốc không trùng câu". <br>3. GV nhập số đề cần sinh, tỷ lệ không trùng tối thiểu giữa từng cặp đề, seed (tùy chọn) và bấm "Sinh đề". <br>4. Hệ thống rút câu theo từng ô và áp các ràng buộc Chặn: ngân sách thời gian (Σ thời gian ≤ thời lượng, thay câu nặng bằng câu nhẹ hơn cùng ô), quan hệ "không chung đề", câu đã dùng gần đây, tỷ lệ không trùng; đề 50 câu hoàn tất ≤ 5 giây. <br>5. Hệ thống lưu mỗi đề ở "Nháp" kèm seed, phiên bản ma trận, phiên bản thuật toán, phiên bản từng câu, người sinh, thời điểm; hiển thị báo cáo (số câu theo ô, tổng thời gian, ràng buộc Cảnh báo chưa thỏa, số câu bị loại vì nhãn "Duyệt nội bộ", ma trận số câu chung giữa từng cặp đề). <br>6. GV xem đề; nếu cần thì "Thay câu" bằng câu khác cùng ô hoặc ghim câu rồi "Sinh lại". <br>7. GV nhập số mã đề (vd 4 mã bắt đầu từ 101) để sinh mã đề (UC46): hệ thống trộn câu bên trong từng phần, hoán vị phương án trừ câu có cờ "không đảo phương án", cân bằng vị trí đáp án và lưu đáp án theo từng mã. <br>8. GV bấm "Soát đề" (UC47); hệ thống chạy các quy tắc cấp đề trên đề gốc và từng mã đề, trả báo cáo mã quy tắc – mức – mã đề/câu – gợi ý sửa. <br>9. Không còn vi phạm Chặn, GV bấm "Chốt đề"; đề chuyển "Đã chốt" và bảng "đề đáp ứng CLO" 7 cột được sinh tự động. |
| **Luồng thay thế** | 3a. Sinh lại với cùng seed, cùng phiên bản ma trận và tập câu khả dụng không đổi → đề trùng 100% (cùng câu, cùng thứ tự); nếu tập câu khả dụng đã đổi → cảnh báo "Nguồn câu đã thay đổi từ lần sinh trước — kết quả có thể khác". <br>3b. Yêu cầu về tỷ lệ không trùng không khả thi → hệ thống báo "Với tỷ lệ 70% chỉ sinh được tối đa 4 đề" và "Với 6 đề, tỷ lệ không trùng cao nhất đạt được là 55%"; GV chọn phương án hoặc hủy (không tạo đề nào). <br>3c. [Từ R2] Bài trực tuyến không thuộc thi KTHP chọn nguồn "Sinh mỗi SV một đề từ ma trận" → hệ thống chạy nền, sinh đề cho từng SV cộng 5% đề dư (vd 120 + 6 đề, "126/126 thành công") trong ≤ 2 phút, đóng băng các đề trước giờ mở bài; với bài thi KTHP lựa chọn này bị vô hiệu kèm chú thích "Chỉ dùng cho bài không thuộc thi KTHP (VĐM25)". <br>4a. [Từ R2] Hồ sơ bật câu chùm → rút chùm trước, trừ "dấu chân" chùm khỏi các ô rồi rút câu lẻ; thời gian đọc của chùm chỉ cộng một lần. <br>4b. Ràng buộc "câu dùng trong 2 kỳ gần nhất" đặt chế độ "Ưu tiên câu chưa dùng" → câu đã dùng chỉ được chọn khi ô hết câu khác và được đánh dấu trong báo cáo. <br>6a. GV lập đề thủ công thay vì tự động (UC45): chọn câu với lưới "đã chọn/cần" từng ô, có nút "Lấp đầy tự động" cho ô còn thiếu. <br>9a. Báo cáo soát chỉ còn Cảnh báo → GV nhập lý do (≥ 10 ký tự) để chốt; lý do được in vào bản GV. <br>9b. Bài do GV tự tổ chức (thành phần không có cờ Thi KTHP) → GV chọn nhóm lớp thi cùng giờ và bấm "Chọn ngẫu nhiên" (UC49): hệ thống gán 1 đề chính thức và 1 đề dự bị khác nhau, ghi nhật ký seed, thời điểm, người thực hiện. <br>9c. Đề thuộc thi KTHP → chức năng chọn ngẫu nhiên bị ẩn, hiện hướng dẫn "QĐ 180 Đ5: P. KT&ĐBCL chọn/tạo đề — xuất bộ đề để bàn giao và ghi nhận kết quả bốc thăm"; GV xuất bản SV, bản GV (UC50) để bàn giao, sau đó "Ghi nhận kết quả chọn đề bên ngoài" cho từng lớp (hoặc nhóm lớp thi cùng giờ) kèm biên bản scan (PDF/JPG ≤ 10 MB); từ T − 21 ngày trước ngày thi, lớp chưa ghi nhận đề chính thức mang cờ "Bàn giao bộ đề / ghi nhận kết quả bốc thăm" trên trang chủ GV. |
| **Luồng ngoại lệ** | 2a. Ô thiếu câu → ô hiện "10/12 — thiếu 2" màu đỏ và kết luận "Số đề gốc không trùng câu tối đa: 2 (giới hạn bởi ô C4 × M4)"; bấm vào ô mở danh sách câu khả dụng và chưa khả dụng. <br>3d. QT đã bật cửa sổ sinh/xuất đề thi KTHP (vd T − 21 đến T − 1 với ngày thi T = 20/12/2026) mà GV sinh đề của thành phần có cờ Thi KTHP ngoài cửa sổ → chặn "QĐ 180 Đ5: chỉ sinh đề thi KTHP trong khoảng 29/11/2026–19/12/2026" và ghi nhật ký lần bị chặn. <br>4c. Không thỏa ràng buộc Chặn sau số lần thử tối đa → không tạo đề, liệt kê ô/ràng buộc gây thất bại kèm gợi ý (bổ sung câu cho ô, chuyển ràng buộc sang chế độ ưu tiên, giảm số câu ô); vượt ngân sách thời gian → "Vượt ngân sách thời gian 225 s — các ô không còn câu nhẹ hơn: …". <br>7a. Đề trắc nghiệm thuộc thi KTHP chỉ nhập 1 mã đề → Chặn "Thi KTHP trắc nghiệm cần ≥2 mã đề (QĐ 180 Đ5)"; đề không thuộc thi KTHP chỉ Cảnh báo (ĐX); không đạt cân bằng vị trí đáp án do quá nhiều câu không đảo phương án → Cảnh báo kèm tỷ lệ thực tế. <br>8a. Một câu trong đề đã chuyển Tạm khóa/Loại bỏ sau khi sinh → Chặn "Câu A-C2-014 không còn ở trạng thái được dùng"; đề thuộc thi KTHP chứa câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" → cũng Chặn. |
| **Hậu điều kiện** | Có một hoặc nhiều đề "Đã chốt", tái lập được từ seed; mỗi đề trắc nghiệm có các mã đề với ánh xạ (mã đề, vị trí câu) ↔ (mã câu, phiên bản, hoán vị phương án) và đáp án theo mã. Đề thuộc thi KTHP chỉ chuyển "Đã phát hành" khi đã có biên bản nghiệm thu/duyệt kết luận "Đạt" (UC40). |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ3.2a: đề do phần mềm chọn ngẫu nhiên theo tiêu chí; Đ5: đề thi KTHP có ≥ 2 mã đề, trộn câu và phương án, sinh đáp án theo mã đề; việc chọn/tạo, nhân bản và bảo mật đề thi KTHP thuộc P. KT&ĐBCL. Chỉ câu "Đã duyệt" được rút (không rút Nháp, Chờ phản biện, Cần sửa, Tạm khóa, Loại bỏ). Quan hệ "không chung đề" là ràng buộc cố định mức Chặn. Thứ tự phần giữ nguyên, câu chùm in liền, câu đúng/sai giữ thứ tự ý. Mỗi chữ cái đáp án chiếm 20–30% số câu một đáp án của từng mã đề. Cửa sổ sinh/xuất đề thi KTHP mặc định tắt (VĐM33). Lô 10 đề ≤ 30 giây (NFR03); lưu seed và phiên bản để tái lập (NFR17). |
| **User story liên quan** | US049, US050, US051, US052, US054, US055, US056, US058, US105, US149, US152 |

*Bảng 2.27. Đặc tả Use Case Sinh đề tự động theo ma trận*

### 2.6.10. Use Case: Tổ chức bài kiểm tra

| | |
|:--|:--|
| **Tên Use Case** | UC55 - Tổ chức bài kiểm tra |
| **Actor** | Giảng viên |
| **Mô tả** | GV tạo bài kiểm tra trực tuyến cho một hoặc nhiều lớp học phần, gắn thành phần đánh giá, đặt thời gian, bảo mật, hiển thị và chế độ công bố điểm; chọn bộ mã đề và phân mã đề cho SV (UC56); kiểm tra sẵn sàng rồi mở bài (UC57). Kênh giấy (UC58) và vấn đáp (UC59) là các nhánh mở rộng từ R2. |
| **Tiền điều kiện** | Lớp học phần có danh sách SV (UC24, UC26); thành phần đánh giá đã khai (UC16); đã có bộ mã đề "Đã chốt" (UC44, UC46). Với bài thi KTHP, lịch thi KTHP của lớp đã khai (UC25) và đề chính thức/dự bị đã được ghi nhận (UC49). |
| **Luồng chính** | 1. GV chọn "Tạo bài kiểm tra", chọn một hoặc nhiều lớp cùng học phần và học kỳ, loại bài (Chính thức / Thi thử / Luyện tập), thành phần đánh giá, kênh "Online", hình thức đề và hình thức tổ chức (Tại phòng máy có giám sát trực tiếp / Làm từ xa). <br>2. Hệ thống gộp danh sách dự kiểm tra theo mã SV (vd 52 + 50 + 50 SV, 2 SV trùng → 150 SV) và tạo bài ở trạng thái "Nháp"; nếu thành phần có cờ Thi KTHP, bài mang nhãn "Thi KTHP" (chỉ đọc) và ngày thi mặc định lấy từ lịch thi KTHP đã khai. <br>3. GV đặt thời điểm mở – đóng, thời lượng, thời gian ân hạn (mặc định 30 giây), số lần làm (mặc định 1) và cách lấy điểm khi làm nhiều lần. <br>4. GV đặt mật khẩu vào bài, dải IP phòng máy (chọn từ danh mục phòng hoặc nhập tay), chế độ khóa lượt (theo máy/theo phiên trình duyệt). <br>5. GV cấu hình hiển thị (số câu mỗi trang, cho quay lại, trộn câu và phương án, được dùng tài liệu, cờ giám sát) và chế độ công bố điểm (Tự động khi nộp / Tự động khi đóng bài / Thủ công) cùng mức xem lại mặc định; mặc định bài thi KTHP là "Thủ công" + "Chỉ điểm", bài khác là "Tự động khi đóng bài" + "Chỉ điểm". <br>6. GV chọn bộ mã đề đã chốt, khóa và bấm "Phân mã đề" (UC56): mỗi SV nhận đúng 1 mã, chênh lệch số SV giữa các mã ≤ 1 (vd 38/38/37/37); bảng phân công xuất được Excel; GV gắn đề dự bị. <br>7. GV bấm "Công bố lịch"; SV của lớp thấy bài trong mục "Lịch kiểm tra" (không hiện mã đề) và nhận nhắc lịch trước 24 giờ và 1 giờ. <br>8. GV bấm "Kiểm tra sẵn sàng" (UC57); hệ thống kiểm danh mục: đề/mã đề đã soát không lỗi Chặn, mọi câu có đáp án, mọi SV có đề, thời gian hợp lệ, ≥ 2 mã đề (trắc nghiệm) và thời lượng theo QĐ 180 (tự luận), đề dự bị (tự luận), mật khẩu/dải IP, tỷ trọng đánh giá trực tuyến (TT 56/2026), câu bị sửa trong 30 ngày trước ngày thi. <br>9. Không còn mục Chặn và các mục Cảnh báo đã được đánh dấu "Đã xem" kèm lý do → bài chuyển "Sẵn sàng" và tự chuyển "Đang mở" đúng giờ mở (sai lệch ≤ 30 giây). |
| **Luồng thay thế** | 1a. [Từ R2] Kênh "Giấy" → thực hiện UC58 cho bài GV tự tổ chức: xếp phòng, ca, số báo danh theo sức chứa; phân mã đề xen kẽ theo chỗ ngồi (không hai chỗ kề nhau cùng mã); in đề theo phòng (bản in dư 5%) và phiếu trả lời OMR cá nhân hóa có mã QR. Với bài thi KTHP, chức năng phân mã và in đề theo phòng bị ẩn: "QĐ 180 Đ5: P. KT&ĐBCL nhân bản và bảo mật đề thi KTHP — xuất bộ đề để bàn giao". <br>1b. [Từ R2] Kênh "Vấn đáp" → hình thức đề chỉ có "Vấn đáp"; thực hiện UC59: xếp lịch theo phòng, ca, số phút/SV; tại buổi thi bốc phiếu ngẫu nhiên cho từng SV, ghi nhật ký bốc phiếu. <br>1c. Loại "Thi thử/Luyện tập" → được để trống thành phần đánh giá; điểm không chuyển vào bảng điểm học phần; loại bài không kích hoạt quy tắc QĐ 180. <br>1d. [Từ R2] Sao chép bài kiểm tra từ kỳ trước → giữ cấu hình; không chép danh sách SV, lượt làm, thời điểm mở – đóng, mật khẩu (sinh mới), phân mã đề; bộ mã đề cũ đã dùng để trống kèm cảnh báo. <br>3a. [Từ R2] SV cần hỗ trợ → GV đặt thời gian riêng (vd +50% thời lượng cho SV khuyết tật) hoặc khung giờ thi bù; lý do nhóm sức khỏe chỉ GV phụ trách xem được. <br>6a. SV được thêm vào lớp sau khi đã phân mã đề → khi SV vào bài, hệ thống tự gán mã đề đang có ít SV nhất trong ≤ 3 giây và ghi nhật ký "phân mã đề bổ sung". <br>6b. [Từ R2] Bài không thuộc thi KTHP → nguồn đề có thêm lựa chọn "Sinh mỗi SV một đề từ ma trận" (UC44, luồng 3c). <br>8a. GV bấm "Xem như sinh viên" → làm thử với giao diện SV; lượt thử không tính vào số lần làm và không vào thống kê. <br>9a. Bài "Đang mở" đã có lượt làm → nguồn đề, trộn, số lần làm, cách lấy điểm bị khóa; GV vẫn sửa được giờ đóng (chỉ lùi sau), mật khẩu, dải IP, thời gian riêng, chế độ công bố; mọi thay đổi ghi nhật ký. |
| **Luồng ngoại lệ** | 1e. Chọn lớp thuộc học phần khác → chặn "Các lớp của một bài kiểm tra phải cùng học phần và học kỳ"; bài "Chính thức" chưa chọn thành phần đánh giá → không lưu được; hình thức khác đề cương → cảnh báo "Lệch hình thức với đề cương". <br>3b. Giờ đóng trước giờ mở → "Thời điểm đóng phải sau thời điểm mở"; thời lượng vượt khoảng mở – đóng → "Thời lượng vượt khoảng mở–đóng"; bài tự luận thi KTHP của học phần 3 TC đặt 60 phút → Chặn "QĐ 180 Đ3.2a: HP ≥ 3 TC làm bài 90 phút" (bài không thuộc thi KTHP chỉ Cảnh báo). <br>4a. Dải IP sai định dạng (vd 10.10.5.0/33) → báo lỗi tại đúng dòng; dải rộng hơn /16 → cảnh báo. <br>5a. Bài có câu tự luận → chế độ "Tự động khi nộp" bị vô hiệu kèm chú thích "Bài có câu chấm tay"; chọn mức xem lại có đáp án khi bài dùng câu còn tái sử dụng → cảnh báo "Công bố đáp án sẽ làm lộ 40 câu đang dùng lại". <br>6c. Bài trắc nghiệm thi KTHP chỉ chọn 1 mã đề → Chặn "QĐ 180 Đ5: đề thi KTHP phải có ≥ 2 mã đề" (bài khác chỉ Cảnh báo); bộ mã đề chưa chốt, đã hủy hoặc thuộc học phần khác không có trong danh sách chọn. <br>8b. Còn mục Chặn (vd "3 SV chưa có đề", "Câu … thiếu đáp án", bài tự luận thi KTHP chưa gắn đề dự bị) → bài không chuyển "Sẵn sàng" được. <br>8c. Tổng trọng số đánh giá trực tuyến vượt 50% (vd "Đánh giá trực tuyến 90% > 50%"), hoặc bài "Làm từ xa" không có mật khẩu phát tại chỗ, dải IP hay SEB → Cảnh báo "Xác thực danh tính (TT 56/2026)" (mức do QT cấu hình). |
| **Hậu điều kiện** | Bài kiểm tra ở trạng thái "Sẵn sàng" hoặc "Đang mở"; mọi SV có mã đề được chụp (snapshot) vào lượt làm; lịch đã công bố cho SV; chế độ công bố đã đặt để UC76 ghi sự kiện công bố. |
| **Quy tắc nghiệp vụ** | Thuộc tính "Thi KTHP" chỉ lấy từ cờ của thành phần đánh giá (US021); loại bài (Chính thức/Thi thử/Luyện tập) không kích hoạt quy tắc QĐ 180. Với bài thi KTHP: ≥ 2 mã đề (Đ5), thời lượng tự luận 60 phút (2 TC) / 90 phút (≥ 3 TC) (Đ3.2a), 1 đề chính thức + 1 đề dự bị (Đ5) ở mức gán tại US027 (mặc định Chặn); bài khác chỉ Cảnh báo (ĐX). Đ4.2: câu bị sửa trong 30 ngày trước ngày thi → Cảnh báo. TT 56/2026: đánh giá trực tuyến ≤ 50% trọng số và phải xác thực danh tính (ngưỡng, định nghĩa "trực tuyến" là tham số QT). Hạn nộp = min(giờ bắt đầu + thời lượng + thời gian riêng, giờ đóng). Vòng đời bài: Nháp → Sẵn sàng → Đang mở → Đã đóng → Lưu trữ. |
| **User story liên quan** | US044, US045, US063, US064, US065, US066, US067, US068, US069, US106, US152, US157, US158, US159, US160, US161, US183, US205 |

*Bảng 2.28. Đặc tả Use Case Tổ chức bài kiểm tra*

### 2.6.11. Use Case: Làm bài kiểm tra trực tuyến

| | |
|:--|:--|
| **Tên Use Case** | UC61 - Làm bài kiểm tra trực tuyến |
| **Actor** | Sinh viên |
| **Mô tả** | SV vào bài qua các bước kiểm tra, đọc hướng dẫn, trả lời các dạng câu với tự lưu từng câu (kể cả khi mất mạng), theo dõi đồng hồ theo máy chủ và nộp bài (chủ động hoặc tự nộp khi hết giờ). Khi rớt mạng hoặc đổi máy, SV khôi phục bài (UC62). |
| **Tiền điều kiện** | SV đã đăng nhập và đã xác nhận thông báo xử lý dữ liệu cá nhân phiên bản hiện hành; SV thuộc danh sách của bài; bài ở trạng thái "Đang mở"; SV còn lượt làm và không bị đánh vắng. |
| **Luồng chính** | 1. SV mở danh sách bài kiểm tra (UC60), chọn bài có trạng thái "Đang mở – còn 1/1 lượt" và bấm "Vào bài". <br>2. Hệ thống kiểm tra thời gian mở – đóng, số lần làm, IP (nếu bài có dải IP), SEB (nếu bài yêu cầu); SV nhập mật khẩu vào bài. <br>3. Hệ thống hiển thị hướng dẫn: thời lượng, số câu, được dùng tài liệu, số lần, cách lấy điểm và các hành vi được ghi nhận (rời tab, dán nội dung, đổi IP…). <br>4. SV tích "Tôi đã đọc và cam kết tuân thủ" và bấm "Bắt đầu"; hệ thống tạo lượt với giờ bắt đầu = giờ máy chủ, gắn lượt với máy/phiên và gửi đề đã chụp; dữ liệu gửi xuống không chứa đáp án, giải thích, CLO, độ khó, mã câu gốc (mã câu, mã phương án là mã ngẫu nhiên theo lượt). <br>5. SV trả lời các câu, dùng bảng điều hướng (đã làm/chưa làm/đánh dấu), đánh dấu câu cần xem lại và lọc câu chưa làm. <br>6. Mỗi thao tác được lưu cục bộ trong ≤ 200 ms và gửi ngay lên máy chủ kèm số thứ tự lần lưu; chỉ báo "Đã lưu lúc hh:mm:ss" xuất hiện trong ≤ 2 giây. <br>7. Đồng hồ đếm ngược theo giờ máy chủ (lệch ≤ 2 giây), thông báo nổi khi còn 5:00 và 1:00. <br>8. SV bấm "Nộp bài"; hệ thống hiển thị "Đã làm 37/40; chưa làm 3 (câu 8, 21, 33); đang đánh dấu 2" và yêu cầu bấm "Xác nhận nộp". <br>9. Hệ thống gửi nốt hàng đợi, ghi nhận nộp và hiển thị biên nhận (mã biên nhận, thời điểm nộp theo giờ máy chủ, số câu đã trả lời); mọi lần lưu sau đó bị từ chối. |
| **Luồng thay thế** | 1a. Bài chưa đến giờ mở → trạng thái "Sắp mở – còn 10:00", nút "Vào bài" bị khóa và tự bật trong ≤ 10 giây khi đến giờ, không cần tải lại trang; bài đã nộp hiện "Đã nộp – chờ công bố" hoặc nút "Xem kết quả" khi đã có sự kiện công bố (UC76). <br>4a. SV bắt đầu lúc 09:23, bài đóng 10:00, thời lượng 60 phút, bật "Cắt theo giờ đóng" → trang hướng dẫn cảnh báo "Bạn chỉ còn 37 phút"; hạn nộp là 10:00. <br>5a. Bài "Không cho quay lại" → chỉ có nút "Câu tiếp" kèm xác nhận "Bạn sẽ không quay lại được câu này". <br>5b. [Từ R2] Câu tự luận cho phép ảnh bài làm tay → tối đa 5 ảnh, mỗi ảnh ≤ 10 MB (nén còn ≤ 2 MB); SV được tải ảnh thêm trong thời gian cấu hình (vd 5 phút) sau giờ làm bài. <br>6a. Mất mạng → thanh trạng thái "Mất kết nối – 10 câu chưa gửi, bài vẫn được giữ trên máy", SV làm tiếp bình thường; có mạng lại, hàng đợi gửi lại mỗi 2 giây và đủ câu trên máy chủ trong ≤ 10 giây. <br>6b. Tải lại trang, rớt mạng hoặc đổi máy → thực hiện UC62: trong ≤ 5 giây SV thấy lại đúng đề, thứ tự câu và phương án, các đáp án đã lưu và thời gian còn lại theo máy chủ; không tạo lượt mới. Đổi máy ở chế độ khóa "Theo máy" cần GV mở khóa (UC64). <br>7a. GV gia hạn → đồng hồ cập nhật trong ≤ 10 giây kèm "Bạn được gia hạn 10 phút". <br>7b. Hết giờ → giao diện khóa chỉnh sửa, gửi nốt hàng đợi, tự nộp với biên nhận "Đã nộp tự động – hết giờ"; đáp án tới trong ân hạn 30 giây được nhận và gắn nhãn "nhận trong ân hạn"; nếu máy SV đã tắt, tác vụ nền thu bài trong ≤ 30 giây sau hạn nộp + ân hạn. <br>9a. Chế độ công bố "Tự động khi nộp" và bài chỉ có câu chấm tự động → biên nhận hiện thêm điểm thang 10 và mức xem lại đã cấu hình; chế độ "Tự động khi đóng bài" hoặc "Thủ công" → biên nhận chỉ hiện "Kết quả sẽ được công bố sau". |
| **Luồng ngoại lệ** | 2a. Hết lượt, ngoài giờ mở – đóng, IP ngoài dải hoặc bị đánh vắng → chặn với thông báo riêng (vd "Bạn đã dùng hết 1/1 lượt làm", "Máy của bạn (IP 113.160.12.5) không thuộc phòng máy được phép"); không tạo lượt. <br>2b. Nhập sai mật khẩu vào bài 5 lần trong 10 phút → ô mật khẩu khóa 5 phút ("Thử lại sau 04:59"), ghi nhật ký và hiện cờ cho GV. <br>2c. Chưa xác nhận thông báo xử lý dữ liệu cá nhân → chặn "Bạn cần xác nhận thông báo xử lý dữ liệu cá nhân trước khi làm bài". <br>4b. Lượt đang mở ở máy khác (chế độ "Theo máy") → chặn "Lượt làm đang mở ở máy khác – liên hệ GV để chuyển máy" và tạo cờ "Đăng nhập nơi khác" trên bảng giám sát. <br>6c. Gửi đáp án cho câu đã rời (bài không cho quay lại) hoặc sau khi lượt đã nộp/thu → máy chủ từ chối (409), ghi nhật ký "đáp án đến sau thu bài". <br>8a. Còn câu chưa đồng bộ khi xác nhận nộp mà vẫn mất mạng → chưa nộp, báo "Chưa gửi được 2 câu – giữ nguyên trang, hệ thống đang thử lại"; nếu hết giờ trong lúc đó thì áp dụng luồng 7b. |
| **Hậu điều kiện** | Lượt làm ở trạng thái "Đã nộp" hoặc "Tự nộp – hết giờ", đáp án từng câu lưu trên máy chủ; câu trắc nghiệm được chấm tự động (UC69); nhật ký sự kiện và cờ hành vi đã ghi (lưu tách khỏi nhật ký hệ thống). |
| **Quy tắc nghiệp vụ** | Đồng hồ và hạn nộp tính phía máy chủ; thứ tự lưu theo số thứ tự tăng dần, không dựa vào đồng hồ máy SV. Ân hạn mặc định 30 giây (0–300 giây). Đáp án đã được máy chủ xác nhận không bao giờ mất (RPO = 0, NFR05). Dữ liệu gửi xuống trình duyệt SV không bao giờ chứa đáp án, luật chấm, CLO (NFR11). Cờ hành vi chỉ là cảnh báo cho GV, không tự khóa hay trừ điểm. Hiển thị đúng trên màn hình ≥ 360 px (NFR21); chịu tải ≥ 1.000 SV đồng thời, lưu đáp án p95 ≤ 300 ms (NFR01). |
| **User story liên quan** | US070, US071, US072, US073, US074, US075, US076, US077, US080, US081, US162 |

*Bảng 2.29. Đặc tả Use Case Làm bài kiểm tra trực tuyến*

### 2.6.12. Use Case: Giám sát bài kiểm tra

| | |
|:--|:--|
| **Tên Use Case** | UC63 - Giám sát bài kiểm tra |
| **Actor** | Giảng viên (phụ trách bài hoặc GV đồng giảng được chia sẻ học phần) |
| **Mô tả** | GV theo dõi thời gian thực trạng thái từng SV trong bài kiểm tra trực tuyến, nhận cờ hành vi bất thường và xử lý sự cố: mở khóa chuyển máy (UC64), gia hạn/mở lại lượt/nộp hộ (UC65), ép nộp, đánh vắng, đóng bài (UC66), kích hoạt đề dự bị hoặc gửi đính chính (UC67), lập biên bản đề nghị xử lý vi phạm (UC68). |
| **Tiền điều kiện** | Bài kiểm tra trực tuyến ở trạng thái "Đang mở"; GV có quyền trên bài. |
| **Luồng chính** | 1. GV mở màn hình "Giám sát" của bài. <br>2. Hệ thống hiển thị bộ đếm Chưa vào / Đang làm / Mất kết nối / Chờ chuyển máy / Đã nộp / Vắng và bảng từng SV (mã SV, họ tên, lớp, IP, trạng thái, số câu đã trả lời/tổng, thời gian còn lại, lần hoạt động cuối, số cờ); dữ liệu cập nhật ≤ 5 giây sau sự kiện. <br>3. GV lọc theo lớp/phòng hoặc trạng thái và sắp xếp theo cột; bộ lọc và thứ tự được giữ khi dữ liệu tự cập nhật. <br>4. Hệ thống ghi cờ hành vi theo giờ máy chủ (rời tab kèm số giây, thoát toàn màn hình, đổi IP, nhiều phiên; từ R2 thêm dán nội dung vào câu tự luận) và tô nổi hàng SV vượt ngưỡng (mặc định ≥ 3 cờ hoặc tổng rời tab ≥ 60 giây). <br>5. GV mở chi tiết SV để xem tiến độ và dòng thời gian sự kiện (không thấy nội dung đáp án khi lượt chưa nộp) và xử lý sự cố nếu có (luồng thay thế). <br>6. Đến giờ đóng, hoặc GV bấm "Đóng bài ngay" (xác nhận 2 bước, có lý do), hệ thống không cho bắt đầu lượt mới, thu mọi lượt đang làm (có ân hạn), chuyển SV chưa vào thành "Vắng" và chuyển bài sang "Đã đóng" (UC66). <br>7. GV xem báo cáo kết thúc: số SV dự, vắng, nộp chủ động, tự nộp, ép nộp, có cờ; xuất danh sách dự thi và danh sách vắng ra Excel. |
| **Luồng thay thế** | 5a. SV vào lượt từ máy khác (khóa "Theo máy") → yêu cầu bị chặn, bảng hiện cờ "Đăng nhập nơi khác (10.10.5.40, Chrome/Windows)" trong ≤ 5 giây và SV chuyển "Chờ chuyển máy"; GV bấm "Mở khóa / chuyển máy" kèm lý do (UC64): máy mới được gắn, phiên máy cũ nhận "Phiên đã chuyển sang máy khác"; sự cố cả dãy máy thì mở khóa hàng loạt. <br>5b. Mất điện, hỏng máy → GV gia hạn 1–120 phút cho SV hoặc cả phòng kèm lý do (UC65); mở lại lượt đã tự nộp do sự cố (hạn mới = lúc SV vào lại + số phút cấp, không tính thêm lần làm); nhận đáp án đến muộn (nộp hộ), bài gắn nhãn "Điều chỉnh bởi GV" để chấm lại. <br>5c. Vi phạm quy chế → GV chọn SV, bấm "Ép nộp" với lý do (UC66); lượt được thu với các đáp án máy chủ đã nhận, máy SV hiện "Bài đã được giảng viên thu" trong ≤ 10 giây. <br>5d. SV không đến → GV đánh "Vắng"; SV đến trễ thì GV "Hủy vắng" kèm lý do và SV vào được theo cấu hình bài. <br>5e. Phát hiện câu sai hoặc nghi lộ đề (UC67) → GV gửi "Thông báo đính chính" (mọi SV đang làm thấy trong ≤ 10 giây và phải bấm "Đã đọc") hoặc kích hoạt đề dự bị cho phạm vi "SV chưa vào" hoặc "Tất cả, làm lại từ đầu" (lượt cũ được lưu, không xóa). Khi hủy đề chính thức do lộ, hệ thống đề xuất chuyển các câu của đề sang "Tạm khóa" (GV xác nhận cả loạt hoặc bỏ chọn từng câu) và cho xuất nhật ký xem/xuất/in đề đó để phối hợp xác minh; với bài thi KTHP, GV báo P. KT&ĐBCL. <br>5f. [Từ R2] Xem xét cờ (UC68) → GV mở dòng thời gian, kết luận "Không vi phạm" (cờ chuyển "Đã xem – bỏ qua") hoặc "Có vi phạm" và "Lập biên bản đề nghị xử lý" với hình thức đề nghị chọn từ danh mục quy chế, mô tả, minh chứng; hệ thống sinh biên bản Word/PDF ghi rõ "Hình thức đề nghị — do người có thẩm quyền quyết định", cờ chuyển "Đã lập biên bản"; biên bản lập nhầm thì "Hủy biên bản" kèm lý do. |
| **Luồng ngoại lệ** | 1a. GV không thuộc bài mở màn hình giám sát → từ chối (403). <br>2a. SV không gửi tín hiệu duy trì (15 giây/lần) và không có lần lưu nào trong 45 giây → trạng thái "Mất kết nối" (tô cam); có kết nối lại → trở về "Đang làm". <br>5g. Lý do thao tác ngắn hơn 10 ký tự → không lưu; ép nộp lượt đã nộp → "Lượt đã nộp"; mở lại lượt khi bảng điểm đã khóa → không cho phép. |
| **Hậu điều kiện** | Bài ở trạng thái "Đã đóng", mọi lượt đã được thu; mọi thao tác can thiệp có nhật ký (người, thời điểm, lý do, giá trị trước/sau); số liệu dự/vắng chuyển sang chấm và điểm. |
| **Quy tắc nghiệp vụ** | Cờ hành vi chỉ là cảnh báo: hệ thống KHÔNG tự khóa, tự nộp hay trừ điểm, GV là người quyết định; GV chỉ lập biên bản đề nghị, quyết định hình thức xử lý thuộc người có thẩm quyền. Cờ "Đăng nhập nơi khác" và "Đổi IP" luôn bật. Nhật ký hành vi lưu tách khỏi nhật ký hệ thống, chỉ GV của bài truy cập, QT không xem (Luật 91/2025, NFR13). QĐ 180 Đ5: có đề dự bị; Đ6b, Đ6d: sai sót, lộ đề trong giờ thi phải được thông báo, xác minh. Nhật ký chỉ ghi thêm, không sửa/xóa (NFR12). |
| **User story liên quan** | US067, US078, US079, US082, US107, US108, US163 |

*Bảng 2.30. Đặc tả Use Case Giám sát bài kiểm tra*

### 2.6.13. Use Case: Chấm phiếu trả lời OMR

| | |
|:--|:--|
| **Tên Use Case** | UC70 - Chấm phiếu trả lời OMR |
| **Actor** | Giảng viên |
| **Mô tả** | [Từ R2] Sau buổi kiểm tra trắc nghiệm trên giấy, GV tải ảnh quét/chụp phiếu trả lời; hệ thống căn chỉnh, nhận dạng mã SV, mã đề, phương án tô, chấm theo đáp án của mã đề bằng bộ chấm tự động (UC69) và đẩy mọi ô không chắc chắn vào hàng đợi soát tay. Ở R1, kênh giấy có dữ liệu từng câu bằng cách nhập tệp kết quả (UC71). |
| **Tiền điều kiện** | Bài kiểm tra kênh "Giấy" có mẫu phiếu OMR khớp cấu trúc đề (số câu, dạng câu, vùng mã SV, mã đề); đề có mã đề và đáp án theo mã (UC44, UC46). SV đã làm bài trên phiếu OMR cá nhân hóa (in ở UC58) hoặc trên phiếu trắng theo đề (không cá nhân hóa, in kèm dòng "Mã đề hợp lệ: 101, 102, 103, 104"). |
| **Luồng chính** | 1. GV mở bài kiểm tra, chọn "Chấm phiếu OMR > Tải ảnh phiếu" và tải PDF nhiều trang, JPG/PNG hoặc ZIP (tối đa 1.000 trang hoặc 500 MB mỗi lô). <br>2. Hệ thống tách trang, xử lý nền và hiển thị tiến độ ("Đã xử lý 230/412") cùng thời gian còn lại ước tính; lưu ảnh gốc kèm mã lô, người tải, thời điểm, mã băm SHA-256. <br>3. Với mỗi trang, hệ thống tìm 4 dấu định vị, nắn phối cảnh, xoay 90°/180° nếu cần và đọc mã QR. <br>4. Hệ thống phân loại từng ô "tô / không tô / mờ" theo ngưỡng độ đậm tự tính cho từng phiếu, đọc mã SV, mã đề và phương án từng câu. <br>5. Với phiếu có mã SV khớp danh sách và mã đề hợp lệ, hệ thống chấm theo đáp án của mã đề (UC69), ánh xạ về câu gốc và tạo bài làm có phương án đã chọn từng câu. <br>6. Hệ thống đưa các trường hợp không chắc chắn vào hàng đợi soát và hiển thị báo cáo lô: số phiếu chấm xong, số phiếu vào hàng đợi, danh sách SV có tên nhưng không có phiếu. <br>7. GV mở hàng đợi, lọc theo lý do; với mỗi mục xem vùng ảnh phóng to kèm giá trị máy đọc, chọn giá trị đúng (vd câu 17 = "B" hoặc "Không hợp lệ") và lưu; phiếu được chấm lại ngay, nhật ký ghi người sửa, thời điểm, giá trị cũ → mới. <br>8. GV mở phiếu đã chấm để đối chiếu ảnh "đã chấm" (ô đúng màu xanh, ô sai màu đỏ, đáp án đúng được khoanh) cạnh ảnh gốc. <br>9. Hết mục mức Chặn trong hàng đợi, bài kiểm tra đủ điều kiện công bố điểm (UC76). |
| **Luồng thay thế** | 1a. Ở R1 hoặc khi chấm bằng máy chấm khác → GV nhập tệp kết quả Excel/CSV (Mã SV, Mã đề, C1…Cn) (UC71); hệ thống ánh xạ từng cột về câu gốc theo mã đề và chấm như bước 5, mỗi câu gốc có đủ phương án đã chọn của từng SV cho phân tích (vd N = 120). <br>3a. Trang không tìm đủ dấu định vị hoặc ảnh quá mờ/tối → vào hàng đợi với lý do "Không căn chỉnh được"; GV tải ảnh thay thế cho đúng trang đó. <br>4a. Ngưỡng độ đậm tự tính chưa phù hợp với lô ảnh → GV chỉnh ngưỡng rồi nhận dạng lại. <br>7a. Hai phiếu cùng mã SV → GV chọn phiếu giữ lại; phiếu còn lại chuyển "Bỏ" (ảnh vẫn được lưu). |
| **Luồng ngoại lệ** | 3b. Trang thuộc bài kiểm tra khác → loại khỏi lô với thông báo "Phiếu không thuộc bài kiểm tra này"; tệp trùng mã băm → bỏ qua kèm cảnh báo; phiếu cá nhân hóa in theo phân công cũ (SV đã đổi mã đề) → "Phiếu hết hiệu lực". <br>4b. Ô mờ, tô kép ở câu một đáp án, mã SV không đọc được hoặc không có trong lớp, hai phiếu cùng mã SV, mã đề không đọc được hoặc không nằm trong danh sách mã đề hợp lệ → vào hàng đợi mức Chặn; câu bỏ trống → mức Thông tin, không bắt soát. <br>9a. Còn mục mức Chặn trong hàng đợi → công bố điểm bị chặn "Còn 3 phiếu chưa soát". |
| **Hậu điều kiện** | Mỗi SV có bài làm với phương án từng câu và điểm theo đáp án mã đề; ảnh gốc được lưu, không xóa được trước hạn lưu trữ; dữ liệu từng câu sẵn cho phân tích câu hỏi (UC83) và đo mức đạt CLO (UC86). |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ5: chấm theo đáp án của từng mã đề. Máy không tự quyết ô "mờ" — luôn đẩy sang soát tay. Độ chính xác ô đọc ≥ 99,5% với ảnh quét 300 dpi, ≥ 98% với ảnh chụp đúng hướng dẫn (NFR18); thông lượng ≥ 60 trang/phút mỗi tiến trình, lô 1.000 trang ≤ 20 phút (NFR04). Mẫu phiếu có sẵn: "DAU chuẩn" (tới 120 câu) và "kiểu phiếu Bộ GD&ĐT 2025" (VĐM16). Bài thi, ảnh phiếu lưu theo thời hạn quy định (TT 08/2025, VĐM13). |
| **User story liên quan** | US110, US124, US125, US126, US127, US160 |

*Bảng 2.31. Đặc tả Use Case Chấm phiếu trả lời OMR*

### 2.6.14. Use Case: Chấm tự luận, vấn đáp và rubric

| | |
|:--|:--|
| **Tên Use Case** | UC72 - Chấm tự luận, vấn đáp và rubric |
| **Actor** | Giảng viên (GV cộng tác khi đồng chấm, chấm hai vòng hoặc chấm hội đồng) |
| **Mô tả** | [Từ R2] GV chấm các bài không chấm tự động được: tự luận làm trực tuyến theo từng ý; vấn đáp trên thiết bị di động theo phiếu SV đã bốc; đồ án, tiểu luận, thực hành, thuyết trình theo tiêu chí rubric. Phân công đồng chấm – chấm hai vòng (UC73) và chấm nhóm (UC74) là các nhánh mở rộng. Điểm lưu theo ý/câu/tiêu chí để đo CLO. Ở R1, bài tự luận làm trên giấy được nhập điểm theo câu/ý (UC71). |
| **Tiền điều kiện** | Bài kiểm tra tự luận trực tuyến đã đóng, hoặc buổi vấn đáp đang diễn ra, hoặc bài đánh giá theo rubric đã có sản phẩm nộp; đề có đáp án chia ý – điểm, hoặc bộ phiếu vấn đáp có gợi ý chấm, hoặc rubric ở trạng thái "Sẵn sàng". |
| **Luồng chính** | 1. GV mở "Chấm bài", chọn bài kiểm tra tự luận; chọn chế độ "chấm theo bài" hoặc "chấm theo câu" và bật "chấm ẩn danh" nếu muốn. <br>2. Hệ thống hiển thị bài SV bên trái và đáp án – biểu điểm từng ý bên phải; khi chấm ẩn danh, tên và mã SV được thay bằng mã phách ngẫu nhiên (vd P-0371) và thứ tự bài bị xáo trộn. <br>3. GV nhập điểm từng ý (bước 0,1) và nhận xét cho ý/câu/bài (≤ 2.000 ký tự); hệ thống tự lưu khi rời ô và hiển thị tiến độ (vd "Câu 3: 45/60 bài"). <br>4. Bài đủ điểm mọi ý tự chuyển "Đã chấm". <br>5. GV bấm "Hoàn tất chấm"; danh tính SV hiện lại; điểm được quy đổi, làm tròn theo cấu hình và chuyển vào bảng điểm (UC80). |
| **Luồng thay thế** | 1a. Vấn đáp → GV chọn SV theo lịch trên điện thoại/máy tính bảng (màn hình ≥ 360 px), thấy phiếu SV đã bốc (≥ 2 câu) kèm gợi ý đáp án – biểu điểm, nhập điểm từng câu và nhận xét, tổng tự tính; 2 GV cùng chấm thì không thấy điểm của nhau cho tới khi cả hai bấm "Xác nhận", điểm cuối = trung bình hoặc điểm thống nhất khi chênh lệch > 1,0; cuối buổi xuất PDF phiếu chấm có chỗ ký theo mẫu Trường. <br>1b. Rubric → bên trái xem sản phẩm SV (PDF/ảnh/video, đường link) kèm thời điểm nộp và cờ "Nộp trễ"; bên phải là lưới tiêu chí × mức; GV chọn mức, chỉnh điểm trong khoảng của mức và nhập nhận xét; điểm bài = Σ trọng số × điểm tiêu chí (vd 0,4 × 8,0 + 0,6 × 6,5 = 7,1). <br>1c. Bài nhóm (UC74) → chấm một lần cho nhóm, điểm gán cho mọi thành viên; GV điều chỉnh điểm cá nhân (± điểm trong giới hạn ±2,0, hoặc hệ số đóng góp 0,0–1,2) với lý do bắt buộc; điểm cuối luôn kẹp trong [0; 10]. <br>1d. Phân công đồng chấm (UC73) → GV chủ mời GV cộng tác của học phần, phân công theo SV (chia đều hoặc theo danh sách) hoặc theo câu; mỗi GV chỉ thấy bài/câu được phân; bảng tiến độ hiện "GV A: 45/60 — GV B: 60/60"; rút một GV thì "Phân lại" phần chưa chấm cho GV khác, điểm đã nhập giữ nguyên. <br>1e. Chấm hai vòng (UC73) → GV vòng 2 không thấy điểm, nhận xét vòng 1 cho đến khi cả hai đã nộp; chênh lệch trong ngưỡng (0,5 điểm/bài, 0,25 điểm/câu) thì điểm cuối = trung bình hai vòng; vượt ngưỡng thì bài vào danh sách "Cần thống nhất" với điểm hai vòng đặt cạnh nhau theo từng ý, hai GV nhập điểm thống nhất hoặc giao GV thứ ba chấm vòng 3. <br>1f. Tự luận làm trên giấy → GV nhập điểm theo câu/ý trong lưới hoặc từ tệp Excel mẫu (UC71); nhập "V" cho SV vắng. <br>1g. Hội đồng nhiều GV chấm rubric → điểm cuối = trung bình các GV (mặc định), hiển thị độ lệch giữa các GV; chưa đủ số GV thì bài ở "Đang chấm". <br>3a. Mất mạng khi đang chấm → điểm lưu cục bộ và được gửi lại khi có mạng, không mất điểm đã nhập. |
| **Luồng ngoại lệ** | 1h. GV không được phân công mở bài/câu → từ chối (403). <br>3b. Điểm vượt tối đa của ý → chặn "Vượt điểm tối đa của ý (1,0)"; điểm không là bội của bước → chặn "Điểm phải là bội số của 0,1". <br>1i. Rubric: điểm ngoài khoảng của mức đã chọn → chặn "Ngoài khoảng mức Khá (7,0–8,4)"; hệ số đóng góp 1,3 hoặc điều chỉnh cá nhân không có lý do → chặn. <br>4a. Bài còn ý chưa có điểm hoặc bài hai vòng chưa thống nhất → bài giữ trạng thái "Đang chấm" và không được công bố. <br>1j. SV vắng buổi vấn đáp → GV đánh dấu "Vắng" (khác 0 điểm). |
| **Hậu điều kiện** | Mỗi bài có điểm theo ý/câu/tiêu chí, nhận xét và trạng thái "Đã chấm"; mọi lần sửa điểm sau xác nhận có lý do và lịch sử (ghi đúng người chấm); dữ liệu sẵn cho phân tích câu tự luận, tiêu chí rubric (UC84) và đo mức đạt CLO (UC86). |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ3.2a: ý nhỏ nhất 0,1 điểm (bước điểm cấu hình 0,1/0,25/0,5); Đ3.1a: đồ án, tiểu luận, thực hành đánh giá bằng rubric, không bằng ngân hàng câu hỏi. Tiêu chí rubric gắn CLO/PI, điểm tiêu chí được lưu riêng để đo CLO. Rubric bị khóa khi đã có ≥ 1 bài được chấm. Mã phách chỉ dùng khi chấm trên máy (số phách bài giấy thuộc E12). Ngưỡng chênh lệch và cách chốt điểm hai vòng là tham số, chờ quy định của DAU (VĐM12). |
| **User story liên quan** | US085, US165, US166, US167, US168, US169, US215 |

*Bảng 2.32. Đặc tả Use Case Chấm tự luận, vấn đáp và rubric*

### 2.6.15. Use Case: Điều chỉnh điểm do sai đề

| | |
|:--|:--|
| **Tên Use Case** | UC75 - Điều chỉnh điểm do sai đề |
| **Actor** | Giảng viên |
| **Mô tả** | Khi phát hiện câu sai sau buổi kiểm tra, GV đánh dấu câu sai, chọn cách xử lý; hệ thống tính lại điểm từ bài làm gốc, cho xem bảng điểm cũ/mới, lưu hồ sơ điều chỉnh và xuất biên bản. Ở R1 có cách "cho điểm tối đa tất cả SV" cho câu trắc nghiệm; từ R2 có đủ các cách xử lý và biên bản. |
| **Tiền điều kiện** | Bài kiểm tra đã chấm; bảng điểm chưa khóa (hoặc GV đã mở khóa có lý do); GV phát hiện câu sai (tự phát hiện hoặc từ cờ "Nghi sai đáp án" của UC83). |
| **Luồng chính** | 1. GV mở bài kiểm tra, chọn "Điều chỉnh sai đề" và chọn câu theo câu gốc (áp cho mọi mã đề chứa câu) hoặc theo vị trí trong một mã đề (lỗi trộn đề — chỉ áp cho mã đề đó). <br>2. GV chọn cách xử lý: (a) đổi đáp án; (b) chấp nhận thêm đáp án; (c) cho điểm tối đa tất cả SV; (d) loại câu và chia lại điểm. <br>3. Hệ thống tính lại điểm từ bài làm gốc theo toàn bộ điều chỉnh đang hiệu lực (chưa ghi) và hiển thị bảng xem trước Mã SV – Họ tên – Mã đề – Điểm cũ – Điểm mới – Chênh lệch kèm tóm tắt (vd "56/120 SV thay đổi; TB 6,4 → 6,6"), lọc được SV có điểm thay đổi. <br>4. GV nhập lý do (≥ 20 ký tự), đính kèm ít nhất 1 tệp minh chứng (PDF/ảnh) và bấm "Áp dụng". <br>5. Hệ thống ghi điểm mới, lưu điểm cũ vào lịch sử điểm, cập nhật bảng điểm học phần; gắn cờ "Phát hiện sai trong [học kỳ]" cho câu gốc và đề xuất chuyển câu sang "Tạm khóa" trong ngân hàng (GV xác nhận). <br>6. GV bấm "Xuất biên bản" và nhận Word/PDF "Biên bản điều chỉnh điểm do sai sót đề" theo mẫu trong thư viện mẫu xuất, gồm câu, mã đề, cách xử lý, lý do, bảng điểm cũ/mới, chỗ ký. |
| **Luồng thay thế** | 2a. Ở R1 (chưa có đủ chức năng R2): GV chọn "Cho điểm tối đa tất cả SV ở câu Q12" trong chức năng chấm lại (US109) kèm lý do ≥ 10 ký tự → bản xem trước cho thấy mọi SV (kể cả SV bỏ trống hoặc chọn sai Q12) nhận đủ điểm câu Q12 trên mọi mã đề chứa Q12 — vd đề 40 câu (2,5/100 mỗi câu), SV đúng 30 câu khác và sai Q12: 75,0 → 77,5 (thang 10: 7,5 → 7,8 với bước 0,1); sau xác nhận, lịch sử điểm ghi nguồn "Điều chỉnh sai đề — QĐ 180 Đ6c". <br>2b. Cách (d) với đề 40 câu (2,5/100 điểm mỗi câu) → mỗi câu còn lại = 100/39 ≈ 2,5641 điểm; SV đúng 30/39 câu còn lại được 76,92 → 7,7 (bước 0,1). <br>2c. Câu tự luận → hỗ trợ (c) cho điểm tối đa ý/câu và (d) loại ý rồi chia lại theo tỷ lệ để tổng đề vẫn là 10. <br>5a. Điểm đã công bố → SV có điểm thay đổi nhận thông báo (vd "Điểm bài Giữa kỳ được điều chỉnh do sai sót đề: 6,2 → 6,5"); lịch sử điểm của SV liên kết tới hồ sơ điều chỉnh. <br>5b. GV hoàn tác một điều chỉnh (có lý do) → điểm được tính lại từ bài làm gốc theo các điều chỉnh còn hiệu lực. |
| **Luồng ngoại lệ** | 1a. Bảng điểm đã khóa → nút điều chỉnh bị vô hiệu với thông báo "Bảng điểm đã khóa — cần mở khóa"; GV phải mở khóa có lý do (≥ 20 ký tự) trước. <br>4a. Thiếu lý do hoặc thiếu tệp minh chứng → nút "Áp dụng" bị vô hiệu. |
| **Hậu điều kiện** | Điểm bài kiểm tra và bảng điểm học phần phản ánh điều chỉnh; có hồ sơ điều chỉnh (bảng cũ/mới, lý do, minh chứng, biên bản); câu xử lý theo cách (c) hoặc (d) không được ghi số liệu thực nghiệm vào ngân hàng. |
| **Quy tắc nghiệp vụ** | QĐ 180 Đ6c: sau thi phát hiện sai sót thì điều chỉnh thang điểm cho hợp lý và xử lý kết quả. Không sửa ngược phiên bản câu đã dùng trong bài thi. Điểm lưu thập phân ≥ 4 chữ số, chỉ làm tròn ở bước cuối (NFR16). Chuyển câu sang "Tạm khóa" chỉ thực hiện khi GV xác nhận. |
| **User story liên quan** | US090, US109, US128, US129, US174 |

*Bảng 2.33. Đặc tả Use Case Điều chỉnh điểm do sai đề*

### 2.6.16. Use Case: Xử lý phúc khảo

| | |
|:--|:--|
| **Tên Use Case** | UC79 - Xử lý phúc khảo |
| **Actor** | Giảng viên (xử lý); Sinh viên (gửi yêu cầu qua UC78 và nhận kết quả) |
| **Mô tả** | [Từ R2] SV gửi yêu cầu phúc khảo trong hạn cho câu/ý cụ thể; GV xem lại bài làm, chấm lại, kết luận kèm giải trình; hệ thống cập nhật điểm, lưu lịch sử và thông báo kết quả cho SV. |
| **Tiền điều kiện** | Đã có sự kiện công bố điểm của bài cho SV (UC76 — tạo tự động theo chế độ công bố hoặc do GV công bố thủ công); SV gửi yêu cầu trong hạn phúc khảo (mặc định 7 ngày kể từ thời điểm của sự kiện công bố). |
| **Luồng chính** | 1. SV mở kết quả bài kiểm tra (UC77), bấm "Phúc khảo", chọn ít nhất 1 câu/ý, nhập lý do (≥ 20 ký tự), đính kèm tùy chọn (≤ 5 MB) và gửi (UC78). <br>2. Hệ thống cấp mã yêu cầu, đặt trạng thái "Đã gửi", thông báo cho GV và tính hạn xử lý (mặc định 10 ngày). <br>3. GV mở danh sách phúc khảo: SV, câu/ý, lý do, ngày gửi, hạn xử lý (còn ≤ 2 ngày tô cam, quá hạn tô đỏ). <br>4. GV mở một yêu cầu (trạng thái chuyển "Đang xử lý"); xem bài làm, ảnh phiếu gốc hoặc sản phẩm, điểm từng ý và nhận xét cũ. <br>5. GV chấm lại câu/ý được yêu cầu, chọn kết luận "Giữ nguyên" hoặc "Thay đổi" kèm giải trình bắt buộc. <br>6. Hệ thống lưu kết quả; với "Thay đổi", cập nhật điểm bài và bảng điểm học phần, lịch sử điểm ghi nguồn "Phúc khảo #mã". <br>7. SV nhận thông báo gồm điểm cũ, điểm mới và giải trình; yêu cầu chuyển "Đã có kết quả". |
| **Luồng thay thế** | 1a. SV rút yêu cầu khi GV chưa bắt đầu xử lý. <br>5a. Điểm sau phúc khảo thấp hơn điểm cũ → cho phép (mặc định) và hiện cảnh báo cho GV trước khi lưu. <br>6a. Bảng điểm đã khóa và đã quá hạn nộp điểm học kỳ → khi mở khóa, hệ thống cảnh báo "Đã quá hạn nộp điểm … — thay đổi sau hạn cần báo P. Đào tạo"; GV vẫn mở khóa được sau khi nhập lý do, nhật ký gắn cờ "Mở khóa sau hạn". <br>7a. GV xuất danh sách phúc khảo của bài ra Excel. |
| **Luồng ngoại lệ** | 1b. Đã quá hạn → nút "Phúc khảo" bị vô hiệu kèm dòng "Đã hết hạn phúc khảo ngày dd/mm/yyyy"; SV đã gửi đủ số yêu cầu cho bài (mặc định 1) → chặn yêu cầu mới. <br>1c. SV truy cập bài làm của SV khác → từ chối (403) và ghi nhật ký. <br>6b. Bảng điểm đã khóa → GV phải mở khóa có lý do (≥ 20 ký tự) trước khi lưu kết luận "Thay đổi". |
| **Hậu điều kiện** | Yêu cầu có kết luận; điểm (nếu thay đổi) được cập nhật và có vết; SV xem được lịch sử điểm kèm lý do trong mục kết quả. |
| **Quy tắc nghiệp vụ** | Hạn phúc khảo luôn tính từ thời điểm của sự kiện công bố (US086), không tính từ lúc nộp; hạn (7 ngày), số yêu cầu mỗi bài (1), hạn xử lý (10 ngày) là tham số QT/GV cấu hình. Mọi thay đổi điểm lưu lịch sử (cũ → mới, người, thời điểm, lý do). SV chỉ truy cập bài làm của chính mình (Luật 91/2025). Việc cho phép điểm phúc khảo thấp hơn điểm cũ chờ quy chế của DAU (VĐM12). |
| **User story liên quan** | US086, US087, US090, US170, US171 |

*Bảng 2.34. Đặc tả Use Case Xử lý phúc khảo*

### 2.6.17. Use Case: Phân tích câu hỏi và đề xuất xử lý câu

| | |
|:--|:--|
| **Tên Use Case** | UC83 - Phân tích câu hỏi và đề xuất xử lý câu |
| **Actor** | Giảng viên |
| **Mô tả** | Sau khi chấm, hệ thống tính độ khó p, độ phân biệt D (nhóm 27%), hệ số point-biserial, thời gian làm và (từ R2) phân tích phương án nhiễu cho từng câu; GV chốt số liệu vào ngân hàng và xác nhận các đề xuất tạm khóa, loại bỏ, hiệu chỉnh mức độ khó, sửa phương án. |
| **Tiền điều kiện** | Bài kiểm tra đã chấm (trực tuyến, OMR hoặc nhập tệp) và có dữ liệu từng câu của từng SV; QT đã đặt ngưỡng phân loại và cỡ mẫu tối thiểu N_min (UC10); hồ sơ học phần có thể siết thêm ngưỡng (UC37). |
| **Luồng chính** | 1. GV mở bài kiểm tra và chọn "Phân tích câu". <br>2. Hệ thống tính cho mỗi câu gốc (gộp mọi mã đề): N, p, D, r_pb hiệu chỉnh, thời gian làm (bài trực tuyến 1 câu/trang), gắn nhãn p "(thực nghiệm)" và nhãn D theo ngưỡng; nhãn p hiển thị tách khỏi mức độ khó danh nghĩa M1–M4 của câu; bảng sắp xếp, lọc được (vd "D < 0,20"). <br>3. [Từ R2] GV mở chi tiết câu để xem phân tích phương án: % chọn toàn bộ, % nhóm trên, % nhóm dưới, r_pb từng phương án (theo nhãn phương án gốc), lỗi nhận thức khai trong bảng phân tích nhiễu; cờ "Không hoạt động", "Hút nhóm giỏi", "Nghi sai đáp án". <br>4. GV bấm "Chốt số liệu vào ngân hàng"; hệ thống hiển thị bản xem trước p, D, r_pb, N, loại dữ liệu (thi thử/thi thật), học kỳ cho từng câu; GV bỏ chọn câu không muốn ghi rồi xác nhận. <br>5. Hệ thống ghi một bản ghi lịch sử thống kê vào đúng phiên bản câu đã dùng. <br>6. [Từ R2] Hệ thống lập danh sách đề xuất (chỉ với N ≥ N_min): D < 0 → "Loại bỏ"; 0 ≤ D < 0,20 → "Tạm khóa (sửa)"; p lệch khoảng mong đợi của mức ở 2 kỳ liên tiếp → "Đổi mức độ khó" (vd câu M2 có p = 0,42 và 0,38 → "Đổi mức độ khó M2 → M3"); nhiễu không hoạt động hoặc hút nhóm giỏi → "Sửa phương án" (Cảnh báo). <br>7. GV "Chấp nhận" hoặc "Bỏ qua" từng đề xuất; khi chấp nhận, trạng thái hoặc mức độ khó của câu đổi trong ngân hàng và ghi chú của câu lưu lý do kèm số liệu. |
| **Luồng thay thế** | 2a. [Từ R2] Bài tự luận, vấn đáp, rubric → phân tích theo câu/ý/tiêu chí với p = x̄/M và D = (x̄ nhóm trên − x̄ nhóm dưới)/M (UC84). <br>2b. [Từ R3] Dữ liệu gộp đủ ≥ 200 SV/câu → GV chạy thêm phân tích Rasch/IRT (UC85). <br>3a. Câu gắn cờ "Nghi sai đáp án" (một nhiễu được nhóm trên chọn nhiều hơn đáp án, hoặc r_pb của đáp án ≤ 0) → GV bấm "Kiểm tra sai đề" để mở UC75 với câu đã chọn sẵn. <br>4a. Chốt lại lần hai cho cùng bài → bản ghi cũ của bài đó được thay (không nhân đôi); GV hủy chốt được kèm lý do. <br>4b. [Từ R2] Bài loại "Thi thử" → GV dùng số liệu để bổ sung phần thực nghiệm của PL10 (UC39): thời gian trả lời thật và p (thực nghiệm) theo mức, ghi nguồn "thi thử do GV tổ chức" (VĐM09). <br>6a. Câu được đề xuất đang nằm trong đề của bài kiểm tra chưa diễn ra → hiển thị cảnh báo kèm liên kết tới đề. |
| **Luồng ngoại lệ** | 2c. N < N_min (mặc định 30) → đầu bảng cảnh báo "Mẫu nhỏ (N = 18 < 30) — chỉ tham khảo"; số liệu vẫn ghi được nhưng gắn cờ "Mẫu nhỏ" và không dùng cho đề xuất; N < 10 → không tính D, r_pb ("Không đủ dữ liệu"); câu có p = 0 hoặc 1 → D và r_pb hiện "—". <br>4c. Câu đã bị điều chỉnh sai đề theo cách (c) hoặc (d) → không được ghi số liệu, hiển thị lý do. <br>7a. "Bỏ qua" đề xuất mà không nhập lý do → không cho lưu; nếu hồ sơ học phần bật quy tắc R17, câu có D < 0,20 vẫn bị bộ soát chặn khi rút đề. |
| **Hậu điều kiện** | Mỗi câu có lịch sử thống kê theo kỳ (p, D, r_pb, N) hiển thị trên thẻ câu; ngân hàng được làm sạch theo quyết định của GV; không có thay đổi tự động nào khi chưa có xác nhận. |
| **Quy tắc nghiệp vụ** | p = số SV làm đúng/N; D = (số đúng nhóm trên − số đúng nhóm dưới)/n_g với n_g = round(0,27·N). Ngưỡng mặc định theo VKU (ĐX, cấu hình được — VĐM14): nhãn p (thực nghiệm) ≥ 0,8 dễ; 0,6–< 0,8 trung bình; 0,4–< 0,6 tương đối khó; 0,2–< 0,4 khó; < 0,2 rất khó; D ≥ 0,7 rất tốt; 0,4–< 0,7 tốt; 0,2–< 0,4 đủ; 0–< 0,2 yếu; < 0 nên loại; nhiễu "hoạt động" khi ≥ 5% SV chọn; p mong đợi M1 0,75–0,90, M2 0,55–0,75, M3 0,35–0,55, M4 0,15–0,35. Hồ sơ học phần chỉ được siết ngưỡng (vd D tối thiểu 0,25, N_min 40), không được nới. Kết quả khớp R `psych`/`CTT` hoặc Moodle với sai lệch ≤ 0,001 (NFR17); 300 SV × 50 câu phân tích ≤ 5 giây (NFR03). |
| **User story liên quan** | US028, US093, US094, US111, US174, US176, US177 |

*Bảng 2.35. Đặc tả Use Case Phân tích câu hỏi và đề xuất xử lý câu*

### 2.6.18. Use Case: Báo cáo mức đạt CLO

| | |
|:--|:--|
| **Tên Use Case** | UC86 - Báo cáo mức đạt CLO |
| **Actor** | Giảng viên (chính); Sinh viên (xem mức đạt của mình qua UC93) |
| **Mô tả** | Hệ thống tính mức đạt từng CLO của mỗi SV từ các câu/ý/tiêu chí gắn CLO trong mọi thành phần đánh giá, tổng hợp mức lớp so với chỉ tiêu, tùy chọn tổng hợp lên PLO (UC87); GV xem, lọc và xuất báo cáo làm minh chứng kiểm định. |
| **Tiền điều kiện** | Lớp học phần đã có điểm các thành phần (UC80); câu/ý/tiêu chí rubric đã gắn CLO; ngưỡng đạt CLO đã khai trong đề cương (mặc định ngưỡng cá nhân θ = 50%, chỉ tiêu lớp τ = 70%). |
| **Luồng chính** | 1. GV mở lớp học phần và chọn "Mức đạt CLO". <br>2. Hệ thống tính cho mỗi SV × CLO: mức đạt A (%) trong từng thành phần = Σ điểm đạt / Σ điểm tối đa của các câu/ý/tiêu chí gắn CLO đó, rồi gộp toàn học phần theo trọng số hiệu dụng của thành phần; luôn dùng điểm cuối (sau điều chỉnh sai đề, phúc khảo). <br>3. Hệ thống hiển thị bảng SV × CLO với nhãn mức; GV bấm vào một ô để xem danh sách câu/ý/tiêu chí đóng góp (điểm đạt/tối đa). <br>4. GV chọn "Mức lớp"; hệ thống hiển thị cho mỗi CLO: số SV có dữ liệu, mức đạt trung bình, tỷ lệ SV đạt ngưỡng θ, chỉ tiêu τ, kết luận "Đạt/Không đạt" và biểu đồ cột có đường chỉ tiêu. <br>5. GV lọc theo lớp học phần/nhóm lớp; các chỉ số được tính lại. <br>6. GV xuất Excel hoặc đưa số liệu vào báo cáo cải tiến học kỳ (UC89) và gói minh chứng AUN-QA (UC91). |
| **Luồng thay thế** | 2a. CLO2 được đo ở Giữa kỳ (trọng số 30%, câu CLO2 chiếm 40% điểm, SV đạt 60%) và Cuối kỳ (trọng số 50%, câu CLO2 chiếm 50% điểm, SV đạt 80%) → trọng số hiệu dụng 12 và 25, mức đạt gộp = (12 × 60 + 25 × 80)/37 = 73,5%. <br>2b. Câu gắn 2 CLO → điểm chia theo tỷ lệ khai báo (mặc định chia đều); câu bị loại do sai đề không được tính. <br>2c. [Từ R2] Thành phần đồ án chấm theo rubric có tiêu chí "Thiết kế CSDL" gắn CLO2, SV đạt 7,5/10 ở tiêu chí đó → mức đạt CLO2 của thành phần = 75% và được gộp với các thành phần khác như luồng 2a. <br>4a. [Từ R2] Tổng hợp PLO (UC87) → với ma trận CLO–PLO (mức I/R/M ánh xạ 1/2/3), hệ thống tính mức đạt PLO của SV và lớp (vd PLO2 liên kết CLO1 mức 1 và CLO3 mức 3, SV đạt 80% và 60% → (1 × 80 + 3 × 60)/4 = 65%); tùy chọn chỉ dùng CLO mức M hoặc câu đánh dấu "lấy dữ liệu đo PLO"; báo cáo tách theo CTĐT. <br>6a. [Từ R3] GV bật "Cho SV xem mức đạt CLO" → sau khi điểm được công bố, SV thấy mỗi CLO với mức đạt %, đường ngưỡng và nhãn "Điểm mạnh" (≥ 70%) / "Đạt" / "Cần cải thiện" (< θ); CLO "Cần cải thiện" kèm các chương/mục của đề cương gắn với CLO đó; không hiện nội dung câu hỏi vượt mức xem lại đã công bố; lớp dưới 10 SV không hiện so sánh với trung bình lớp (UC93). |
| **Luồng ngoại lệ** | 2d. SV chưa có điểm hoặc vắng có phép ở một thành phần → thành phần đó bị loại khỏi cả tử và mẫu, ô gắn cờ "Thiếu dữ liệu"; vắng không phép tính 0 (cấu hình). <br>4b. CLO không có câu/ý/tiêu chí nào trong các thành phần đã chấm → cảnh báo "CLO4 chưa được đo"; CLO có tổng điểm gắn < 10% điểm học phần hoặc < 3 câu/ý → "CLO đo chưa đủ tin cậy"; đề cương khai thành phần đo CLO mà đề thực tế không có câu gắn CLO đó → "Lệch đề cương". |
| **Hậu điều kiện** | Có số liệu mức đạt CLO của từng SV và của lớp (và PLO nếu có ma trận CLO–PLO), xuất được làm minh chứng kiểm định và đầu vào cho báo cáo cải tiến học kỳ. |
| **Quy tắc nghiệp vụ** | Mức đạt CLO của SV = Σ điểm đạt / Σ điểm tối đa của các câu/ý/tiêu chí gắn CLO; gộp học phần theo trọng số hiệu dụng = trọng số thành phần × (điểm tối đa gắn CLO trong thành phần / điểm tối đa của thành phần). CLO đạt ở mức lớp khi tỷ lệ SV có mức đạt ≥ θ lớn hơn hoặc bằng τ (vd 39/60 SV đạt → 65% < 70% → "CLO3: Không đạt chỉ tiêu"). Ngưỡng riêng của đề cương ghi đè mặc định; ngưỡng mặc định là ĐX (VĐM14). TT 04/2025 (AUN-QA v4 tiêu chí 1.6, 4.5): phương pháp đánh giá phải đo được mức đạt chuẩn đầu ra. |
| **User story liên quan** | US095, US096, US178, US190 |

*Bảng 2.36. Đặc tả Use Case Báo cáo mức đạt CLO*

---

## Phụ lục A. Chi tiết user story và tiêu chí chấp nhận

Mỗi thẻ gồm: câu user story, actor, ưu tiên, điểm, release, sprint, nguồn, phụ thuộc và tiêu chí chấp nhận *Cho – Khi – Thì*. Các US của Epic E12 chỉ có ở mức tóm tắt (bảng 2.4.3).

### A.1. E01 — Tài khoản, đăng nhập, quản trị tối thiểu

#### US001 — Đăng nhập theo vai trò
- **User story:** Là giảng viên, sinh viên hoặc quản trị hệ thống, tôi muốn đăng nhập bằng tên đăng nhập và mật khẩu và được đưa tới đúng không gian làm việc theo vai trò để chỉ dùng những chức năng mình được phân quyền.
- **Actor:** GV, SV, QT · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** QĐ180 Đ2 (phần mềm phân quyền theo chức năng), Đ5 (chỉ người được phân quyền mới dùng chức năng); TN2.0 (SV đăng nhập mã SV + mật khẩu); KTest (tránh đăng nhập chỉ bằng SBD không mật khẩu); ĐX
- **Phụ thuộc:** —
- **Tiêu chí chấp nhận:**
  1. *Cho* tài khoản GV "gv.a@example.edu.vn" đang hoạt động, *khi* nhập đúng email và mật khẩu, *thì* hệ thống mở "Trang chủ giảng viên" (nội dung trang ở US206, R1); tương tự SV đăng nhập bằng mã SV (vd SV0001) vào "Lớp học của tôi", QT vào "Quản trị"; thời gian phản hồi ≤ 2 giây (p95).
  2. *Cho* tên đăng nhập không tồn tại hoặc mật khẩu sai, *khi* bấm "Đăng nhập", *thì* hiển thị đúng một thông báo chung "Tên đăng nhập hoặc mật khẩu không đúng" (không tiết lộ trường nào sai) và ghi nhật ký "đăng nhập thất bại".
  3. *Cho* GV/QT đã đăng nhập và không thao tác 30 phút (tham số QT cấu hình), *khi* hết thời gian, *thì* phiên kết thúc, người dùng về trang đăng nhập; 2 phút trước đó hiện cảnh báo "Phiên sắp hết hạn — Tiếp tục làm việc?".
  4. *Cho* một tài khoản có đồng thời vai trò GV và QT, *khi* đăng nhập, *thì* mặc định vào vai trò GV và có nút "Chuyển vai trò"; mỗi lần chuyển được ghi nhật ký.
- **Ghi chú:** Phiên của SV đang làm bài online không bị cắt giữa chừng bởi thời gian chờ này (quy tắc phiên làm bài thuộc E09). SSO Microsoft 365 thuộc E12. Tiêu chí 1 không dựa vào "Bảng điều khiển giảng viên" nâng cao (US180, R2); từ R2 bảng này được thêm vào trang chủ GV. Xác thực hai bước: US210 (R2).

#### US002 — Khóa tạm tài khoản khi sai nhiều lần
- **User story:** Là quản trị hệ thống, tôi muốn tài khoản tự khóa tạm sau nhiều lần đăng nhập sai liên tiếp và tôi mở khóa được để ngăn dò mật khẩu vào ngân hàng câu hỏi và điểm.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** QĐ180 Đ5 (NHCH được mã hóa, phân quyền); ĐX
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* ngưỡng mặc định 5 lần sai trong 15 phút, *khi* một tài khoản sai mật khẩu lần thứ 5, *thì* tài khoản bị khóa tạm 15 phút, hiển thị "Tài khoản tạm khóa do đăng nhập sai nhiều lần. Thử lại sau 15 phút hoặc dùng Quên mật khẩu" và gửi email báo chủ tài khoản.
  2. *Cho* tài khoản đang khóa tạm, *khi* nhập đúng mật khẩu, *thì* vẫn bị từ chối cho tới hết thời gian khóa.
  3. *Cho* người dùng sai 3 lần rồi đăng nhập đúng, *khi* đăng nhập thành công, *thì* bộ đếm lần sai về 0.
  4. *Cho* tài khoản đang khóa tạm, *khi* QT bấm "Mở khóa", *thì* tài khoản đăng nhập được ngay và nhật ký ghi người mở khóa, thời điểm.
- **Ghi chú:** 3 tham số (số lần sai, cửa sổ thời gian, thời gian khóa) do QT cấu hình. GV mở khóa được cho SV lớp mình (US023).

#### US003 — Hồ sơ cá nhân và đổi mật khẩu
- **User story:** Là giảng viên hoặc sinh viên, tôi muốn xem, cập nhật hồ sơ cá nhân trong phạm vi cho phép và đổi mật khẩu để thông tin liên hệ chính xác và tài khoản an toàn.
- **Actor:** GV, SV · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** L91/2025 (quyền chỉnh sửa dữ liệu của chủ thể); ĐX
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* GV mở "Hồ sơ", *khi* sửa họ tên hiển thị, học hàm/học vị, số điện thoại và lưu, *thì* thay đổi có hiệu lực ngay; email đăng nhập và khoa/bộ môn ở chế độ chỉ đọc (chỉ QT đổi).
  2. *Cho* SV mở "Hồ sơ", *khi* xem, *thì* mã SV, họ tên, ngày sinh, lớp sinh hoạt là chỉ đọc; chỉ sửa được email liên hệ và số điện thoại.
  3. *Cho* người dùng đổi mật khẩu, *khi* nhập sai mật khẩu hiện tại, *thì* báo "Mật khẩu hiện tại không đúng" và không đổi; *khi* đổi thành công, *thì* các phiên khác bị đăng xuất.
  4. *Cho* người dùng đổi email liên hệ, *khi* lưu, *thì* hệ thống gửi mã xác nhận tới email mới và chỉ dùng email mới sau khi xác nhận.

#### US004 — Phát hành thông báo xử lý dữ liệu cá nhân
- **User story:** Là quản trị hệ thống, tôi muốn soạn và phát hành thông báo xử lý dữ liệu cá nhân theo phiên bản và theo dõi tỷ lệ xác nhận để Trường có bằng chứng đã thông báo đúng Luật 91/2025.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** L91/2025; ĐX
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* QT soạn nội dung thông báo cho đối tượng "SV" (hoặc "GV"), *khi* bấm "Phát hành", *thì* tạo phiên bản mới (số phiên bản tăng, ngày hiệu lực); phiên bản đã phát hành không sửa được, chỉ tạo phiên bản kế tiếp.
  2. *Cho* QT đánh dấu "Yêu cầu xác nhận lại" khi phát hành, *khi* người dùng thuộc đối tượng đăng nhập lần kế tiếp, *thì* họ phải xác nhận phiên bản mới (US005).
  3. *Cho* QT mở báo cáo xác nhận, *khi* lọc theo khoa/lớp học phần, *thì* thấy số và danh sách đã/chưa xác nhận phiên bản hiện hành và xuất được Excel làm minh chứng.

#### US005 — SV xác nhận thông báo xử lý dữ liệu cá nhân
- **User story:** Là sinh viên, tôi muốn đọc và xác nhận thông báo xử lý dữ liệu cá nhân trước khi dùng hệ thống để biết dữ liệu nào của tôi được thu thập, dùng vào việc gì, lưu bao lâu và tôi có quyền gì.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** L91/2025 (và NĐ 356/2025 — thông báo, dữ liệu nhạy cảm, thời hạn lưu); TT08/2025 (thời hạn lưu bài thi, bảng điểm); ĐX
- **Phụ thuộc:** US004
- **Tiêu chí chấp nhận:**
  1. *Cho* SV đăng nhập lần đầu (hoặc QT vừa phát hành phiên bản mới có yêu cầu xác nhận lại), *khi* vào hệ thống, *thì* hiển thị toàn văn thông báo gồm: bên kiểm soát dữ liệu, loại dữ liệu (định danh, học tập, bài làm, điểm, nhật ký làm bài như IP/thời điểm/sự kiện rời tab), mục đích, thời hạn lưu, quyền của chủ thể dữ liệu, đầu mối liên hệ; nút "Tôi đã đọc và hiểu" chỉ bật khi đã cuộn hết nội dung.
  2. *Cho* SV bấm xác nhận, *khi* lưu, *thì* hệ thống ghi bằng chứng không sửa được: tài khoản, số phiên bản thông báo, thời điểm, IP.
  3. *Cho* SV chưa xác nhận phiên bản hiện hành, *khi* mở một bài kiểm tra, *thì* bị chặn với thông báo "Bạn cần xác nhận thông báo xử lý dữ liệu cá nhân trước khi làm bài".
  4. *Cho* SV đã xác nhận, *khi* mở "Hồ sơ > Dữ liệu cá nhân", *thì* xem lại được nội dung đã xác nhận, lịch sử xác nhận và kênh liên hệ để yêu cầu xem/sửa/xóa dữ liệu.
- **Ghi chú:** Giai đoạn này hệ thống **không** thu ảnh khuôn mặt/sinh trắc. Nếu sau này thu dữ liệu nhạy cảm thì phải có **đồng ý riêng**, tách khỏi xác nhận chung, và từ chối không làm mất quyền dùng các chức năng khác. GV cũng đi qua thông báo tương ứng (đối tượng "GV" ở US004).

#### US006 — Danh mục khoa/bộ môn và năm học/học kỳ
- **User story:** Là quản trị hệ thống, tôi muốn quản lý danh mục khoa/bộ môn và năm học/học kỳ để học phần, lớp và giảng viên được gắn vào đúng đơn vị và thời gian.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** QĐ180 Đ4.1a (kế hoạch theo học kỳ); TN2.0 (danh mục); ĐX
- **Phụ thuộc:** —
- **Tiêu chí chấp nhận:**
  1. *Cho* QT tạo bộ môn có mã đã tồn tại, *khi* lưu, *thì* báo "Mã đơn vị đã tồn tại" và không lưu.
  2. *Cho* khoa/bộ môn đang có GV hoặc học phần gắn, *khi* QT chọn xóa, *thì* bị chặn và chỉ cho "Ngừng sử dụng" (đơn vị ẩn khỏi danh sách chọn mới, dữ liệu cũ giữ nguyên).
  3. *Cho* năm học 2026–2027 đã có HK1 (05/9/2026–15/01/2027), *khi* QT tạo HK2 bắt đầu 10/01/2027, *thì* báo "Học kỳ chồng lấn với HK1 2026–2027".
  4. *Cho* QT đặt HK1 2026–2027 là "Học kỳ hiện hành", *khi* GV tạo lớp học phần, *thì* học kỳ này được chọn sẵn; học kỳ ở trạng thái "Đã đóng" không xuất hiện trong danh sách chọn để tạo lớp mới.

#### US007 — Phạm vi dữ liệu theo quyền sở hữu và chia sẻ
- **User story:** Là giảng viên, tôi muốn chỉ tôi và người tôi chia sẻ mới thấy được học phần, lớp và dữ liệu thi của tôi để ngân hàng câu hỏi và đề thi không bị lộ.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** QĐ180 Đ2 (phân quyền theo chức năng), Đ5 (NHCH phân quyền; chỉ người được phân quyền, trong thời gian xác định); ĐX
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* GV A là chủ HP DBS201 và GV B không được chia sẻ, *khi* GV B tìm "DBS201" hoặc mở trực tiếp URL/API của HP, *thì* HP không xuất hiện trong kết quả và yêu cầu trực tiếp nhận "Bạn không có quyền truy cập tài nguyên này" (403); nhật ký ghi "truy cập bị từ chối".
  2. *Cho* GV B được chia sẻ DBS201 với vai trò "Thành viên", *khi* mở HP, *thì* xem được đề cương nhưng không có nút sửa, và mọi yêu cầu sửa gửi thẳng tới API đều bị từ chối (403).
  3. *Cho* SV0001 thuộc lớp DBS201-01, *khi* gọi bất kỳ API danh sách lớp/HP nào, *thì* chỉ nhận lớp có tên mình; không truy cập được NHCH, ma trận, đề, đáp án dưới bất kỳ hình thức nào.
  4. *Cho* QT mở danh sách học phần, *khi* xem chi tiết, *thì* chỉ thấy siêu dữ liệu (mã, tên, chủ HP, số câu theo trạng thái), không mở được nội dung câu hỏi/đề/đáp án (giả định mặc định — VĐM19).
  5. *Cho* quyền chia sẻ có thời hạn đã hết (US011), *khi* GV được chia sẻ truy cập lại, *thì* bị từ chối như tiêu chí 1.
- **Ghi chú:** Kiểm tra quyền phải thực hiện ở máy chủ cho mọi API (không chỉ ẩn nút). US này là nền cho US011, US012 và các quyền trên NHCH; quyền chi tiết trong NHCH (đồng soạn, phản biện chéo) thuộc E04. Thời hạn chia sẻ ở đây là quyền truy cập dữ liệu; giới hạn *thời điểm* được dùng chức năng sinh/xuất đề thi KTHP (QĐ 180 Đ5 "trong khoảng thời gian xác định") là tham số cửa sổ ở US016 (VĐM33).

#### US009 — Bộ quy chế đánh giá theo khóa tuyển
- **User story:** Là quản trị hệ thống, tôi muốn khai báo khóa tuyển và gán cho mỗi khóa một bộ quy chế đánh giá học phần (TT 08/2021 hoặc TT 56/2026) với tham số sửa được để hệ thống cảnh báo đề cương theo đúng quy chế của từng khóa.
- **Actor:** Quản trị hệ thống · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** TT56/2026; QĐ180 (căn cứ TT 08/2021); ĐX
- **Phụ thuộc:** US006
- **Tiêu chí chấp nhận:**
  1. *Cho* hệ thống mới cài, *khi* QT mở "Quy chế đánh giá", *thì* có sẵn 2 bộ mẫu: "TT 08/2021" (≥ 2 điểm thành phần, HP < 2 TC ≥ 1; trực tuyến ≤ 50%; cuối kỳ: không đặt) và "TT 56/2026" (≥ 3 điểm thành phần, HP < 2 TC ≥ 2; cuối kỳ ≥ 50%; trực tuyến ≤ 50%), mỗi tham số có ô "văn bản/điều khoản căn cứ" và mức Cảnh báo/Tắt.
  2. *Cho* QT tạo khóa tuyển K2026 và gán bộ "TT 56/2026", *khi* GV soát đề cương áp dụng cho K2026, *thì* hệ thống dùng tham số của bộ này (US101).
  3. *Cho* một khóa chưa được gán bộ quy chế, *khi* GV soát đề cương của khóa đó, *thì* hệ thống dùng bộ được đánh dấu "Mặc định" và hiển thị "Khóa K20xx chưa được gán quy chế — đang dùng bộ mặc định".
  4. *Cho* QT sửa tham số của bộ đang được dùng, *khi* lưu, *thì* tạo phiên bản mới của bộ quy chế và các đề cương liên quan hiển thị nhãn "Cần soát lại".
- **Ghi chú:** Tham số mẫu **phải được đối chiếu nguyên văn** TT 56/2026 và quy chế đào tạo hiện hành của Trường trước khi phát hành (VĐM01). US010 dùng khóa tuyển của US này nhưng không bắt buộc: khi chưa có, khóa áp dụng của đề cương nhập dạng văn bản (vd "K2026"). Không viết cứng quy tắc vào mã nguồn.

#### US014 — Kích hoạt tài khoản lần đầu
- **User story:** Là sinh viên, tôi muốn kích hoạt tài khoản được tạo từ danh sách lớp bằng mã SV và mật khẩu kích hoạt, rồi bắt buộc đổi mật khẩu ngay lần đầu để tài khoản chỉ mình tôi sử dụng.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 2
- **Nguồn:** TN2.0 (SV đăng nhập mã SV + mật khẩu); KTest (bài học: đăng nhập chỉ bằng SBD là rủi ro); ĐX
- **Phụ thuộc:** US013 (tạo tài khoản SV), US005
- **Tiêu chí chấp nhận:**
  1. *Cho* SV0001 có tài khoản trạng thái "Chưa kích hoạt", *khi* đăng nhập bằng mã SV và mật khẩu kích hoạt, *thì* hệ thống chuyển ngay tới màn hình "Đổi mật khẩu lần đầu"; mọi URL khác đều chuyển hướng về màn hình này cho tới khi đổi xong.
  2. *Cho* SV đặt mật khẩu mới đạt chính sách (≥ 8 ký tự, có chữ và số, khác mật khẩu kích hoạt, không chứa mã SV) và xác nhận thông báo xử lý dữ liệu cá nhân, *khi* lưu, *thì* tài khoản chuyển "Đang hoạt động" và lưu thời điểm kích hoạt.
  3. *Cho* mật khẩu kích hoạt đã quá 14 ngày (tham số), *khi* SV đăng nhập, *thì* báo "Mật khẩu kích hoạt đã hết hạn, liên hệ giảng viên lớp học phần để được cấp lại".
  4. *Cho* tài khoản GV do QT tạo (US015), *khi* GV đăng nhập lần đầu, *thì* cũng phải đi qua cùng luồng đổi mật khẩu bắt buộc.

#### US015 — Quản lý tài khoản giảng viên
- **User story:** Là quản trị hệ thống, tôi muốn tạo, nhập hàng loạt, khóa/mở khóa tài khoản giảng viên (kể cả thỉnh giảng có thời hạn) để chỉ người có trách nhiệm mới truy cập hệ thống.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 2
- **Nguồn:** QĐ180 Đ2, Đ5 (phân quyền, trong khoảng thời gian xác định); ĐX
- **Phụ thuộc:** US006
- **Tiêu chí chấp nhận:**
  1. *Cho* QT nhập họ tên, email, khoa/bộ môn, loại (cơ hữu/thỉnh giảng) và hạn hiệu lực (bắt buộc với thỉnh giảng), *khi* lưu, *thì* tài khoản được tạo ở trạng thái "Chưa kích hoạt" và email kích hoạt được gửi; nếu email đã có *thì* báo "Email đã được dùng bởi tài khoản khác" và không tạo.
  2. *Cho* QT tải tệp Excel mẫu gồm 30 GV trong đó dòng 5 sai định dạng email, *khi* xem trước, *thì* hệ thống báo "Dòng 5: email không hợp lệ", cho nhập 29 dòng hợp lệ và tải về báo cáo lỗi.
  3. *Cho* QT khóa tài khoản GV, *khi* GV đang đăng nhập, *thì* phiên bị hủy trong ≤ 1 phút, lần đăng nhập sau báo "Tài khoản đã bị khóa, liên hệ quản trị"; học phần, NHCH, lớp do GV đó tạo vẫn nguyên vẹn và người được chia sẻ vẫn dùng được.
  4. *Cho* GV thỉnh giảng có hạn hiệu lực 31/01/2027, *khi* tới 00:00 ngày 01/02/2027, *thì* tài khoản tự chuyển "Hết hiệu lực"; 7 ngày trước đó GV và QT nhận email nhắc.
  5. *Cho* tài khoản GV đã có dữ liệu, *khi* QT tìm chức năng xóa, *thì* không có; chỉ có "Khóa" và "Chuyển quyền chủ học phần" sang GV khác (có ghi nhật ký).

#### US016 — Hồ sơ cấu hình lớp Trường theo QĐ 180
- **User story:** Là quản trị hệ thống, tôi muốn đặt giá trị mặc định và cờ khóa của hồ sơ cấu hình lớp Trường theo QĐ 180, có lưu phiên bản, để mọi học phần kế thừa cùng một chuẩn và chỉ QT được thay đổi.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 2
- **Nguồn:** QĐ180 Đ3.1a, Đ3.2a, Đ3.2b, Đ3.2c, Đ4.2, Đ5; ĐX (dung sai ±5 điểm %, bảng ánh xạ số TC → số câu, cửa sổ sinh/xuất đề, dạng TN khác, mã độ khó M1–M4)
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* QT mở "Hồ sơ lớp Trường" lần đầu, *khi* màn hình tải xong, *thì* hiển thị đủ 22 tham số ở bảng Ghi chú, mỗi tham số có giá trị gốc QĐ 180, đơn vị, cấp (câu / ngân hàng / đề / bài / HP), căn cứ (vd "QĐ180 Đ3.2b") và cờ "Khóa — lớp dưới không được nới"; màn hình **không** có trường "mức áp dụng" (mức Chặn/Cảnh báo do bộ quy tắc US027 gán).
  2. *Cho* QT mở nhóm "Cơ cấu độ khó", *khi* xem, *thì* có 2 tham số tách biệt: "Cơ cấu độ khó của ngân hàng TN" = 25/35/25/15 % (M1/M2/M3/M4), dung sai ±5 điểm %, và "Cơ cấu độ khó của đề TN" = "Không ràng buộc ở cấp Trường" (không nhập được tỷ lệ; cấu trúc đề của bộ môn do hồ sơ HP khai ở US028); *khi* QT sửa cơ cấu ngân hàng thành 30/35/25/15 và lưu, *thì* bị chặn với thông báo "Tổng tỷ lệ các mức độ khó phải bằng 100% (hiện 105%)".
  3. *Cho* QT đổi một giá trị theo hướng nới lỏng so với QĐ 180 (vd số phương án tối thiểu 4 → 3), *khi* lưu, *thì* hệ thống yêu cầu nhập lý do và xác nhận "Giá trị này thấp hơn quy định QĐ 180"; sau khi lưu tạo phiên bản hồ sơ mới (số phiên bản, người sửa, thời điểm, lý do) và ghi nhật ký.
  4. *Cho* tham số "Cửa sổ sinh/xuất đề thi KTHP" đang ở giá trị mặc định "Tắt", *khi* QT bật với khoảng "từ T−21 đến T−1 ngày" (T = ngày thi KTHP khai ở US205) và lưu, *thì* tạo phiên bản hồ sơ mới và giá trị hiệu lực hiển thị "Bật: T−21 → T−1"; *khi* QT nhập "từ T−1 đến T−21", *thì* bị từ chối "Ngày bắt đầu cửa sổ phải trước ngày kết thúc"; khi tham số Tắt, việc sinh/xuất đề (US051, US059) không bị giới hạn theo thời điểm.
  5. *Cho* GV đăng nhập, *khi* mở "Quy định mặc định của Trường", *thì* xem được toàn bộ tham số ở chế độ chỉ đọc; mọi yêu cầu sửa gửi thẳng tới API đều bị từ chối (403).
  6. *Cho* hồ sơ đã qua nhiều phiên bản, *khi* QT bấm "Khôi phục giá trị gốc QĐ 180", *thì* mọi tham số trở về bảng gốc và tạo thêm một phiên bản mới (không xóa lịch sử).
- **Ghi chú:** Ranh giới — US016 chỉ lưu **giá trị, cờ khóa và phiên bản** của tham số. **US027** là nơi duy nhất gán mức (Chặn/Cảnh báo), phạm vi theo mục đích ngân hàng và thông điệp cho quy tắc sinh từ tham số. Kế thừa xuống hồ sơ HP (chỉ được siết): US028; bảng tiến độ lấp ngân hàng: US042; nhắc hạn: US147; áp vào sinh/xuất đề: US051, US059; mẫu tệp xuất: US204. Kích hoạt: tham số cấp ngân hàng áp cho ngân hàng có mục đích Thi KTHP (QĐ 180 ghi "khoảng" nên ở mức Cảnh báo — VĐM03); tham số cấp đề và cấp bài áp cho bài thuộc thành phần đánh giá có cờ Thi KTHP (US021). Độ khó lưu mã cố định M1–M4, nhãn hiển thị theo hình thức. Bảng tham số mặc định:

| Nhóm | Tham số | Cấp | Mặc định | Căn cứ |
|---|---|---|---|---|
| Chung | Thang độ khó danh nghĩa (mã lưu M1–M4) | Câu | 4 mức; nhãn TN: Tương đối dễ / Trung bình / Tương đối khó / Khó; nhãn TL: Dễ / Trung bình / Tương đối khó / Khó | QĐ180 Đ3.2a, Đ3.2b; ĐX (mã M1–M4 — VĐM05) |
| Trắc nghiệm | Số phương án tối thiểu | Câu | 4 | QĐ180 Đ3.2b |
| Trắc nghiệm | Số đáp án đúng (thi KTHP) | Câu | đúng 1 | QĐ180 Đ3.2b |
| Trắc nghiệm | Dạng TN khác được phép (nhiều đáp án, đúng/sai nhiều ý, điền khuyết, ghép cặp, sắp thứ tự, câu chùm) | Câu | Bật cho kiểm tra thường xuyên/giữa kỳ; Tắt cho thi KTHP | ĐX (VĐM06) |
| Trắc nghiệm | Cơ cấu độ khó của **ngân hàng** TN (M1/M2/M3/M4) | Ngân hàng | 25/35/25/15 %; dung sai ±5 điểm % | QĐ180 Đ3.2b ("khoảng"); ĐX (dung sai — VĐM03) |
| Trắc nghiệm | Cơ cấu độ khó của **đề** TN | Đề | Không ràng buộc ở cấp Trường; hồ sơ HP khai "cấu trúc đề của bộ môn" (US028) | QĐ180 Đ5 (đề theo cấu trúc bộ môn), PL10 mục D |
| Trắc nghiệm | Quy mô ngân hàng | Ngân hàng | khoảng 100 câu/tín chỉ | QĐ180 Đ3.2b |
| Trắc nghiệm | Số câu/đề | Đề | 30–50 câu; bảng ánh xạ số TC → số câu do QT khai | QĐ180 Đ5; ĐX (bảng ánh xạ — VĐM04) |
| Trắc nghiệm | Số mã đề tối thiểu | Bài | 2 | QĐ180 Đ5 |
| Trắc nghiệm | Thang chấm | Bài | 100, quy đổi thang 10 | QĐ180 Đ3.2b |
| Tự luận | Số đề tối thiểu trong ngân hàng đề | Ngân hàng | 5 đề/tín chỉ | QĐ180 Đ3.2a |
| Tự luận | Số câu/đề; ý nhỏ nhất | Đề | ≥ 2 câu; 0,1 điểm; thang 10 | QĐ180 Đ3.2a |
| Tự luận | Thời lượng | Đề | 2 TC → 60 phút; ≥ 3 TC → 90 phút; 1 TC do QT khai | QĐ180 Đ3.2a; ĐX (1 TC — VĐM04) |
| Tự luận | Đề chọn cho mỗi lớp/nhóm lớp thi cùng giờ | Bài | 1 chính thức + 1 dự bị | QĐ180 Đ5 |
| Vấn đáp | Số câu ngân hàng | Ngân hàng | > 50 câu/học phần | QĐ180 Đ3.2c |
| Vấn đáp | Số câu/phiếu; số phiếu | Đề | ≥ 2 câu/phiếu; ≥ 50% số SV/phòng | QĐ180 Đ5 (số phiếu); ĐX (≥ 2 câu/phiếu — VĐM08) |
| Phạm vi | Hình thức không lập NHCH thi | HP | tiểu luận, thí nghiệm/thực hành, đồ án, thực tập, ĐATN/khóa luận | QĐ180 Đ3.1a |
| Mốc thời gian | Đóng băng sửa NHCH trước ngày thi KTHP (ngày thi khai ở US205) | Ngân hàng | 30 ngày | QĐ180 Đ4.2 |
| Mốc thời gian | Chọn/tạo đề trước ngày thi (P. KT&ĐBCL thực hiện; hệ thống chỉ dùng để nhắc GV bàn giao) | Bài | 3 tuần | QĐ180 Đ5 |
| Mốc thời gian | Cửa sổ sinh/xuất đề thi KTHP | Đề | Tắt; khi bật, mặc định từ T−21 đến T−1 (T = ngày thi) | QĐ180 Đ5 ("trong khoảng thời gian xác định"); ĐX (VĐM33) |
| Mốc thời gian | Rà soát tổng thể NHCH | Ngân hàng | 2 năm/lần | QĐ180 Đ4.2 |
| Mốc thời gian | Cập nhật NHCH đầu học kỳ | Ngân hàng | trước ngày bắt đầu HK (nhắc trước 14 ngày) | QĐ180 Đ3.1b; ĐX (số ngày nhắc) |

#### US017 — Nhật ký hệ thống
- **User story:** Là quản trị hệ thống, tôi muốn xem, lọc và xuất nhật ký hệ thống (ai, làm gì, trên đối tượng nào, khi nào, từ đâu) gồm cả việc xem/xuất/in đề và đáp án để truy vết khi có sai sót hoặc nghi lộ đề.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ5 (phân quyền, bảo mật NHCH), Đ6 (xử lý sai sót, lộ đề); BM:Moodle (logs); ĐX
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* GV xem bản GV (có đáp án) của mã đề 101, xuất PDF rồi in, *khi* QT tra nhật ký, *thì* có 3 bản ghi riêng ("Xem đề", "Xuất đề PDF", "In đề"), mỗi bản ghi có thời điểm tới giây, tài khoản, vai trò, IP, đối tượng (HP, đề, mã đề, phiên bản).
  2. *Cho* nhật ký 1 triệu bản ghi, *khi* QT lọc theo loại sự kiện "Xuất đề", người dùng và khoảng ngày, *thì* kết quả trả về ≤ 3 giây và xuất được CSV.
  3. *Cho* bất kỳ tài khoản nào (kể cả QT), *khi* tìm cách sửa/xóa bản ghi nhật ký qua giao diện hoặc API, *thì* không có chức năng này; nhật ký là ghi-nối-tiếp có chuỗi băm, công cụ "Kiểm tra toàn vẹn" báo "Toàn vẹn" hoặc chỉ ra bản ghi đầu tiên bị sai lệch.
  4. *Cho* bài kiểm tra online đã phát sinh 250 sự kiện hành vi làm bài (rời tab, thoát toàn màn hình, đổi IP, nhiều phiên — US108), *khi* QT tra nhật ký hệ thống và lọc theo mọi loại sự kiện, *thì* không có sự kiện hành vi nào trong kết quả và danh mục loại sự kiện không có nhóm "Hành vi làm bài"; nhật ký hành vi lưu tách riêng, chỉ GV của bài truy cập (NFR13); tài khoản QT gọi thẳng API nhật ký hành vi nhận 403.
- **Ghi chú:** Danh mục sự kiện tối thiểu: đăng nhập thành công/thất bại, khóa/mở khóa TK, đổi quyền/chia sẻ, tạo/sửa/xóa HP–CLO–thành phần đánh giá–câu hỏi–đề, xem/xuất/in đề và đáp án, đổi cấu hình (US016, US009), sao lưu/khôi phục, truy cập bị từ chối. Phần GV xem nhật ký truy cập đề và NHCH của HP mình đã tách sang US207. Thời hạn lưu nhật ký: VĐM13.

#### US018 — Sao lưu và khôi phục
- **User story:** Là quản trị hệ thống, tôi muốn sao lưu tự động có mã hóa và khôi phục được khi sự cố để không mất ngân hàng câu hỏi, bài làm và điểm.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ5 (NHCH lưu trong CSDL, được mã hóa); TT08/2025 (thời hạn lưu bài thi, bảng điểm); ĐX
- **Phụ thuộc:** —
- **Tiêu chí chấp nhận:**
  1. *Cho* lịch mặc định 01:00 hằng ngày, *khi* tới giờ, *thì* tạo bản sao lưu đầy đủ CSDL và tệp đính kèm (ảnh câu hỏi, bản scan biên bản, bài nộp), được mã hóa, lưu ở vị trí tách khỏi máy chủ ứng dụng; danh sách hiển thị thời điểm, dung lượng, trạng thái, mã kiểm tra.
  2. *Cho* một lần sao lưu thất bại, *khi* tiến trình kết thúc lỗi, *thì* QT nhận email và cảnh báo đỏ trên trang Quản trị trong ≤ 15 phút.
  3. *Cho* chính sách giữ mặc định 30 bản ngày + 12 bản tháng, *khi* phát sinh bản thứ 31, *thì* bản ngày cũ nhất bị xóa tự động và ghi nhật ký.
  4. *Cho* QT chọn một bản và bấm "Khôi phục", *khi* xác nhận, *thì* phải nhập lại mật khẩu và gõ đúng tên bản sao lưu; hệ thống tạo sao lưu tức thời trước khi khôi phục, chuyển chế độ bảo trì (người dùng thấy thông báo) và ghi nhật ký.
  5. *Cho* đang có ≥ 1 bài kiểm tra online diễn ra, *khi* QT bấm "Khôi phục", *thì* bị chặn với danh sách bài đang diễn ra.
  6. *Cho* ngoài bản đầy đủ lúc 01:00, nhật ký giao dịch CSDL (WAL) được sao lưu liên tục ra vị trí sao lưu mỗi ≤ 15 phút, *khi* QT chọn "Khôi phục tới thời điểm" T = 14:37 ngày 10/12/2026 trên môi trường kiểm tra, *thì* dữ liệu khôi phục chứa mọi giao dịch đã xác nhận trước ít nhất 14:22 (mất tối đa 15 phút dữ liệu) và màn hình hiện thời điểm WAL gần nhất đã sao lưu; *khi* WAL không được đẩy ra quá 15 phút, *thì* QT nhận cảnh báo như tiêu chí 2.
- **Ghi chú:** Có chức năng "Khôi phục thử" vào môi trường kiểm tra để xác minh bản sao lưu dùng được (khuyến nghị hằng quý). Mục tiêu RPO/RTO: NFR08 (RPO ≤ 15 phút nhờ tiêu chí 6).

#### US097 — Quên mật khẩu qua email
- **User story:** Là giảng viên hoặc sinh viên, tôi muốn tự đặt lại mật khẩu qua liên kết gửi tới email đăng ký để lấy lại quyền truy cập mà không phải chờ người khác.
- **Actor:** GV, SV · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** ĐX
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* người dùng nhập email hoặc mã SV ở "Quên mật khẩu", *khi* bấm "Gửi", *thì* luôn hiển thị cùng một thông báo "Nếu thông tin khớp một tài khoản, hướng dẫn đặt lại đã được gửi tới email đã đăng ký" (không lộ tài khoản có tồn tại hay không).
  2. *Cho* liên kết đặt lại đã gửi, *khi* mở sau 30 phút hoặc mở lần thứ hai, *thì* hiển thị "Liên kết không còn hiệu lực".
  3. *Cho* mật khẩu mới dưới 8 ký tự hoặc không có cả chữ và số, *khi* lưu, *thì* bị từ chối với thông báo nêu rõ điều kiện chưa đạt.
  4. *Cho* đặt lại thành công, *khi* hoàn tất, *thì* mọi phiên đăng nhập khác của tài khoản bị hủy và người dùng nhận email xác nhận.
  5. *Cho* SV chưa có email trong hồ sơ, *khi* yêu cầu đặt lại, *thì* (sau thông báo chung ở tiêu chí 1) trang trợ giúp hướng dẫn "Liên hệ giảng viên lớp học phần để được cấp lại mật khẩu" (US023).

#### US098 — Danh mục phòng máy và dải IP
- **User story:** Là quản trị hệ thống, tôi muốn quản lý danh mục phòng máy/phòng thi (tên, tòa nhà, sức chứa, số máy, dải IP) để giảng viên chọn phòng và giới hạn IP khi tổ chức bài kiểm tra mà không phải tự nhập dải IP.
- **Actor:** Quản trị hệ thống · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** caira (ExamRoom, ip-range guard); KTest (khóa IP theo máy); ĐX
- **Phụ thuộc:** US006
- **Tiêu chí chấp nhận:**
  1. *Cho* QT đang ở màn hình danh mục phòng, *khi* thêm phòng "P208" sức chứa 40, dải IP `10.10.8.0/24` *thì* phòng được lưu và xuất hiện trong danh sách chọn phòng của giảng viên khi đặt giới hạn dải IP cho bài kiểm tra (US064).
  2. *Cho* QT nhập dải IP sai cú pháp (vd `10.10.8.300/24`) *khi* lưu *thì* hệ thống báo lỗi tại trường dải IP và không lưu.
  3. *Cho* phòng "P208" đang được dùng cho một bài kiểm tra chưa đóng, *khi* QT sửa dải IP *thì* hệ thống cảnh báo tên bài kiểm tra bị ảnh hưởng và chỉ áp dụng dải mới cho lượt vào bài sau thời điểm sửa; thao tác được ghi nhật ký.
- **Ghi chú:** Khóa theo IP chỉ đúng khi mỗi máy có IP riêng mà máy chủ nhìn thấy được (không qua NAT/proxy) — cần P. CNTT xác nhận dải IP từng phòng (VĐM17). Khi chưa có danh mục này, GV nhập tay dải IP ở US064 (phụ thuộc tùy chọn).

#### US204 — Thư viện mẫu xuất
- **User story:** Là quản trị hệ thống, tôi muốn quản lý thư viện mẫu xuất (.docx/.xlsx) có trường giữ chỗ — PL1–PL13, đề bản SV/bản GV, phiếu chấm rubric, bảng điểm theo mẫu P. Đào tạo, biên bản điều chỉnh điểm, biên bản vi phạm, báo cáo cải tiến — theo phiên bản, để mọi tệp xuất đúng mẫu Trường mà không sửa code.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ3.1c (soạn theo mẫu thống nhất toàn Trường), PL1–PL13; ĐX (thư viện mẫu có trường giữ chỗ, phiên bản mẫu)
- **Phụ thuộc:** US001
- **Tiêu chí chấp nhận:**
  1. *Cho* QT tải lên mẫu .docx cho PL5 có các trường giữ chỗ (`{{TEN_HP}}`, `{{BANG_CAU_HOI}}`…), *khi* lưu, *thì* hệ thống kiểm tra đủ trường giữ chỗ bắt buộc của loại mẫu; thiếu trường thì báo "Mẫu PL5 thiếu {{BANG_CAU_HOI}}" và không nhận mẫu; tệp không phải .docx/.xlsx hoặc lớn hơn 5 MB bị từ chối.
  2. *Cho* mẫu PL5 phiên bản 2 được phát hành lúc 08:00 ngày 01/10/2026 (phiên bản 1 vẫn được lưu), *khi* GV xuất PL5 sau thời điểm đó, *thì* tệp dùng phiên bản 2 và chân trang ghi "Mẫu PL5 — phiên bản 2"; các tệp đã xuất trước đó không thay đổi.
  3. *Cho* loại mẫu "Bảng điểm theo mẫu P. Đào tạo" chưa có mẫu do QT tải lên, *khi* GV xuất bảng điểm (US091), *thì* hệ thống dùng mẫu mặc định đi kèm phần mềm và hiện cảnh báo "Đang dùng mẫu mặc định — QT chưa nạp mẫu Trường".
  4. *Cho* QT mở "Thư viện mẫu xuất", *khi* màn hình tải xong, *thì* thấy đủ 22 loại mẫu (PL1–PL13, đề bản SV, đề bản GV, phiếu đáp án theo mã đề, phiếu chấm rubric, bảng điểm, biên bản điều chỉnh điểm, biên bản vi phạm/đề nghị xử lý, báo cáo cải tiến, thông báo chỉnh sửa trong thời gian đóng băng), mỗi loại có trạng thái "Mẫu Trường — phiên bản n" hoặc "Mặc định", nút "Tải mẫu mặc định" và "Xem trước bằng dữ liệu mẫu" (sinh tệp từ dữ liệu giả định DBS201 trong ≤ 10 giây).
- **Ghi chú:** Phần tải mẫu Word phụ lục trước đây nằm ở US027 nay chuyển về đây; US027 chỉ còn quy tắc soát. US này chỉ quản lý **tệp mẫu**; nội dung điền vào mẫu do các US xuất tương ứng đảm nhiệm (vd US043, US145, US059, US060, US061, US091). Mẫu biểu gốc cần Trường cung cấp: VĐM15.

#### US206 — Trang chủ giảng viên tối thiểu
- **User story:** Là giảng viên, tôi muốn có trang chủ tối thiểu liệt kê học phần, lớp học phần, bài kiểm tra sắp tới và việc cần làm (chưa chấm, sắp đóng băng, chưa chọn đề) để ngay sau khi đăng nhập biết việc nào cần xử lý trước.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** BM:Moodle (Dashboard); ĐX
- **Phụ thuộc:** US001, US008, US012, US044, US063, US046, US085
- **Tiêu chí chấp nhận:**
  1. *Cho* GV A là chủ hoặc thành viên của 2 HP, phụ trách 3 lớp HK1 2026–2027 và có 2 bài kiểm tra mở trong 14 ngày tới, *khi* đăng nhập, *thì* trang chủ hiện 3 khối: "Học phần của tôi" (2 HP kèm vai trò), "Lớp học phần học kỳ hiện hành" (3 lớp kèm sĩ số), "Bài kiểm tra sắp tới" (2 bài, sắp theo thời điểm mở); trang tải xong ≤ 2 giây (p95).
  2. *Cho* 1 bài kiểm tra đã đóng còn 12 bài làm chưa có điểm, 1 ngân hàng mục đích Thi KTHP sẽ đóng băng sau 5 ngày (từ 21/11/2026, theo ngày thi khai ở US205) và 1 bài kiểm tra mở sau 3 ngày chưa chọn nguồn đề, *khi* GV mở trang chủ, *thì* khối "Việc cần làm" có đúng 3 dòng: "Chưa chấm: <tên bài> — 12 bài", "Sắp đóng băng: <tên ngân hàng> — từ 21/11/2026 (còn 5 ngày)", "Chưa chọn đề: <tên bài> — mở sau 3 ngày"; bấm mỗi dòng mở đúng màn hình xử lý.
  3. *Cho* GV đã nhập đủ 12 điểm còn thiếu ở tiêu chí 2, *khi* tải lại trang chủ, *thì* dòng "Chưa chấm" của bài đó biến mất; ngưỡng "sắp đóng băng" (mặc định ≤ 14 ngày) và "chưa chọn đề" (mặc định ≤ 7 ngày trước giờ mở) do QT cấu hình.
  4. *Cho* tài khoản GV mới chưa có dữ liệu, *khi* đăng nhập, *thì* mỗi khối hiện trạng thái rỗng kèm nút "Khai báo học phần" (US008) hoặc "Tạo lớp học phần" (US012).
- **Ghi chú:** "Chưa chấm" ở R1 gồm bài tự luận giấy chưa nhập đủ điểm (US085); câu TN chấm tự động không tính. "Sắp đóng băng" dựa trên đóng băng ở US046. "Chưa chọn đề" chỉ áp cho bài do GV tổ chức (với thi KTHP, đề do P. KT&ĐBCL chọn/tạo — QĐ 180 Đ5). Bảng điều khiển nâng cao (tiến độ ngân hàng, phúc khảo chờ, cảnh báo — US180) có từ R2 và mở rộng trang này.

#### US207 — GV xem nhật ký truy cập đề và NHCH của học phần
- **User story:** Là giảng viên chủ học phần, tôi muốn xem và xuất nhật ký xem/xuất/in đề và ngân hàng câu hỏi của học phần mình để truy vết khi nghi lộ đề (QĐ 180 Đ6d).
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 2 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** QĐ180 Đ5 (phân quyền, bảo mật NHCH), Đ6d (xác minh nguyên nhân lộ đề); ĐX
- **Phụ thuộc:** US017, US008, US011
- **Tiêu chí chấp nhận:**
  1. *Cho* GV là chủ hoặc Đồng quản lý HP DBS201, *khi* mở tab "Nhật ký truy cập" của HP, *thì* thấy (chỉ đọc) các sự kiện xem/xuất/in đề và đáp án, xem/xuất NHCH, sửa câu hỏi và chia sẻ quyền của HP đó, mỗi dòng có thời điểm tới giây, tài khoản, vai trò, IP, đối tượng; không thấy sự kiện của HP khác.
  2. *Cho* GV nghi lộ mã đề 101, *khi* lọc theo đề chứa mã đề này và khoảng 01/12/2026–20/12/2026 rồi bấm "Xuất", *thì* nhận tệp Excel/PDF gồm đúng các sự kiện xem/xuất/in của đề đó trong khoảng đã lọc, dòng đầu ghi người xuất, thời điểm xuất và mã kiểm tra toàn vẹn của nhật ký; chính thao tác xuất cũng được ghi nhật ký.
  3. *Cho* GV B chỉ là "Thành viên" của HP hoặc không được chia sẻ, *khi* mở tab "Nhật ký truy cập" hoặc gọi thẳng API nhật ký của HP, *thì* bị từ chối (403).
  4. *Cho* HP có 50.000 sự kiện, *khi* GV lọc theo loại "In đề" trong 1 tháng, *thì* kết quả trả về ≤ 3 giây.
- **Ghi chú:** Tách từ US017. Nhật ký hành vi làm bài của SV không thuộc US này (US108, US163). Tệp xuất dùng khi hủy đề do lộ (US067) và gửi P. KT&ĐBCL phối hợp xác minh.

#### US210 — Xác thực hai bước (TOTP)
- **User story:** Là quản trị hệ thống, tôi muốn bật xác thực hai bước bằng mã TOTP (bắt buộc cho tài khoản QT, tùy chọn cho GV) để tài khoản có quyền cao không bị chiếm chỉ vì lộ mật khẩu.
- **Actor:** Quản trị hệ thống · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** ĐX
- **Phụ thuộc:** US001, US002
- **Tiêu chí chấp nhận:**
  1. *Cho* QT bật chính sách "Bắt buộc xác thực hai bước cho vai trò QT", *khi* một tài khoản QT chưa đăng ký TOTP đăng nhập đúng mật khẩu, *thì* bị chuyển tới màn hình đăng ký: quét mã QR bằng ứng dụng xác thực, nhập mã 6 chữ số để xác nhận và nhận 10 mã khôi phục dùng một lần; chưa hoàn tất thì không vào được trang Quản trị.
  2. *Cho* tài khoản đã bật TOTP (chu kỳ 30 giây, chấp nhận lệch ±1 chu kỳ), *khi* đăng nhập đúng mật khẩu rồi nhập sai mã 5 lần liên tiếp, *thì* tài khoản bị khóa tạm theo quy tắc của US002 và nhật ký ghi "xác thực hai bước thất bại"; một mã đúng đã dùng thì bị từ chối nếu nhập lại trong cùng chu kỳ.
  3. *Cho* GV đã tự bật TOTP ở "Hồ sơ > Bảo mật" rồi mất điện thoại, *khi* GV đăng nhập bằng một mã khôi phục, *thì* đăng nhập được, mã đó mất hiệu lực, còn lại 9 mã và GV nhận email cảnh báo; *khi* QT chọn "Đặt lại xác thực hai bước" cho GV, *thì* phải nhập lý do và thao tác được ghi nhật ký.
- **Ghi chú:** Đáp ứng NFR09 (xác thực hai bước bắt buộc cho QT từ R2). Đăng nhập một lần qua Microsoft 365 thuộc E12.

### A.2. E02 — Học phần và đề cương OBE

#### US008 — Khai báo học phần
- **User story:** Là giảng viên, tôi muốn khai báo học phần (mã, tên, số tín chỉ, phân bổ tiết, khoa/bộ môn, hình thức thi) để làm gốc cho đề cương, ngân hàng câu hỏi và lớp học phần.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** QĐ180 Đ3.1a (hình thức không lập NHCH), Đ3.1b (NHCH theo HP, dùng lâu dài); QĐ346 (mục 2 thông tin HP); TN2.0 (bộ câu hỏi ↔ môn học)
- **Phụ thuộc:** US006, US007
- **Tiêu chí chấp nhận:**
  1. *Cho* GV nhập mã "DBS201", tên tiếng Việt/tiếng Anh, 3 TC, phân bổ (LT 45, TH 0, đồ án 0, tự học 90), 11 tuần, bộ môn quản lý, loại HP, hình thức thi KTHP "Trắc nghiệm", *khi* lưu, *thì* HP được tạo, GV trở thành "Chủ HP" và HP xuất hiện trong "Học phần của tôi".
  2. *Cho* mã "DBS201" đã tồn tại, *khi* GV khác tạo HP cùng mã, *thì* báo "Mã học phần DBS201 đã có (chủ HP: <tên GV>)" kèm nút "Gửi yêu cầu tham gia" (US011) và không tạo bản trùng.
  3. *Cho* số TC và số tiết không khớp quy đổi (mặc định 1 TC = 15 tiết LT hoặc 30 tiết TH, QT cấu hình), *khi* lưu, *thì* hiện cảnh báo vàng "3 TC tương ứng 45 tiết LT quy đổi, hiện khai 40" nhưng vẫn cho lưu.
  4. *Cho* GV chọn hình thức thi KTHP "Đồ án" (hoặc tiểu luận, thực hành, thực tập), *khi* lưu, *thì* hiển thị "Theo QĐ 180 Đ3.1a, không lập NHCH thi KTHP cho hình thức này — đánh giá bằng rubric" và HP không bị tính chỉ tiêu NHCH thi KTHP ở bảng tiến độ (US042).

#### US010 — Phiên bản đề cương
- **User story:** Là giảng viên, tôi muốn quản lý các phiên bản đề cương của học phần theo năm học/khóa áp dụng để thay đổi đề cương không làm hỏng dữ liệu các lớp đã dạy.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 1
- **Nguồn:** QĐ180 Đ3.1b (cập nhật đầu HK), Đ4.2 (rà soát 2 năm/lần); QĐ346; ĐX
- **Phụ thuộc:** US008; US009 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* DBS201 có phiên bản "ĐC 2024" đang áp dụng, *khi* GV tạo "ĐC 2026" (năm học bắt đầu 2026–2027, khóa áp dụng K2026, số QĐ ban hành, tệp đề cương gốc PDF/DOCX đính kèm), *thì* bản mới ở trạng thái "Nháp" và "ĐC 2024" không thay đổi.
  2. *Cho* phiên bản Nháp còn lỗi chặn (tổng trọng số thành phần ≠ 100% hoặc phân bổ CLO của một thành phần ≠ 100%), *khi* GV bấm "Đưa vào áp dụng", *thì* bị chặn kèm danh sách lỗi; hết lỗi chặn thì chuyển "Đang áp dụng" (cảnh báo không chặn).
  3. *Cho* phiên bản đang được ≥ 1 lớp học phần hoặc bài kiểm tra sử dụng, *khi* GV thêm/xóa CLO, đổi trọng số hoặc cấu trúc chương, *thì* bị chặn với thông báo "Phiên bản đang được dùng bởi lớp DBS201-01 — hãy tạo phiên bản mới"; chỉ được sửa câu chữ mô tả và mọi lần sửa được lưu lịch sử.
  4. *Cho* 2 phiên bản, *khi* GV chọn "So sánh", *thì* thấy bảng khác biệt: CLO thêm/bớt/đổi nội dung/đổi mức Bloom, trọng số thành phần, tiết từng chương.
  5. *Cho* 2 phiên bản cùng khai áp dụng cho K2026 trong cùng năm học, *khi* đưa bản thứ hai vào áp dụng, *thì* hệ thống hỏi "Ngừng áp dụng ĐC 2024 cho K2026?" để tránh chồng lấn.
- **Ghi chú:** Khóa áp dụng chọn từ danh mục khóa tuyển của US009 (Should); khi chưa có US009 thì nhập dạng văn bản (vd "K2026") và được ánh xạ sang danh mục khi US009 hoàn thành — vì vậy phụ thuộc này là tùy chọn.

#### US011 — Chia sẻ học phần với GV đồng giảng
- **User story:** Là giảng viên, tôi muốn chia sẻ học phần với giảng viên đồng giảng theo vai trò và thời hạn để cùng xây dựng đề cương, ngân hàng và tổ chức lớp mà vẫn kiểm soát quyền truy cập.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 2
- **Nguồn:** QĐ180 Đ5 (chỉ người được phân quyền, trong khoảng thời gian xác định); ĐX
- **Phụ thuộc:** US008, US007
- **Tiêu chí chấp nhận:**
  1. *Cho* chủ HP DBS201, *khi* mời GV khác (tìm theo email/họ tên, chỉ tài khoản GV đang hoạt động) với vai trò "Đồng quản lý" (sửa đề cương, mời thêm người) hoặc "Thành viên" (xem đề cương, tạo lớp HP gắn HP này), *thì* GV được mời nhận thông báo và HP xuất hiện trong danh sách của họ sau khi chấp nhận.
  2. *Cho* lời mời có thời hạn đến 31/01/2027, *khi* hết ngày đó, *thì* quyền tự thu hồi, GV mất truy cập và nhật ký ghi "hết hạn chia sẻ".
  3. *Cho* chủ HP thu hồi quyền của GV B, *khi* GV B tải lại trang, *thì* không còn truy cập HP; dữ liệu GV B đã tạo (câu hỏi, lớp) vẫn giữ nguyên và ghi tác giả là GV B.
  4. *Cho* GV khác gửi "Yêu cầu tham gia" (từ US008), *khi* chủ HP mở hộp yêu cầu, *thì* chấp nhận (chọn vai trò, thời hạn) hoặc từ chối được; người yêu cầu nhận thông báo kết quả.
  5. *Cho* chủ HP chọn "Chuyển quyền chủ HP" cho một Đồng quản lý, *khi* người nhận xác nhận, *thì* quyền chủ được chuyển và chủ cũ trở thành Đồng quản lý; chưa xác nhận thì không có gì thay đổi.
- **Ghi chú:** Quyền trên NHCH (đồng soạn, phản biện chéo, chỉ xem) do E04 định nghĩa, kế thừa danh sách thành viên HP.

#### US019 — Chuẩn đầu ra học phần (CLO)
- **User story:** Là giảng viên, tôi muốn khai báo CLO (mã, nội dung, miền, mức Bloom, CLO cốt lõi) và ngưỡng đạt CLO để mọi câu hỏi, thành phần đánh giá và báo cáo đều neo vào chuẩn đầu ra.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ3.1d (bám sát chuẩn đầu ra HP); QĐ346 (Bảng 2, quy ước bộ CLO); VKU (bảng đề đáp ứng CLO); HT (Bloom — Anderson & Krathwohl); ĐX (ngưỡng đạt CLO mặc định 5,0/10 và 70% — VĐM14)
- **Phụ thuộc:** US010
- **Tiêu chí chấp nhận:**
  1. *Cho* phiên bản Nháp, *khi* GV thêm CLO với mã (gợi ý CLO1, CLO2…; duy nhất trong phiên bản), nội dung (bắt buộc), miền (Nhận thức / Kỹ năng / Thái độ–tự chủ), mức (Bloom 6 mức cho nhận thức; thang Krathwohl cho thái độ; cho phép dải "Vận dụng – Đánh giá" với mức chính là mức cao nhất), CO liên kết (tùy chọn) và cờ "cốt lõi", *thì* CLO được lưu và hiện theo thứ tự GV sắp.
  2. *Cho* phiên bản có 6 CLO, hoặc CLO1 không thuộc miền thái độ, hoặc số CLO cốt lõi ≠ 1, *khi* lưu, *thì* hiện cảnh báo theo mã quy ước (CLO-QUANHIEU, CLO1-THAIDO, CLO-COTLOI) nhưng vẫn lưu; các quy ước này bật/tắt được trong cấu hình.
  3. *Cho* CLO2 đang được 42 câu hỏi và 2 thành phần đánh giá tham chiếu, *khi* GV xóa CLO2, *thì* bị chặn với thông báo "CLO2 đang được dùng ở: 42 câu hỏi, 2 thành phần đánh giá, ma trận PLO".
  4. *Cho* GV không khai ngưỡng đạt CLO, *khi* lưu phiên bản, *thì* dùng mặc định "cá nhân ≥ 5,0/10; lớp ≥ 70% SV đạt" (ĐX; sửa được theo phiên bản) — dữ liệu dùng cho US095, US096.

#### US020 — Cây phần–chương–mục và số tiết
- **User story:** Là giảng viên, tôi muốn xây cây phần–chương–mục có số tiết, tuần dạy và CLO dạy để ngân hàng câu hỏi phân nhóm theo chương và ma trận đề khớp thời lượng giảng dạy.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ1 (bao quát toàn bộ đề cương), Đ3.2a (câu hỏi phân nhóm theo phần/chương); DBS201 §3.2 (tỷ lệ câu theo chương khớp tỷ lệ tiết); TN2.0 (bộ câu hỏi → phần → chương); QĐ346 (Bảng 7)
- **Phụ thuộc:** US010
- **Tiêu chí chấp nhận:**
  1. *Cho* phiên bản Nháp, *khi* GV tạo Phần (tùy chọn) → Chương (mã C1…, tên, tiết LT, tiết TH, tuần dạy dạng số hoặc dải "2-3", CLO dạy) → Mục (mã 1.1…, tên, tiết), *thì* cây được lưu; kéo–thả đổi thứ tự được; mã chương trùng bị từ chối.
  2. *Cho* chương C2 khai 8 tiết mà các mục con cộng 7 tiết, *khi* lưu, *thì* hiện cảnh báo tại chương "Mục con cộng 7 tiết ≠ 8 tiết của chương"; tổng tiết các chương ≠ tiết LT/TH của HP thì cảnh báo ở đầu cây.
  3. *Cho* cây DBS201 gồm C1–C5 (4/8/8/8/12 tiết) và C6 "Ôn tập – tổng hợp" (5 tiết) được đánh dấu "không tính tiết nội dung", *khi* xem cột "% tiết nội dung", *thì* hiển thị C1 10% · C2 20% · C3 20% · C4 20% · C5 30% (mẫu số 40 tiết), dùng làm gợi ý tỷ lệ câu theo chương cho ma trận đề (US104).
  4. *Cho* chương C4 đang được câu hỏi tham chiếu, *khi* GV xóa chương, *thì* bị chặn; GV chỉ có thể "Gộp vào chương khác" — hệ thống liệt kê số câu hỏi sẽ chuyển tham chiếu và yêu cầu xác nhận.

#### US021 — Thành phần đánh giá
- **User story:** Là giảng viên, tôi muốn khai báo các thành phần đánh giá (tên, hình thức, trọng số, phân bổ CLO, tuần, phạm vi nội dung, cờ Thi KTHP) để hệ thống biết bài kiểm tra nào đo CLO nào, bài nào chịu quy tắc thi KTHP của QĐ 180 và tính được điểm học phần.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ1 (phạm vi NHCH thi KTHP; tự luận kết hợp trắc nghiệm), Đ3.1a (hình thức dùng rubric, không NHCH); QĐ346 (Bảng 6 kế hoạch đánh giá); VKU (trọng số CLO); TT56/2026 (thành phần, trực tuyến); ĐX (cờ Thi KTHP làm căn cứ duy nhất kích hoạt quy tắc cấp đề/cấp bài)
- **Phụ thuộc:** US019, US020
- **Tiêu chí chấp nhận:**
  1. *Cho* phiên bản Nháp, *khi* GV thêm thành phần với: nhóm (Thường xuyên / Giữa kỳ / Cuối kỳ — danh mục cấu hình), tên, hình thức (TN khách quan / Tự luận / TL + TN / Vấn đáp / Rubric: đồ án–BTL, tiểu luận, thực hành, thuyết trình / Chuyên cần / Khác), trọng số %, phân bổ CLO %, tuần đánh giá (số, hoặc ghi chú chữ), phạm vi nội dung (chọn chương), cờ "Thi KTHP", phương thức (trực tiếp/trực tuyến), kênh (tổ chức trên hệ thống / nhập điểm từ ngoài), *thì* thành phần được lưu.
  2. *Cho* thành phần "Kiểm tra trắc nghiệm" 50% khai phân bổ CLO2 40% + CLO3 50%, *khi* lưu, *thì* bị từ chối "Phân bổ CLO của thành phần phải bằng 100% (hiện 90%)".
  3. *Cho* tổng trọng số các thành phần 95%, *khi* xem kế hoạch đánh giá, *thì* thanh trạng thái đỏ "Tổng trọng số 95%/100%"; vẫn lưu nháp được nhưng không đưa đề cương vào áp dụng được (US010).
  4. *Cho* thành phần có hình thức "Rubric — đồ án", *khi* GV tìm liên kết ngân hàng câu hỏi/ma trận đề, *thì* không có lựa chọn này và kênh mặc định là "nhập điểm từ ngoài" (US088); với hình thức TN/TL/VĐ thì liên kết được NHCH của HP.
  5. *Cho* thành phần đã có điểm SV, *khi* GV đổi trọng số (trên phiên bản mới) hoặc xóa, *thì* xóa bị chặn; đổi trọng số hiện cảnh báo "Bảng điểm các lớp dùng phiên bản này sẽ được tính lại".
  6. *Cho* GV bật cờ Thi KTHP cho thành phần "Thi cuối kỳ" (TN khách quan, 50%), *khi* lưu, *thì* thành phần mang nhãn "Thi KTHP — áp quy tắc QĐ 180 cấp đề và cấp bài" trong kế hoạch đánh giá; *khi* GV bật cờ cho thành phần thứ hai trong cùng phiên bản, *thì* hiện Cảnh báo "Phiên bản đã có thành phần Thi KTHP: Thi cuối kỳ" kèm ô lý do bắt buộc (vẫn lưu được).
  7. *Cho* thành phần có cờ Thi KTHP đang được 1 ngân hàng mục đích Thi KTHP gắn vào (US025) và 2 lớp đã khai lịch thi KTHP (US205), *khi* GV bỏ cờ, *thì* bị chặn "Thành phần đang là căn cứ thi KTHP của: 1 ngân hàng, 2 lịch thi — hãy gỡ liên kết trước"; thành phần chưa có liên kết nào thì bỏ cờ được và thao tác ghi nhật ký.
  8. [Từ R2] *Cho* thành phần có hình thức rubric (đồ án–BTL, tiểu luận, thực hành, thuyết trình), *khi* GV mở thành phần, *thì* có nút "Tạo bài đánh giá theo rubric" dẫn tới US121 với thành phần được chọn sẵn.
- **Ghi chú:** **Thuộc tính "Thi KTHP":** bài kiểm tra thuộc thành phần có cờ này là bài thi KTHP. Mọi quy tắc QĐ 180 **cấp đề và cấp bài** (30–50 câu/đề, ≥ 2 mã đề, thời lượng 60/90 phút, 1 đề chính thức + 1 đề dự bị, đóng băng 30 ngày, cửa sổ sinh/xuất đề) chỉ kích hoạt theo cờ này — không theo "loại bài" (Chính thức/Thi thử/Luyện tập) của US044. Quy tắc **cấp ngân hàng** (cơ cấu 25/35/25/15, khoảng 100 câu/TC, > 50 câu VĐ, ≥ 5 đề TL/TC) kích hoạt theo *mục đích ngân hàng* = Thi KTHP; ngân hàng mục đích Thi KTHP chỉ gắn được vào thành phần có cờ này (US025). Thành phần hình thức rubric vẫn gắn được cờ Thi KTHP (vd HP thi KTHP bằng đồ án) nhưng không có quy tắc NHCH (QĐ180 Đ3.1a). Ngày thi KTHP của lớp khai ở US205.

#### US099 — PLO/PI và ma trận CLO–PLO
- **User story:** Là giảng viên, tôi muốn chọn hoặc nhập PLO/PI của chương trình đào tạo và lập ma trận CLO–PLO (mức I/R/M/A) để tổng hợp được mức đóng góp của học phần vào PLO.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** VKU (rubric CLO → PI); TT04/2025 (AUN-QA v4 TC 1.6, 4.5); QĐ346 (Bảng 3); HT (tổng hợp CLO → PLO); ĐX (GV đề xuất CTĐT/PLO, QT xác nhận — VĐM20)
- **Phụ thuộc:** US019
- **Tiêu chí chấp nhận:**
  1. *Cho* danh mục đã có CTĐT "Công nghệ thông tin — áp dụng K2026" với 10 PLO, *khi* GV chọn CTĐT này, *thì* hiện lưới 3 CLO × 10 PLO, mỗi ô chỉ nhận I, R, M, A hoặc để trống; cột PI chỉ cho chọn PI thuộc PLO của ô đó.
  2. *Cho* CTĐT chưa có trong danh mục, *khi* GV tạo đề xuất và dán bảng 2 cột (Mã | Nội dung) cho PLO và PI, *thì* CTĐT được lưu với nhãn "Do GV đề xuất — chờ QT xác nhận": GV đề xuất dùng được ngay cho ma trận của HP mình, GV khác chưa thấy CTĐT này trong danh sách chọn, và đề xuất xuất hiện trong hàng chờ "Danh mục CTĐT chờ xác nhận" của QT.
  3. *Cho* một đề xuất CTĐT đang chờ, *khi* QT xác nhận (có thể sửa mã/nội dung trước khi xác nhận), *thì* nhãn chuyển "Đã xác nhận", GV khác chọn được và từ đó chỉ QT sửa được; *khi* QT từ chối kèm lý do, *thì* GV đề xuất nhận thông báo và ma trận đã lập vẫn giữ, mang nhãn "CTĐT chưa xác nhận".
  4. *Cho* CLO2 không có ô nào được điền, *khi* soát, *thì* hiện cảnh báo "CLO2 chưa đóng góp PLO nào"; ma trận trống hoàn toàn chỉ cảnh báo, không chặn đưa đề cương vào áp dụng (không bắt GV "bịa" PLO).
  5. *Cho* HP thuộc 2 CTĐT, *khi* GV mở ma trận, *thì* mỗi CTĐT có một ma trận riêng và báo cáo PLO (US178) tách theo CTĐT.
- **Ghi chú:** Danh mục CTĐT–PLO–PI là dữ liệu gốc của P. Đào tạo (vai trò phát triển sau — E12). Ở giai đoạn này GV chỉ **đề xuất**, QT **xác nhận** trước khi GV khác dùng (VĐM20).

#### US100 — Soát nhất quán đề cương
- **User story:** Là giảng viên, tôi muốn hệ thống tự soát tính nhất quán của đề cương (phủ CLO, CLO mồ côi, tổng tiết, kiểm tra thứ chưa dạy) để phát hiện lỗi constructive alignment trước khi dùng đề cương.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** QĐ346 (bộ soát đề cương: DG-TONG, DG-CLO, CLO-MOCOI, CLO-KHONGDAY, TIET-MUC, DG-SOMHON, PHU-CLO); HT (constructive alignment); ĐX
- **Phụ thuộc:** US021
- **Tiêu chí chấp nhận:**
  1. *Cho* kế hoạch đánh giá DBS201 (Chuyên cần 10% CLO1; Bài tập nhóm 5% CLO1; Kiểm tra viết 15% CLO2; Thực hành 20% CLO3; Trắc nghiệm cuối kỳ 50% = CLO2 40% + CLO3 60%), *khi* mở bảng "Phủ CLO", *thì* hiển thị "CLO1 = 15% · CLO2 = 35% · CLO3 = 50% → tổng 100%".
  2. *Cho* CLO4 không được thành phần nào đo, hoặc không được dạy ở chương nào, *khi* soát, *thì* hiện "CLO-MOCOI: CLO4 không được thành phần nào đo" hoặc "CLO-KHONGDAY: CLO4 không được dạy ở chương nào".
  3. *Cho* thành phần "Kiểm tra viết" tuần 3 có phạm vi C1–C3 trong khi C3 dạy tuần 4–5, *khi* soát, *thì* hiện "Kiểm tra thứ chưa dạy: 'Kiểm tra viết' (tuần 3) đo C3 kết thúc tuần 5"; thành phần có tuần dạng chữ (vd "Theo lịch Trường") được bỏ qua kèm ghi chú "không soát được thứ tự".
  4. *Cho* mỗi kết quả soát, *khi* hiển thị, *thì* có mã, mức (Chặn/Cảnh báo), liên kết tới chỗ cần sửa; với Cảnh báo GV chọn được "Chấp nhận có lý do" (vd bài thi tổng hợp đo 2 CLO) — lý do được lưu và in trong báo cáo soát.
  5. *Cho* GV lưu bất kỳ thay đổi nào của phiên bản, *khi* lưu xong, *thì* kết quả soát được cập nhật trong ≤ 2 giây và xuất được báo cáo soát (PDF/Excel).

#### US101 — Cảnh báo theo quy chế đánh giá của khóa
- **User story:** Là giảng viên, tôi muốn nhận cảnh báo khi kế hoạch đánh giá không khớp quy chế của khóa (số thành phần, tỷ trọng cuối kỳ, tỷ trọng trực tuyến) để kịp điều chỉnh đề cương trước khi dạy.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** TT56/2026; QĐ180 (căn cứ TT 08/2021); ĐX
- **Phụ thuộc:** US021, US009
- **Tiêu chí chấp nhận:**
  1. *Cho* phiên bản áp dụng cho K2026 (bộ "TT 56/2026"), HP 3 TC có 2 thành phần, *khi* soát, *thì* hiện cảnh báo "Quy chế TT 56/2026: HP ≥ 2 TC cần tối thiểu 3 điểm thành phần (hiện 2)"; với HP 1 TC ngưỡng là 2.
  2. *Cho* thành phần gắn cờ "Thi KTHP" có trọng số 40%, *khi* soát theo bộ "TT 56/2026", *thì* cảnh báo "Thi cuối kỳ phải ≥ 50% (hiện 40%)"; *cho* tổng trọng số các thành phần "trực tuyến" là 60% *thì* cảnh báo "Đánh giá trực tuyến ≤ 50% (hiện 60%)".
  3. *Cho* phiên bản áp dụng cho cả K2025 (bộ "TT 08/2021") và K2026 (bộ "TT 56/2026"), *khi* soát, *thì* kết quả hiển thị tách theo từng khóa kèm tên văn bản/điều khoản căn cứ do QT khai.
  4. *Cho* mọi kết quả của nhóm quy tắc này, *khi* GV đưa đề cương vào áp dụng, *thì* không bị chặn (chỉ là Cảnh báo); quy tắc QT đặt "Tắt" thì không hiển thị.
  5. *Cho* đề cương DBS201 mẫu (5 thành phần, cuối kỳ 50%, không có thành phần trực tuyến), *khi* soát theo "TT 56/2026", *thì* không có cảnh báo nào.

#### US102 — Nhập đề cương từ JSON
- **User story:** Là giảng viên, tôi muốn nhập đề cương từ tệp JSON theo lược đồ đề cương mẫu Trường để dùng lại ngay đề cương đã soạn và soát bằng công cụ đề cương.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R1 · **Sprint:** 16
- **Nguồn:** QĐ346 (lược đồ JSON của skill de-cuong-hoc-phan); ĐX
- **Phụ thuộc:** US008, US010, US019, US099, US020, US021
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp JSON đúng lược đồ, *khi* tải lên, *thì* hệ thống ánh xạ: `meta` (ma_hp, ten_vi, ten_en, tin_chi, phan_bo, so_tuan, khoa) → học phần; `cos` → CO; `clos` (id, co, bloom, mo_ta, cot_loi) → CLO; `plo_matrix` (clo, plo, muc, pi) → ma trận CLO–PLO; `ke_hoach` (ma, tuan, ten, lt, th, clos, muc[]) → cây chương–mục; `danh_gia` (nhom, trong_so, items[ten, trong_so, clo{}, rubric, tuan_dg]) → thành phần đánh giá; `rubrics[].do_noi_dung` → phạm vi nội dung của thành phần; `nguong_clo` → ngưỡng đạt CLO.
  2. *Cho* tệp mẫu `csdl-3tc.json`, *khi* xem trước, *thì* thấy DBS201 3 TC · 3 CO · 3 CLO (CLO3 cốt lõi; mức Bloom dạng dải như "Vận dụng – Phân tích – Đánh giá" được giữ nguyên văn và lấy mức chính cao nhất) · 6 chương tổng 45 tiết LT · 3 nhóm / 5 thành phần tổng 100% · phủ CLO "CLO1 15% · CLO2 35% · CLO3 50%"; ma trận PLO trống → 1 cảnh báo, không chặn.
  3. *Cho* các trường không có trong lược đồ JSON (hình thức, cờ Thi KTHP, trực tuyến), *khi* nhập, *thì* hệ thống gợi ý theo tên thành phần/rubric (vd "trắc nghiệm" → TN khách quan, nhóm "cuối học phần" → Thi KTHP) và đánh dấu "Cần xác nhận"; phiên bản chưa thể đưa vào áp dụng cho tới khi GV xác nhận hết.
  4. *Cho* tệp có giá trị "«CẦN ĐIỀN: …»", *khi* nhập, *thì* trường tương ứng để trống và xuất hiện trong danh sách "Cần điền"; *cho* tệp sai cú pháp hoặc thiếu khóa bắt buộc (`meta.ma_hp`, `meta.ten_vi`, `clos`), *thì* báo lỗi kèm đường dẫn khóa (vd "clos[2].bloom: thiếu") và không nhập gì.
  5. *Cho* tệp có `rubrics[]` (tiêu chí, trọng số, 5 mức mô tả), *khi* nhập, *thì* các rubric được lưu nguyên văn kèm phiên bản, hiển thị ở tab "Rubric nhập từ đề cương" (chỉ đọc) để E07 chuyển thành rubric chỉnh sửa được ở R2; `tu_hoc`, `tai_lieu`, `chinh_sach` được lưu làm phụ lục chỉ đọc.
- **Ghi chú:** Lược đồ JSON hiện chưa có MA_ND, hình thức đánh giá, cờ trực tuyến, cờ Thi KTHP — đề xuất mở rộng (VĐM29). Xuất ngược đề cương ra JSON cùng lược đồ để dựng .docx bằng công cụ đề cương là việc nên làm tiếp (VĐM29). JSON không có MA_ND nên US này không phụ thuộc US130 (R2).

#### US130 — Đơn vị kiến thức (MA_ND)
- **User story:** Là giảng viên, tôi muốn khai báo đơn vị kiến thức (mã nội dung đo MA_ND) cho từng chương, có cờ "phạm vi phụ", để câu hỏi được gắn vào đúng nội dung đo và soát được độ phủ đề cương.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** DBS201 §2 (neo đề cương), §7 (bảng mã nội dung đo, phạm vi phụ); ĐX
- **Phụ thuộc:** US020
- **Tiêu chí chấp nhận:**
  1. *Cho* chương C1, *khi* GV thêm đơn vị kiến thức với mã (duy nhất trong phiên bản, gợi ý mẫu "C1.XXX"), mô tả, mục giáo trình tham chiếu (vd "1.1.1 – 1.1.3"), CLO đo (tùy chọn, nhiều), cờ "Phạm vi phụ" và cờ "Dạy nhưng không đo", *thì* đơn vị được lưu dưới chương C1.
  2. *Cho* GV dán bảng 4 cột (Mã | Đơn vị kiến thức | Mục giáo trình | Phạm vi phụ "○") gồm 9 dòng, trong đó 1 dòng trùng mã, *khi* nhập, *thì* tạo 8 đơn vị và báo "Dòng 6: mã C1.META đã tồn tại".
  3. *Cho* phiên bản đã khai đủ, *khi* mở bảng tổng hợp, *thì* thấy số mã theo chương và số mã phạm vi phụ (vd "48 mã — C1: 9 · C2: 9 · C3: 9 · C4: 9 · C5: 12 — 3 phạm vi phụ").
  4. *Cho* mã C4.TRIGGER đã được câu hỏi tham chiếu, *khi* GV đổi mã hoặc xóa, *thì* bị chặn; chỉ được sửa mô tả hoặc chọn "Ngừng dùng" (câu cũ giữ tham chiếu, câu mới không chọn được mã này).
- **Ghi chú:** Thuộc tính mở rộng gắn với MA_ND (vd Khối A/B1/B2) khai qua hồ sơ cấu hình (E05). Các quy tắc "mọi MA_ND không phải phạm vi phụ phải có ≥ 1 câu" (R21) và "phạm vi phụ tối đa 1 câu dễ/đề" thuộc E05/E06.

#### US131 — Nhập đề cương từ Excel
- **User story:** Là giảng viên, tôi muốn nhập học phần và đề cương từ tệp Excel theo mẫu để không phải gõ lại dữ liệu đã có.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** ĐX
- **Phụ thuộc:** US008, US010, US019, US099, US020, US130, US021
- **Tiêu chí chấp nhận:**
  1. *Cho* GV bấm "Tải mẫu", *khi* mở tệp, *thì* có các sheet HOCPHAN, CLO, PLO_MATRAN, NOIDUNG (chương/mục/tiết/tuần/CLO), MA_ND, DANHGIA, HUONGDAN; các cột có danh mục (mức Bloom, hình thức, mức I/R/M/A) dùng danh sách chọn.
  2. *Cho* GV tải tệp có "Sheet CLO, dòng 4: mức Bloom 'Hieu'", *khi* xem trước, *thì* hệ thống liệt kê lỗi theo sheet–dòng–cột, hiển thị số dòng hợp lệ/lỗi mỗi sheet và chưa ghi dữ liệu nào.
  3. *Cho* GV chọn đích "Phiên bản mới của DBS201", "HP mới" hoặc "Ghi đè bản Nháp", *khi* bấm "Nhập", *thì* dữ liệu ghi toàn bộ hoặc không ghi gì (nguyên tử); đích là phiên bản "Đang áp dụng" không có trong danh sách chọn.
  4. *Cho* nhập thành công, *khi* hoàn tất, *thì* hệ thống chạy ngay soát US100 và US101 và hiển thị kết quả.

#### US132 — Sao chép đề cương sang học kỳ mới
- **User story:** Là giảng viên, tôi muốn sao chép đề cương sang học kỳ/năm học mới kèm bảng ánh xạ CLO và chương cũ → mới để cập nhật đầu học kỳ nhanh mà ngân hàng câu hỏi vẫn nối đúng đề cương mới.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** QĐ180 Đ3.1b (cập nhật đầu mỗi HK, dùng lâu dài nhiều khóa), Đ4.2 (rà soát, sửa đổi hằng kỳ); ĐX
- **Phụ thuộc:** US010
- **Tiêu chí chấp nhận:**
  1. *Cho* "ĐC 2026" đang áp dụng, *khi* GV chọn "Sao chép cho năm học 2027–2028" và tích các khối cần chép (CLO, ma trận PLO, cây nội dung, MA_ND, thành phần đánh giá), *thì* tạo phiên bản Nháp mới chứa đúng các khối đã chọn; không chép lớp, SV, bài làm, điểm.
  2. *Cho* bản mới đã sửa CLO (gộp CLO4 cũ vào CLO3, bỏ CLO5), *khi* GV mở "Bảng ánh xạ", *thì* thấy từng CLO/chương cũ với đích mới hoặc "Bỏ", và thông báo "37 câu hỏi đang gắn CLO5 cũ chưa có đích ánh xạ" kèm liên kết sang NHCH (việc cập nhật câu thuộc E04).
  3. *Cho* HP đổi mã theo CTĐT mới, *khi* GV chọn "Sao chép thành HP mới" với mã DBS202, *thì* tạo HP mới do GV làm chủ, ghi nguồn "Sao chép từ DBS201 — ĐC 2026"; NHCH không tự sao chép (chia sẻ/sao chép ngân hàng thuộc E04).
  4. *Cho* đề cương không cần thay đổi cho năm học mới, *khi* GV chọn "Tiếp tục áp dụng", *thì* hệ thống thêm năm học/khóa mới vào phạm vi áp dụng của phiên bản hiện tại và ghi ngày xác nhận, không tạo bản trùng.

### A.3. E03 — Lớp học phần và sinh viên

#### US012 — Tạo lớp học phần
- **User story:** Là giảng viên, tôi muốn tạo lớp học phần gắn học phần, phiên bản đề cương, học kỳ và giảng viên đồng giảng để tổ chức đánh giá và quản lý điểm theo từng lớp.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 2
- **Nguồn:** QĐ180 Đ5 (đề cho mỗi lớp HP/nhóm lớp thi cùng giờ), PL13 (phương án đề theo lớp HP); TN2.0 (lớp HP); ĐX
- **Phụ thuộc:** US010, US011, US006
- **Tiêu chí chấp nhận:**
  1. *Cho* GV là chủ hoặc thành viên HP DBS201, *khi* tạo lớp với mã "DBS201-01", học kỳ (mặc định HK hiện hành), khóa tuyển, phiên bản đề cương (mặc định bản đang áp dụng cho khóa đó), sĩ số dự kiến, *thì* lớp ở trạng thái "Đang hoạt động" và xuất hiện trong danh sách của GV phụ trách và GV đồng giảng.
  2. *Cho* mã "DBS201-01" đã có trong HK1 2026–2027, *khi* tạo lớp trùng mã cùng học kỳ, *thì* báo "Mã lớp DBS201-01 đã tồn tại trong HK1 2026–2027".
  3. *Cho* phiên bản đề cương được chọn còn ở trạng thái Nháp, *khi* lưu lớp, *thì* hiện cảnh báo "Đề cương chưa được đưa vào áp dụng" nhưng vẫn cho tạo lớp.
  4. *Cho* GV phụ trách thêm GV đồng giảng chưa là thành viên HP, *khi* lưu, *thì* hệ thống gửi kèm lời mời thành viên HP (US011); GV đồng giảng có quyền như GV phụ trách trừ lưu trữ lớp và đổi GV phụ trách.

#### US013 — Nhập danh sách sinh viên từ Excel
- **User story:** Là giảng viên, tôi muốn nhập danh sách sinh viên từ Excel, được kiểm tra trùng/sai định dạng và tự tạo tài khoản cho sinh viên mới để lớp sẵn sàng làm bài mà không nhập tay từng người.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 2
- **Nguồn:** TN2.0 (SV đăng nhập theo lớp HP); L91/2025 (tối thiểu hóa dữ liệu); ĐX
- **Phụ thuộc:** US012
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp theo mẫu (STT | Mã SV | Họ đệm | Tên | Ngày sinh dd/mm/yyyy | Lớp sinh hoạt | Email) hoặc tệp xuất từ hệ thống đào tạo, *khi* tải lên, *thì* GV ánh xạ được cột nguồn → trường đích (ánh xạ được nhớ cho lần sau); các cột ngoài danh sách (vd CCCD, địa chỉ, số điện thoại) bị bỏ qua và không được lưu.
  2. *Cho* tệp 120 dòng có mã SV sai mẫu, ngày sinh "31/02/2006", và mã SV0007 lặp ở dòng 5 và 12, *khi* xem trước, *thì* báo lỗi đúng dòng ("Dòng 5, 12: mã SV0007 bị lặp"), email sai định dạng chỉ là cảnh báo (dòng vẫn nhập, bỏ email), kèm tổng hợp "120 dòng: 112 mới · 3 đã có tài khoản · 2 đã trong lớp · 3 lỗi".
  3. *Cho* SV0001 đã có tài khoản từ lớp khác, *khi* nhập, *thì* tài khoản sẵn có được gắn vào lớp, không tạo mới, không đổi mật khẩu; nếu họ tên/ngày sinh trong tệp khác dữ liệu hệ thống *thì* hiện cảnh báo "lệch dữ liệu" và giữ dữ liệu hệ thống.
  4. *Cho* SV chưa có tài khoản, *khi* GV bấm "Nhập", *thì* hệ thống tạo tài khoản "Chưa kích hoạt" với mật khẩu kích hoạt ngẫu nhiên 10 ký tự (phát ở US023); chỉ các dòng hợp lệ được nhập và GV tải được báo cáo lỗi .xlsx.
  5. *Cho* GV nhập lại tệp cập nhật ở chế độ "Đồng bộ", *khi* xem trước, *thì* SV mới được thêm, SV có trong lớp nhưng không có trong tệp được liệt kê để GV chọn rút (không tự rút).
- **Ghi chú:** Mẫu mã SV (biểu thức chính quy) do QT cấu hình. Ví dụ trong tài liệu dùng dữ liệu giả định.

#### US022 — Thêm/rút sinh viên lẻ
- **User story:** Là giảng viên, tôi muốn thêm hoặc rút từng sinh viên khỏi lớp mà không làm mất bài làm/điểm đã có để danh sách lớp luôn đúng thực tế.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** ĐX
- **Phụ thuộc:** US012
- **Tiêu chí chấp nhận:**
  1. *Cho* GV nhập mã SV0150, *khi* SV đã có tài khoản, *thì* gắn vào lớp; *khi* chưa có, *thì* GV nhập họ tên, ngày sinh, lớp sinh hoạt, email và hệ thống tạo tài khoản "Chưa kích hoạt".
  2. *Cho* SV chưa có bài làm/điểm trong lớp, *khi* GV chọn "Rút khỏi lớp", *thì* SV bị gỡ khỏi lớp và nhật ký ghi người thao tác, thời điểm.
  3. *Cho* SV đã có bài làm hoặc điểm, *khi* GV chọn "Rút khỏi lớp", *thì* không xóa dữ liệu mà chuyển trạng thái "Đã rút": SV không được giao bài kiểm tra mới, bài làm/điểm cũ giữ nguyên và hiện mờ trong bảng điểm kèm ghi chú.
  4. *Cho* lớp đang có bài kiểm tra mở, *khi* GV thêm SV mới, *thì* hệ thống hỏi "Cho SV này tham gia bài kiểm tra đang mở: <tên bài>?".

#### US023 — Phát tài khoản và cấp lại mật khẩu cho SV
- **User story:** Là giảng viên, tôi muốn phát phiếu tài khoản, gửi email kích hoạt và đặt lại mật khẩu/mở khóa cho sinh viên lớp mình để sinh viên vào được hệ thống trước giờ kiểm tra.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** TN2.0 (reset mật khẩu/đăng nhập); KTest (mở khóa lượt thi); ĐX
- **Phụ thuộc:** US013, US014
- **Tiêu chí chấp nhận:**
  1. *Cho* lớp có 40 SV trong đó 35 "Chưa kích hoạt", *khi* GV xuất "Phiếu tài khoản" (PDF, mỗi SV một ô cắt rời: mã SV, họ tên, mật khẩu kích hoạt, địa chỉ đăng nhập, hạn kích hoạt) hoặc Excel, *thì* tệp có đúng 35 phiếu; SV đã kích hoạt không có mật khẩu trong tệp.
  2. *Cho* GV chọn "Gửi email kích hoạt" cho SV chưa kích hoạt có email, *khi* gửi xong, *thì* hiện "Đã gửi 30 · Không có email 5 · Lỗi 0".
  3. *Cho* SV0001 thuộc lớp của GV quên mật khẩu, *khi* GV bấm "Đặt lại mật khẩu", *thì* mật khẩu tạm hiển thị một lần, hết hạn sau 24 giờ, SV bắt buộc đổi khi đăng nhập; GV không bao giờ xem được mật khẩu do SV tự đặt; nhật ký ghi thao tác.
  4. *Cho* SV lớp mình đang bị khóa tạm do sai mật khẩu (US002), *khi* GV bấm "Mở khóa", *thì* SV đăng nhập được ngay.
  5. *Cho* SV không thuộc lớp nào của GV, *khi* GV gọi chức năng đặt lại mật khẩu cho SV đó (kể cả gọi thẳng API), *thì* bị từ chối (403).

#### US024 — SV xem lớp học phần của mình
- **User story:** Là sinh viên, tôi muốn xem các lớp học phần của mình cùng CLO và kế hoạch đánh giá để biết mình sẽ được đánh giá thế nào.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** TN2.0 (SV thi theo lớp HP); TT04/2025 (công khai CĐR và phương pháp đánh giá cho người học); ĐX
- **Phụ thuộc:** US013, US014
- **Tiêu chí chấp nhận:**
  1. *Cho* SV0001 học 3 lớp trong HK1 2026–2027, *khi* mở "Lớp học của tôi", *thì* thấy 3 lớp (mã lớp, tên HP, số TC, GV phụ trách/đồng giảng và email công vụ); các học kỳ trước ở tab "Học kỳ trước".
  2. *Cho* SV mở lớp DBS201-01, *khi* xem "Đề cương", *thì* thấy danh sách CLO (mã, nội dung) và kế hoạch đánh giá (tên, hình thức, trọng số, tuần); không thấy NHCH, ma trận đề, MA_ND, ghi chú nội bộ.
  3. *Cho* SV có trạng thái "Đã rút" ở một lớp, *khi* xem danh sách, *thì* lớp đó hiển thị nhãn "Đã rút" ở chế độ chỉ đọc.
  4. *Cho* SV không có tên trong lớp DBS201-02, *khi* mở trực tiếp URL của lớp, *thì* nhận "Bạn không có quyền truy cập lớp này" (403).
  5. [Từ R2] *Cho* SV0001 thuộc "Nhóm 2" của bộ nhóm "Nhóm đồ án" (US133), *khi* mở lớp DBS201-01, *thì* thấy tên nhóm, trưởng nhóm và danh sách thành viên của nhóm mình (không thấy nhóm khác).

#### US133 — Nhóm sinh viên do GV tạo
- **User story:** Là giảng viên, tôi muốn chia sinh viên thành nhóm (tạo tay hoặc ngẫu nhiên) để giao và chấm các bài đánh giá theo nhóm như đồ án, bài tập lớn.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** VKU (rubric chấm nhóm SV); BM:Moodle (groups/groupings); ĐX
- **Phụ thuộc:** US013
- **Tiêu chí chấp nhận:**
  1. *Cho* lớp DBS201-01, *khi* GV tạo "bộ nhóm" tên "Nhóm đồ án" (sĩ số tối thiểu 3, tối đa 5) và tạo nhóm tay (tên nhóm, chọn SV, chỉ định trưởng nhóm), *thì* mỗi SV thuộc tối đa 1 nhóm trong cùng bộ nhóm; chọn SV đã có nhóm thì báo "SV0003 đã thuộc Nhóm 2".
  2. *Cho* lớp 42 SV, *khi* GV chọn "Chia ngẫu nhiên" 9 nhóm (hoặc 5 SV/nhóm), tùy chọn "trộn đều theo lớp sinh hoạt", *thì* hiện bản xem trước với chênh lệch sĩ số giữa các nhóm ≤ 1; GV "Chia lại" hoặc "Xác nhận".
  3. *Cho* GV kéo–thả SV giữa các nhóm làm một nhóm vượt tối đa, *khi* thả, *thì* hiện cảnh báo "Nhóm 4 có 6/5 SV".
  4. *Cho* bộ nhóm đã được một bài đánh giá theo rubric dùng và đã có điểm, *khi* GV đổi thành viên, *thì* bị khóa; muốn mở phải nhập lý do và thao tác được ghi nhật ký.

#### US134 — Lưu trữ và sao chép lớp
- **User story:** Là giảng viên, tôi muốn lưu trữ lớp đã kết thúc và sao chép cấu hình lớp sang học kỳ mới để danh sách làm việc gọn mà dữ liệu cũ vẫn tra cứu được đúng thời hạn lưu.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** TT08/2025 (bài thi lưu đến hết khóa học; bảng điểm 10 năm sau tốt nghiệp); ĐX
- **Phụ thuộc:** US012, US006
- **Tiêu chí chấp nhận:**
  1. *Cho* lớp thuộc học kỳ đã kết thúc, không còn bài kiểm tra mở hay việc chưa chấm, *khi* GV phụ trách bấm "Lưu trữ", *thì* lớp chuyển "Lưu trữ": chỉ đọc (không thêm SV, không tạo bài kiểm tra, không sửa điểm ngoài luồng phúc khảo/điều chỉnh có lý do của E10), ẩn khỏi danh sách mặc định, vẫn xem/xuất được qua bộ lọc "Lưu trữ".
  2. *Cho* lớp còn 1 bài kiểm tra chưa chấm xong, *khi* GV bấm "Lưu trữ", *thì* bị chặn kèm danh sách việc tồn.
  3. *Cho* đã quá 60 ngày (tham số QT) sau ngày kết thúc học kỳ, *khi* GV đăng nhập, *thì* khối "Việc cần làm" của trang chủ GV (US206) nhắc "Có 3 lớp của HK2 2025–2026 chưa lưu trữ".
  4. *Cho* lớp DBS201-01 HK1 2026–2027, *khi* GV chọn "Sao chép sang HK1 2027–2028", *thì* tạo lớp mới với HP, phiên bản đề cương mới nhất đang áp dụng cho khóa đã chọn, GV đồng giảng và cấu trúc bộ nhóm (không thành viên); không sao chép SV, bài làm, điểm.
  5. *Cho* lớp lưu trữ đã có điểm, *khi* GV tìm chức năng xóa lớp, *thì* không có; dữ liệu giữ theo thời hạn lưu cấu hình (mặc định theo TT 08/2025).

#### US182 — SV tự đăng ký nhóm
- **User story:** Là sinh viên, tôi muốn tự tạo hoặc tham gia nhóm trong thời hạn giảng viên mở để chọn được bạn cùng nhóm phù hợp.
- **Actor:** Sinh viên · **Priority:** Could · **Points:** 3 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** BM:Moodle (group self-selection); ĐX
- **Phụ thuộc:** US133, US014
- **Tiêu chí chấp nhận:**
  1. *Cho* GV mở đăng ký cho bộ nhóm "Nhóm đồ án" (hạn 20/9/2026 23:59, sĩ số 3–5, tối đa 10 nhóm, SV được tạo nhóm mới), *khi* SV0001 bấm "Tạo nhóm", *thì* nhóm mới được tạo với SV0001 là trưởng nhóm.
  2. *Cho* nhóm đã đủ 5/5, *khi* SV khác xem danh sách nhóm, *thì* nút "Tham gia" bị vô hiệu với nhãn "Đã đủ 5/5"; hai SV cùng bấm vào chỗ cuối cùng thì chỉ một người thành công, người còn lại nhận "Nhóm vừa đủ người".
  3. *Cho* đã quá hạn, *khi* SV muốn tham gia/rời nhóm, *thì* báo "Đã hết hạn đăng ký nhóm"; trước hạn SV rời nhóm được (trưởng nhóm rời thì quyền trưởng chuyển cho thành viên vào sớm nhất).
  4. *Cho* hết hạn còn 4 SV chưa có nhóm, *khi* GV mở bộ nhóm, *thì* thấy danh sách 4 SV và nút "Phân ngẫu nhiên phần còn lại" (ưu tiên nhóm chưa đủ sĩ số tối thiểu).

#### US205 — Lịch thi KTHP của lớp học phần
- **User story:** Là giảng viên, tôi muốn khai lịch thi KTHP (ngày, ca, hình thức) do P. KT&ĐBCL công bố cho lớp học phần của tôi mà không phải tạo bài kiểm tra, để hệ thống tính hạn đóng băng 30 ngày và mốc 3 tuần theo QĐ 180.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 3
- **Nguồn:** QĐ180 Đ4.2 (bổ sung, chỉnh sửa phải xong trước khi thi ít nhất 30 ngày), Đ5 (3 tuần trước thi chọn/tạo đề; đề cho lớp HP hoặc nhóm lớp thi cùng giờ); ĐX (GV khai lại lịch do P. KT&ĐBCL công bố)
- **Phụ thuộc:** US012, US021
- **Tiêu chí chấp nhận:**
  1. *Cho* lớp DBS201-01 có thành phần "Thi cuối kỳ" gắn cờ Thi KTHP (US021), *khi* GV khai ngày thi KTHP 20/12/2026, ca 1 (07:30), hình thức "Trắc nghiệm" và lưu, *thì* lớp hiển thị "Thi KTHP 20/12/2026 · ca 1 · Đóng băng NHCH từ 00:00 21/11/2026 · Mốc 3 tuần 29/11/2026"; ngân hàng mục đích Thi KTHP của HP đóng băng từ 00:00 ngày 21/11/2026 (US046) và nhắc "Bàn giao bộ đề / ghi nhận kết quả bốc thăm" xuất hiện từ 29/11/2026 (US058) mà không cần tạo bài kiểm tra nào.
  2. *Cho* hôm nay là 25/11/2026 (đã ở trong cửa sổ 30 ngày của ngày thi 20/12/2026), *khi* GV đổi ngày thi sang 10/12/2026 và lưu, *thì* hệ thống bắt nhập lý do, hiện cảnh báo "Ngày thi mới làm đóng băng bắt đầu từ 11/11/2026 (đã qua) — có 3 câu được sửa từ 11/11/2026 đến nay" và ghi nhật ký (ngày cũ → ngày mới, người sửa, lý do).
  3. *Cho* 2 lớp DBS201-01 và DBS201-02 thi cùng ca, *khi* GV chọn cả 2 lớp và khai một lịch, *thì* hai lớp nhận cùng lịch và được đánh dấu "nhóm lớp thi cùng giờ" (dùng khi lập 1 đề chính thức + 1 đề dự bị — QĐ180 Đ5); sửa lịch của nhóm áp cho cả 2 lớp.
  4. *Cho* lớp mà phiên bản đề cương không có thành phần nào gắn cờ Thi KTHP, *khi* GV mở "Lịch thi KTHP", *thì* bị từ chối "Học phần chưa có thành phần đánh giá gắn cờ Thi KTHP"; *cho* ngày thi nằm ngoài học kỳ của lớp, *khi* lưu, *thì* cảnh báo "Ngày thi nằm ngoài HK1 2026–2027" nhưng vẫn lưu được.
- **Ghi chú:** Lịch thi KTHP do P. KT&ĐBCL công bố ngoài hệ thống; GV chỉ khai lại để hệ thống tính mốc (hình thức mặc định lấy từ thành phần có cờ Thi KTHP). Nếu sau đó GV tạo bài kiểm tra thuộc thành phần này trên hệ thống (US044) mà ngày khác lịch đã khai, hệ thống cảnh báo lệch. US046 và US058 dùng ngày thi của US này. Cách tính hạn đóng băng: VĐM11.

### A.4. E04 — Ngân hàng câu hỏi

#### US025 — Tạo ngân hàng theo học phần và loại
- **User story:** Là giảng viên, tôi muốn tạo ngân hàng câu hỏi cho học phần của mình theo loại (trắc nghiệm / tự luận / vấn đáp) và mục đích sử dụng (Thi KTHP / Kiểm tra thành phần / Luyện tập) khớp với thành phần đánh giá, kế thừa cây phần–chương–mục của đề cương, để câu hỏi được phân nhóm đúng nội dung đã dạy ngay từ đầu.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** QĐ180 Đ1, Đ3.1a, Đ3.2a; TN2.0 (bộ câu hỏi → phần → chương); DBS201 §2; ĐX (ràng buộc mục đích ngân hàng ↔ cờ Thi KTHP)
- **Phụ thuộc:** US008; US020; US021; US016
- **Tiêu chí chấp nhận:**
  1. *Cho* GV đã khai HP "DBS201" có đề cương phiên bản 2026 gồm 5 chương, *khi* GV tạo ngân hàng loại "Trắc nghiệm", mục đích "Kiểm tra thành phần — Kiểm tra TN giữa kỳ (thành phần 4)", *thì* ngân hàng được tạo, gắn phiên bản đề cương 2026, hiển thị cây C1…C5 kèm các mục và hồ sơ cấu hình hiệu lực là hồ sơ lớp Trường (hoặc hồ sơ HP nếu đã có).
  2. *Cho* thành phần đánh giá của HP có hình thức "Đồ án" hoặc "Tiểu luận" (đánh giá bằng rubric), *khi* GV chọn gắn ngân hàng vào thành phần đó, *thì* hệ thống báo "QĐ 180 Đ3.1a: không lập NHCH cho tiểu luận, thực hành, đồ án — dùng rubric (E07)" và không cho gắn.
  3. *Cho* ngân hàng TN mục đích "Thi KTHP", *khi* GV gắn ngân hàng vào thành phần "Kiểm tra TN giữa kỳ (thành phần 4)" không có cờ Thi KTHP (US021), *thì* hệ thống từ chối "Mục đích ngân hàng không khớp thành phần đánh giá"; *khi* GV gắn vào thành phần "Thi cuối kỳ" có cờ Thi KTHP (US021 TC6), *thì* gắn thành công và thành phần ghi nhận liên kết này (bỏ cờ Thi KTHP khi còn liên kết bị chặn — US021 TC7).
  4. *Cho* GV đã có một ngân hàng TN mục đích "Thi KTHP" của DBS201, *khi* GV tạo thêm một ngân hàng TN cùng HP cùng mục đích, *thì* hệ thống cho phép nhưng hiện cảnh báo trùng mục đích và yêu cầu đặt tên phân biệt.
  5. *Cho* ngân hàng đã có ≥ 1 câu, *khi* GV đổi loại ngân hàng từ TN sang TL, *thì* hệ thống từ chối với thông báo "Ngân hàng đã có câu — không đổi được loại".
- **Ghi chú:** Mục đích sử dụng (Thi KTHP / Kiểm tra thành phần / Luyện tập) quyết định quy tắc **cấp ngân hàng** nào áp dụng (US027, US042): ~100 câu TN/TC, cơ cấu độ khó ngân hàng ~25/35/25/15, > 50 câu VĐ, ≥ 5 đề TL/TC chỉ soát với mục đích Thi KTHP, mức Cảnh báo. Quy tắc **cấp đề và cấp bài** (30–50 câu, ≥ 2 mã đề, 60/90 phút, 1 đề chính thức + 1 đề dự bị, đóng băng 30 ngày) kích hoạt theo cờ Thi KTHP của thành phần đánh giá (US021) — TC3 giữ hai thuộc tính này nhất quán. "Tự luận kết hợp trắc nghiệm" (QĐ180 Đ1) là đề kết hợp rút từ 2 ngân hàng — thuộc E06, không tạo loại ngân hàng riêng. Đổi phiên bản đề cương của ngân hàng: xem US144 (sao chép kèm ánh xạ).

#### US026 — Trình soạn LaTeX, ảnh, bảng
- **User story:** Là giảng viên, tôi muốn trình soạn thảo hỗ trợ công thức LaTeX, chèn ảnh, bảng và xem trước đúng như sinh viên sẽ thấy, để soạn câu cho mọi học phần mà không phải chụp ảnh công thức.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** caira (RichText + KaTeX, DOMPurify); BM:Moodle; DBS201 §5.2 (dữ kiện dạng bảng phải là bảng, không mô tả bằng lời), §6.5 (HINH); ĐX
- **Phụ thuộc:** —
- **Tiêu chí chấp nhận:**
  1. *Cho* GV gõ `$\sigma_{MaBS='BS1'}(CALAM)$` trong câu dẫn và `$$X^+ = \{A,B,C\}$$` trong phương án, *khi* bấm "Xem trước", *thì* công thức hiển thị ở cả chế độ "máy tính" (bề rộng 1366 px) và "điện thoại" (bề rộng 360 px) bằng cùng luồng hiển thị của giao diện làm bài SV và khớp ảnh chụp chuẩn của bộ 20 công thức mẫu (kiểm thử hồi quy giao diện) ở cả hai bề rộng.
  2. *Cho* công thức LaTeX sai cú pháp (thiếu `}`), *khi* GV lưu, *thì* hệ thống đánh dấu đỏ đoạn lỗi, báo "Công thức không hợp lệ" và không cho chuyển câu khỏi trạng thái Nháp.
  3. *Cho* GV dán ảnh PNG 3 MB hoặc kéo–thả ảnh vào câu dẫn/phương án, *khi* lưu, *thì* ảnh được lưu trong kho tệp của ngân hàng, hiển thị trong xem trước; ảnh > 5 MB hoặc định dạng ngoài PNG/JPG/SVG/WebP bị từ chối với thông báo nêu giới hạn.
  4. *Cho* GV chèn bảng 3 cột × 4 dòng (vd bộ dữ liệu mẫu) và dán nội dung có thẻ `<script>`, *khi* lưu, *thì* bảng giữ nguyên cấu trúc, còn thẻ script bị loại bỏ khi lưu và khi hiển thị.
- **Ghi chú:** Nội dung lưu dạng văn bản giàu định dạng + LaTeX nguồn (không lưu công thức dạng ảnh). Xuất Word chuyển LaTeX → OMML (NFR). Hỗ trợ khối mã (code block) cho HP lập trình/CSDL.

#### US029 — Siêu dữ liệu câu hỏi
- **User story:** Là giảng viên, tôi muốn gắn cho mỗi câu các siêu dữ liệu tối thiểu theo QĐ 180 (HP, phần/chương, độ khó 4 mức M1–M4, đáp án, điểm, thời gian trả lời) cùng CLO, Bloom, mục, MA_ND, giải thích, phân tích nhiễu và nguồn, để lọc, lập ma trận và đo mức đạt CLO.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 4
- **Nguồn:** QĐ180 Đ3.1d (bám đề cương, CĐR), Đ3.2a–b (4 mức độ, phần/chương), PL5 (thời gian trả lời phút/câu); DBS201 §5 (29 trường); VKU (CLO ở bản nội bộ); caira (`cloCode`, `bloomLevel`, `answerTimeMinutes`); ĐX (CLO cho từng câu — QĐ 180 không quy định)
- **Phụ thuộc:** US019; US020; US028; US130 (tùy chọn); US112 (tùy chọn); US113 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ lớp Trường mặc định bắt buộc {chương, độ khó, đáp án, điểm, thời gian trả lời, CLO}, *khi* GV lưu câu thiếu CLO, *thì* câu vẫn lưu ở Nháp nhưng báo Chặn "Thiếu CLO" và không thể gửi phản biện/duyệt.
  2. *Cho* HP có CLO1–CLO4 và cây mục của đề cương 2026, *khi* GV chọn CLO/chương/mục, *thì* chỉ các giá trị của đúng phiên bản đề cương gắn với ngân hàng được liệt kê.
  3. *Cho* câu TN một đáp án, *khi* GV mở khối "Giải thích và phân tích nhiễu", *thì* hệ thống sinh sẵn một dòng cho mỗi phương án nhiễu (vd A, B, D khi đáp án là C) để GV ghi lỗi nhận thức mà nhiễu bắt được; nếu đổi đáp án, bảng nhiễu tự cập nhật và giữ nội dung đã nhập của các phương án vẫn là nhiễu.
  4. [Từ R2] *Cho* hồ sơ HP dùng thang D/TB/K/RK và có thuộc tính mở rộng (US112, US113), *khi* GV mở form câu, *thì* form hiển thị thêm các trường mở rộng theo hồ sơ (danh mục chọn, bắt buộc có điều kiện) mà không cần bản phát hành mới; trường MA_ND (US130) chỉ liệt kê các đơn vị kiến thức của chương đã chọn.
  5. *Cho* GV nhập thời gian trả lời 0 hoặc > 3600 giây, *khi* lưu, *thì* hệ thống báo "Thời gian trả lời phải trong khoảng 1–3600 giây".
  6. *Cho* một câu TN và một câu TL cùng lưu mã độ khó M1, *khi* hiển thị trên form, thẻ câu và tệp xuất, *thì* câu TN ghi nhãn "Tương đối dễ", câu TL ghi nhãn "Dễ"; M2, M3, M4 ghi "Trung bình", "Tương đối khó", "Khó" cho cả hai hình thức; dữ liệu lưu và bộ lọc dùng mã M1–M4.
- **Ghi chú:** Trường hệ thống tự điền: người soạn, ngày tạo/cập nhật, phiên bản, số lần dùng, p/D (từ E11). Bloom theo 6 mức Anderson & Krathwohl; hồ sơ HP có thể giới hạn tập giá trị. "Nguồn" là văn bản tự do có gợi ý (Giáo trình Cn mục x / Slide / Tự soạn). Nhãn mức độ khó theo hình thức (QĐ 180 Đ3.2a dùng "dễ" cho TL, Đ3.2b dùng "tương đối dễ" cho TN) — VĐM05. MA_ND (US130) và thuộc tính mở rộng có từ R2 nên được khai là phụ thuộc tùy chọn.

#### US030 — Câu trắc nghiệm một đáp án
- **User story:** Là giảng viên, tôi muốn soạn câu trắc nghiệm một đáp án đúng với ≥ 4 phương án và cờ "không đảo phương án", để câu đúng chuẩn QĐ 180 và các phương án có thứ tự tự nhiên không bị trộn sai nghĩa.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** QĐ180 Đ3.2b (≥ 4 phương án, 1 đáp án đúng), Đ5 (trộn phương án); DBS201 §5.2 (PA_A–D, DAP_AN), §6.7, R06–R08; TN2.0 (gạch chân = không đảo); ĐX (tối đa 6 phương án)
- **Phụ thuộc:** US025; US026; US029
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ hiệu lực quy định "số phương án ≥ 4", *khi* GV lưu câu chỉ có 3 phương án, *thì* hệ thống báo lỗi Chặn "QĐ 180: câu TN phải có ít nhất 4 phương án"; câu chỉ lưu được ở trạng thái Nháp kèm cờ lỗi.
  2. *Cho* câu có 4 phương án, *khi* GV đánh dấu 0 hoặc 2 phương án đúng, *thì* hệ thống không cho lưu với thông báo "Câu một đáp án phải có đúng 1 phương án đúng".
  3. *Cho* GV bật "không đảo phương án" cho cả câu, hoặc ghim riêng phương án D ở vị trí cuối, *khi* US055 trộn mã đề, *thì* thứ tự phương án của câu (hoặc vị trí D) giữ nguyên ở mọi mã đề, và thẻ câu hiển thị biểu tượng "không đảo".
  4. *Cho* hai phương án có nội dung giống hệt nhau sau khi bỏ khoảng trắng thừa, *khi* GV lưu, *thì* hệ thống báo Chặn "Phương án B và C trùng nội dung".
- **Ghi chú:** Hồ sơ HP có thể siết "đúng 4 phương án" (DBS201 R06) và cấm cụm "Tất cả đều đúng"… (R08). Số phương án tối đa mặc định 6 (ĐX, cấu hình ở lớp Trường).

#### US031 — Câu nhiều đáp án và đúng/sai nhiều ý
- **User story:** Là giảng viên, tôi muốn soạn câu nhiều đáp án đúng và câu đúng/sai nhiều ý (kiểu phiếu Bộ GD&ĐT 2025) với luật chấm từng phần khai trên câu, để đo nhiều khía cạnh trong một câu và dùng cho kiểm tra thường xuyên.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** ĐX (QĐ 180 chỉ quy định TN 1 đáp án); caira (MULTIPLE_CHOICE + PARTIAL, DUNG_SAI); BM:Moodle; BM:Azota (phiếu Bộ GD 2025)
- **Phụ thuộc:** US030; US025; US016
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ hiệu lực cho phép dạng "Nhiều đáp án", *khi* GV soạn câu 5 phương án có 2 đáp án đúng và chọn luật chấm "Từng phần: +1/k mỗi lựa chọn đúng, −1/k mỗi lựa chọn sai, sàn 0", *thì* câu lưu được và phần xem trước hiển thị bảng mô phỏng điểm cho ít nhất 3 cách trả lời mẫu.
  2. *Cho* câu đúng/sai 4 ý với thang mặc định "đúng 1/2/3/4 ý → 0,1/0,25/0,5/1 × điểm câu", *khi* GV lưu, *thì* câu lưu kèm thang; GV sửa được thang (vd 0/0,25/0,5/1) và thang đã sửa được ghi vào phiên bản câu.
  3. *Cho* câu đúng/sai có ý chưa khai Đúng/Sai, *khi* GV lưu, *thì* hệ thống báo "Ý c chưa có đáp án" và không cho lưu.
  4. *Cho* ngân hàng mục đích "Thi KTHP" và tham số lớp Trường "dạng TN khác được phép" = Tắt (mặc định US016), *khi* GV mở danh sách dạng câu, *thì* dạng "Nhiều đáp án" và "Đúng/sai nhiều ý" không hiện, kèm chú thích "QĐ 180 Đ3.2b: thi KTHP chỉ dùng TN 1 đáp án"; ở ngân hàng mục đích "Kiểm tra thành phần" hai dạng này hiện bình thường và câu được gắn nhãn "ĐX".
- **Ghi chú:** Việc CHẤM theo luật thuộc E10; E04 chỉ lưu luật và mô phỏng. Dạng "chọn phương án sai/ngoại lệ" (PĐ của DBS201) là câu một đáp án kèm thuộc tính mở rộng, không phải dạng riêng. Tham số "dạng TN khác được phép" lấy từ US016; mục đích ngân hàng Thi KTHP luôn khớp cờ Thi KTHP của thành phần (US025 TC3). Dạng câu ngoài 1 đáp án cho thi KTHP — VĐM06.

#### US032 — Câu tự luận và vấn đáp chia ý–điểm
- **User story:** Là giảng viên, tôi muốn soạn câu tự luận và câu vấn đáp kèm đáp án chia ý, mỗi ý có điểm (ý nhỏ nhất 0,1), cùng gợi ý trả lời và thang điểm cho câu vấn đáp, để chấm thống nhất và xuất được PL3/PL4.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** QĐ180 Đ3.1c (mỗi đề phải có đáp án), Đ3.2a (mỗi câu nhiều ý, ý nhỏ nhất 0,1 điểm), Đ3.2c, PL3, PL4; VKU (phiếu chấm vấn đáp)
- **Phụ thuộc:** US025; US026; US029
- **Tiêu chí chấp nhận:**
  1. *Cho* câu tự luận điểm 3,0 có 3 ý 1,0 / 1,25 / 0,75, *khi* GV lưu, *thì* câu hợp lệ; nếu tổng điểm các ý ≠ điểm câu, hệ thống báo Chặn "Tổng điểm các ý (2,75) khác điểm câu (3,0)".
  2. *Cho* hồ sơ lớp Trường đặt "điểm ý tối thiểu = 0,1", *khi* GV nhập một ý 0,05 điểm, *thì* hệ thống báo Chặn "Ý nhỏ nhất 0,1 điểm (QĐ 180 Đ3.2a)"; *cho* hồ sơ HP siết thêm "bước điểm = 0,25", *khi* GV nhập ý 0,3 điểm, *thì* hệ thống báo Chặn "Điểm ý phải là bội số của 0,25".
  3. *Cho* câu tự luận chỉ có 1 ý và hồ sơ Trường yêu cầu "mỗi câu nhiều ý", *khi* GV lưu, *thì* hệ thống báo Cảnh báo "QĐ 180: mỗi câu tự luận nên có nhiều ý".
  4. *Cho* ngân hàng loại Vấn đáp, *khi* GV soạn câu vấn đáp gồm câu hỏi chính, gợi ý đáp án, câu hỏi phụ (tùy chọn) và thang điểm theo ý, *thì* câu lưu được và phần xem trước hiển thị dạng "phiếu chấm" (ý – điểm tối đa – ô điểm).
- **Ghi chú:** Mỗi ý có thể gắn CLO riêng (một câu tự luận đo nhiều CLO) để E11 tính mức đạt CLO theo ý. Ràng buộc cấp đề ("đề ≥ 2 câu", thời lượng theo số TC, ≥ 2 câu/phiếu vấn đáp — ĐX) thuộc E06. Cách hiểu "ý nhỏ nhất 0,1 điểm" (ngưỡng tối thiểu hay bước điểm) cần xác nhận — VĐM04.

#### US033 — Mã câu bất biến
- **User story:** Là giảng viên, tôi muốn mỗi câu có mã hiển thị bất biến sinh theo mẫu của hồ sơ học phần và không bao giờ bị tái dùng, để mã trên đề, phiếu đáp án và bảng thống kê luôn trỏ đúng một câu.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** DBS201 §5.1 (MA_CAU "bất biến trọn đời… không tái dùng mã của câu đã loại bỏ"), R01; ĐX
- **Phụ thuộc:** US025; US028
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ mặc định có mẫu mã `<MAHP>-<CHUONG>-<STT3>`, *khi* GV lưu câu đầu tiên của chương 2 ngân hàng DBS201, *thì* câu nhận mã `DBS201-C2-001`; câu kế tiếp cùng chương nhận `DBS201-C2-002`.
  2. *Cho* câu `DBS201-C4-007` đã lưu, *khi* GV sửa độ khó, sửa nội dung hoặc chuyển câu sang chương 5, *thì* mã giữ nguyên `DBS201-C4-007` (không sinh lại theo chương mới).
  3. *Cho* câu `DBS201-C2-014` đã Loại bỏ, *khi* GV tạo câu mới cùng chương, *thì* hệ thống không cấp lại mã `DBS201-C2-014`; *khi* GV cố nhập tay mã đó (nhập tệp), *thì* hệ thống báo "Mã đã tồn tại (Loại bỏ) — không tái dùng".
  4. [Từ R2] *Cho* hồ sơ DBS201 có mẫu `<KHOI>-<CHUONG>-<STT3>` dùng thuộc tính mở rộng KHOI (US113), *khi* GV lưu câu khối B1 chương 4, *thì* mã dạng `B1-C4-007` và vẫn bất biến như TC2.
- **Ghi chú:** Ngoài mã hiển thị còn có định danh nội bộ không đổi. Mã hiển thị do GV nhập trong tệp nhập (US038, US039, US142) được giữ nếu hợp lệ theo mẫu và chưa dùng.

#### US034 — Phiên bản câu hỏi
- **User story:** Là giảng viên, tôi muốn mỗi lần sửa nội dung câu tạo một phiên bản mới, còn đề đã dùng giữ nguyên phiên bản cũ, để việc sửa câu không làm sai lệch đề, bài làm và thống kê của các kỳ trước.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** BM:Moodle (question versioning); caira (snapshot câu hỏi vào bài làm); QĐ180 Đ5 (quản lý NHCH), Đ6 (xử lý sai sót); ĐX
- **Phụ thuộc:** US030; US032
- **Tiêu chí chấp nhận:**
  1. *Cho* câu `A-C1-001` phiên bản v2 đã nằm trong mã đề 101 (đề đã khóa), *khi* GV sửa câu dẫn và lưu, *thì* hệ thống tạo v3, mã câu giữ nguyên; mã đề 101 vẫn hiển thị và in đúng nội dung v2.
  2. *Cho* câu có v1–v3, *khi* GV chọn "So sánh v2 ↔ v3", *thì* hệ thống hiển thị khác biệt được tô màu cho câu dẫn, phương án, đáp án, điểm ý, kèm người sửa, thời điểm và lý do sửa.
  3. *Cho* câu đang ở trạng thái Đã duyệt, *khi* GV sửa nội dung, *thì* phiên bản mới ở trạng thái Nháp (phải soát/duyệt lại), còn phiên bản đã duyệt trước đó tiếp tục là phiên bản được rút vào đề cho đến khi phiên bản mới được duyệt.
  4. *Cho* GV chỉ sửa trường phân loại (chương, CLO, độ khó, MA_ND…), *khi* lưu, *thì* hệ thống không tạo phiên bản nội dung mới nhưng ghi nhật ký thay đổi thuộc tính (giá trị cũ → mới, người, thời điểm).
  5. *Cho* phiên bản v2 đã được một bài làm tham chiếu, *khi* bất kỳ ai cố xóa v2, *thì* thao tác bị từ chối — phiên bản đã dùng là bất biến.
- **Ghi chú:** "Nội dung" = câu dẫn, dữ kiện, hình, phương án, đáp án, luật chấm, đáp án chia ý–điểm, giải thích. Việc sửa đáp án SAU khi thi (sai đề) thuộc E10 (điều chỉnh sai đề) và không sửa ngược phiên bản đã thi.

#### US035 — Vòng đời trạng thái câu
- **User story:** Là giảng viên, tôi muốn quản lý trạng thái câu theo vòng đời Nháp / Chờ phản biện / Cần sửa / Đã duyệt / Tạm khóa / Loại bỏ, với cờ "Đang dùng" do hệ thống suy ra, để chỉ câu đã duyệt mới được rút vào đề và câu hỏng được rút khỏi lưu hành mà không mất lịch sử.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 6
- **Nguồn:** DBS201 §6.3 (TRANG_THAI; Loại bỏ giữ bản ghi, không tái dùng mã); QĐ180 Đ4.1c–f; VKU (Đạt / Cần sửa / Loại bỏ); ĐX
- **Phụ thuộc:** US034; US028; US146
- **Tiêu chí chấp nhận:**
  1. *Cho* câu ở Nháp không còn lỗi Chặn, thuộc ngân hàng mục đích khác Thi KTHP và hồ sơ HP không bắt buộc phản biện, *khi* GV chọn "Duyệt", *thì* câu chuyển thẳng Nháp → Đã duyệt, ghi "tự duyệt" kèm người, thời điểm.
  2. *Cho* câu thuộc ngân hàng mục đích Thi KTHP, *khi* GV chọn "Duyệt", *thì* hệ thống bắt GV chọn một biên bản đã ghi nhận ở US146 có kết luận "Đạt" cho câu này (câu mang nhãn "Đã nghiệm thu — BB số …"), hoặc chọn "Duyệt nội bộ — chưa nghiệm thu" (câu mang nhãn này); câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" bị Chặn khi rút vào đề thuộc thi KTHP (US051, US053) cho đến khi có biên bản.
  3. *Cho* hồ sơ HP bắt buộc phản biện và câu Nháp chưa có biên bản phản biện nào, *khi* GV chọn "Duyệt", *thì* hệ thống từ chối "Hồ sơ HP bắt buộc phản biện — hãy ghi nhận biên bản phản biện (US146)"; *khi* đã có biên bản kết luận "Đạt" cho câu, *thì* câu chuyển Đã duyệt kèm liên kết biên bản.
  4. *Cho* câu Đã duyệt đã có ≥ 1 phiên bản nằm trong đề đã khóa (US062), *khi* xem danh sách, *thì* câu hiển thị cờ "Đang dùng" (suy ra, GV không tự đặt) cùng số lần dùng.
  5. *Cho* câu Đã duyệt, *khi* GV chuyển Tạm khóa hoặc Loại bỏ, *thì* hệ thống bắt buộc chọn lý do (D thấp, nhiễu sai, lộ đề, lỗi nội dung, khác + mô tả); câu Tạm khóa/Loại bỏ không xuất hiện trong nguồn rút đề; câu Loại bỏ không bị xóa và vẫn xem được lịch sử.
  6. *Cho* câu Loại bỏ, *khi* GV cố chuyển về Nháp hoặc Đã duyệt, *thì* hệ thống từ chối "Câu đã loại bỏ không khôi phục — hãy sao chép thành câu mới" (câu mới nhận mã mới).
  7. *Cho* câu ở Nháp chưa từng gửi phản biện và chưa từng dùng, *khi* GV xóa, *thì* câu bị xóa hẳn nhưng mã của nó vẫn được đánh dấu "đã cấp" và không tái dùng.
- **Ghi chú:** Chuyển trạng thái hàng loạt qua US036; ghi nhận biên bản duyệt ngoài hệ thống qua US146; chặn duyệt khi còn lỗi Chặn ở US040 (tùy chọn) (US040 (tùy chọn) phụ thuộc US này). Đề xuất Tạm khóa/Loại bỏ theo D (D < 0,20 / D < 0) do US176 sinh — GV xác nhận ở đây. Các chuyển trạng thái hợp lệ: **Nháp → Đã duyệt** (khi hồ sơ không bắt buộc phản biện; với ngân hàng Thi KTHP phải chọn biên bản hoặc nhãn "Duyệt nội bộ — chưa nghiệm thu"); Nháp → Đã duyệt theo biên bản (US146); [Từ R2] Nháp → Chờ phản biện → {Đã duyệt, Cần sửa, Loại bỏ} qua phản biện trên hệ thống (US138); Cần sửa → Nháp (sửa lại) hoặc → Chờ phản biện (R2); Đã duyệt ↔ Tạm khóa; mọi trạng thái (trừ Loại bỏ) → Loại bỏ. Nhãn "Duyệt nội bộ — chưa nghiệm thu" được thay bằng "Đã nghiệm thu — BB số …" khi GV áp biên bản kết luận "Đạt" (US146).

#### US036 — Tìm kiếm, lọc và thao tác hàng loạt
- **User story:** Là giảng viên, tôi muốn tìm kiếm toàn văn và lọc câu theo mọi thuộc tính (kể cả thuộc tính mở rộng), lưu bộ lọc và thao tác hàng loạt trên kết quả, để quản lý ngân hàng hàng trăm câu nhanh chóng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** TN2.0 (danh sách câu hỏi, lọc); BM:Moodle (question bank filter); BM:Canvas (tag)
- **Phụ thuộc:** US029; US035
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng DBS201 có 200 câu, *khi* GV lọc "CLO = CLO3 ∧ độ khó ∈ {M3, M4} ∧ trạng thái = Đã duyệt ∧ chương = C5", *thì* danh sách chỉ hiện đúng các câu thỏa, hiển thị tổng số và trả kết quả trong ≤ 2 giây.
  2. *Cho* GV tìm "bao đóng" (gõ không dấu "bao dong"), *khi* tìm kiếm, *thì* kết quả gồm các câu có từ "bao đóng" trong câu dẫn, dữ kiện, phương án hoặc giải thích, từ khóa được tô sáng.
  3. *Cho* GV lưu bộ lọc tên "B2 khó chưa dùng", *khi* mở lại ngân hàng ở phiên sau, *thì* bộ lọc có trong danh sách và áp dụng được bằng một lần bấm.
  4. *Cho* GV chọn 15 câu trong kết quả, *khi* chọn thao tác hàng loạt "Gán mục 5.4.2" hoặc "Chuyển Tạm khóa (lý do: …)", *thì* hệ thống áp dụng cho câu hợp lệ và báo "13 thành công, 2 bị từ chối" kèm lý do từng câu bị từ chối (vd đang ở Chờ phản biện).
- **Ghi chú:** Bộ lọc gồm: loại/dạng câu, chương/mục, CLO, Bloom, MA_ND, độ khó (M1–M4), trạng thái, nhãn nghiệm thu, cờ Đang dùng, người soạn, khoảng ngày cập nhật, kỳ đã dùng, khoảng p/D, có lỗi soát Chặn/Cảnh báo, thuộc tính mở rộng. Lọc theo MA_ND và thuộc tính mở rộng có từ R2 (US130, US113).

#### US038 — Nhập câu hỏi từ Excel
- **User story:** Là giảng viên, tôi muốn nhập câu hỏi từ Excel theo mẫu tải về (dạng rút gọn kiểu KTest hoặc đủ cột), xem trước và nhận báo cáo lỗi từng dòng trước khi lưu, để chuyển nhanh ngân hàng sẵn có vào hệ thống.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** KTest (STT | Câu hỏi | A | B | C | D | Đáp án | Giải thích); DBS201 §11 (bố cục cột A–AF, danh mục chọn); TN2.0 (mẫu soạn thảo)
- **Phụ thuộc:** US030; US029; US037
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tải "Mẫu rút gọn" và "Mẫu đầy đủ" (mẫu đầy đủ sinh theo hồ sơ HP, có danh sách chọn cho các cột danh mục), *khi* GV tải lên tệp 120 dòng, *thì* hệ thống hiển thị màn xem trước: số dòng hợp lệ, số dòng lỗi, số dòng cảnh báo, và 10 dòng đầu dạng thẻ câu.
  2. *Cho* dòng 37 có đáp án "E" trong khi chỉ có 4 phương án và dòng 52 có chương "C9" không tồn tại, *khi* xem báo cáo, *thì* hệ thống liệt kê "Dòng 37 – cột Đáp án – 'E' không trỏ tới phương án có thật" và "Dòng 52 – cột CHUONG – 'C9' không có trong đề cương", tải được báo cáo lỗi dạng Excel có tô màu ô lỗi.
  3. *Cho* có dòng lỗi Chặn, *khi* GV chọn "Nhập các dòng hợp lệ", *thì* chỉ các dòng hợp lệ được lưu ở trạng thái Nháp, các dòng lỗi bị bỏ qua; *khi* GV chọn "Hủy", *thì* không câu nào được lưu.
  4. *Cho* tệp dạng rút gọn KTest không có cột chương/độ khó, *khi* nhập, *thì* hệ thống cho GV đặt giá trị mặc định cho cả lô (vd chương C2, độ khó TB) trước khi lưu, và các câu thiếu CLO được gắn cờ "cần bổ sung siêu dữ liệu".
- **Ghi chú:** Tệp tối đa 2.000 dòng/lần. Cột ảnh nhận tên tệp trong gói .zip kèm theo. Nhập lại tệp có mã câu đã tồn tại: mặc định bỏ qua dòng trùng mã (không ghi đè) — cập nhật hàng loạt nội dung câu qua Excel là VĐM28.

#### US039 — Nhập câu hỏi từ Word theo ký hiệu
- **User story:** Là giảng viên, tôi muốn nhập câu hỏi từ Word soạn theo ký hiệu (tô đỏ đáp án đúng, gạch chân không đảo, `[<#>]` câu cha, mức độ `[D]`/`[TB]`/`[K]`) có giữ ảnh và công thức, để tái dùng các bộ câu đã soạn cho Trắc nghiệm 2.0.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R1 · **Sprint:** 9
- **Nguồn:** TN2.0 (mục Import bộ ngân hàng câu hỏi từ Word: phương án bắt đầu `[<$>]`; tô đỏ = đáp án đúng; tô đỏ + gạch chân = đúng và không đảo; câu cha `[<#>]`, câu con bắt đầu `(NB)`; câu thường `[NB]`; `[D]` nhận biết, `[TB]` thông hiểu, `[K]` vận dụng); QĐ180 PL5
- **Phụ thuộc:** US030; US026; US037
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp .docx 50 câu soạn đúng ký hiệu TN2.0, trong đó câu 12 có phương án C tô đỏ và gạch chân, *khi* GV nhập, *thì* màn xem trước hiển thị 50 câu; câu 12 có đáp án C và phương án C được ghim không đảo.
  2. [Từ R2] *Cho* tệp có 1 câu cha `[<#>]` kèm 3 câu con, *khi* nhập vào ngân hàng có bật câu chùm (US137), *thì* hệ thống tạo 1 chùm (dữ kiện = nội dung câu cha) và 3 câu con; *nếu* hồ sơ chưa bật câu chùm, *thì* báo lỗi "Hồ sơ HP chưa bật câu chùm" cho khối đó và không nhập khối đó.
  3. *Cho* câu có ký hiệu mức `[K]`, *khi* nhập, *thì* độ khó được gán theo bảng ánh xạ mặc định `[D]`→M1, `[TB]`→M2, `[K]`→M3 (ký hiệu TN2.0 là mức nhận thức nhận biết/thông hiểu/vận dụng, không phải độ khó); GV phải xem và xác nhận (hoặc sửa) bảng ánh xạ trước khi lưu, chưa xác nhận thì nút "Lưu" bị vô hiệu.
  4. *Cho* câu 30 không có phương án nào tô đỏ và câu 31 có 2 phương án tô đỏ, *khi* xem báo cáo, *thì* hệ thống báo "Câu 30: không xác định được đáp án đúng", "Câu 31: có 2 đáp án đúng trong câu một đáp án" kèm trích 50 ký tự đầu câu dẫn.
  5. *Cho* tệp chứa ảnh nhúng và công thức Equation (OMML), *khi* nhập, *thì* ảnh được lưu vào kho tệp của câu, công thức chuyển sang LaTeX hiển thị đúng; công thức không chuyển được bị giữ dạng ảnh và gắn cờ Cảnh báo "công thức dạng ảnh".
- **Ghi chú:** Cung cấp nút "Tải mẫu Word" sinh sẵn khung theo số câu, chương, loại, mức độ (như TN2.0). Ký hiệu nhận dạng khai trong hồ sơ để thay đổi không cần sửa code. Ánh xạ mức TN2.0 → M1–M4 — VĐM05. Nhập đề tự luận + đáp án từ Word theo mẫu PL3/PL4: US211 (R2).

#### US103 — Xuất ngân hàng ra Excel và Word
- **User story:** Là giảng viên, tôi muốn xuất ngân hàng (hoặc tập câu đã lọc) ra Excel theo bố cục cột chuẩn và ra Word, để lưu trữ, rà soát ngoài hệ thống và nộp bản cứng.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** DBS201 §11 (sheet NGANHANG/HUONGDAN/THONGKE, cột A–AF, lọc, đóng băng 2 cột, danh sách chọn); QĐ180 Đ4.1g (nộp bản cứng); KTest
- **Phụ thuộc:** US036
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng dùng hồ sơ DBS201, *khi* GV xuất Excel, *thì* tệp có sheet `NGANHANG` với cột theo thứ tự hồ sơ khai (A `MA_CAU` … AF `GHI_CHU`), bật lọc, đóng băng 2 cột đầu, danh sách chọn cho các cột danh mục; sheet `HUONGDAN` (ý nghĩa mã, ma trận) và `THONGKE` (đếm theo ô, độ khó, đáp án, CAP_NHAM, MA_ND).
  2. *Cho* ngân hàng dùng hồ sơ mặc định lớp Trường, *khi* xuất Excel, *thì* cột theo bố cục chuẩn tối thiểu (mã, chương, mục, CLO, Bloom, độ khó, dạng, câu dẫn, phương án, đáp án, điểm, thời gian, giải thích, nguồn, trạng thái); cột phân tích nhiễu nối dạng `A: … ‖ B: … ‖ D: …`.
  3. *Cho* GV chọn xuất Word "bản rà soát" cho 50 câu, *khi* tải về, *thì* mỗi câu hiển thị mã, siêu dữ liệu, câu dẫn, phương án (đáp án đúng in đậm), giải thích; công thức LaTeX thành công thức Word sửa được, ảnh giữ nguyên.
  4. *Cho* kết quả lọc rỗng, *khi* GV bấm xuất, *thì* hệ thống báo "Không có câu nào để xuất" và không tạo tệp.
- **Ghi chú:** Hệ thống là bản gốc; tệp xuất không sửa ngược (trừ nhập lại có kiểm soát). Mẫu PL3/PL4/PL5 là mẫu chính thức — xuất ở US043.

#### US135 — Chia sẻ ngân hàng có thời hạn
- **User story:** Là giảng viên, tôi muốn chia sẻ ngân hàng với giảng viên khác theo quyền Xem / Đồng soạn / Phản biện có thời hạn, để cùng xây dựng và phản biện chéo mà vẫn kiểm soát được ai được làm gì.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** QĐ180 Đ5 (phân quyền trong khoảng thời gian xác định); TN2.0 (danh sách câu hỏi nhiều cấp); ĐX
- **Phụ thuộc:** US025; US015; US011
- **Tiêu chí chấp nhận:**
  1. *Cho* GV A là chủ ngân hàng, *khi* A chia sẻ cho GV B quyền "Phản biện" hiệu lực 01/10–31/10/2026, *thì* B thấy ngân hàng trong mục "Được chia sẻ", xem được câu và phiếu phản biện nhưng mọi nút sửa/xóa câu bị ẩn; sau 23:59 ngày 31/10 quyền tự hết hiệu lực.
  2. *Cho* GV C được chia sẻ quyền "Đồng soạn", *khi* C thêm câu mới, *thì* câu ghi người soạn là C; C sửa được câu của mình nhưng chỉ xem (không sửa) câu của người khác, trừ khi chủ ngân hàng bật "đồng soạn toàn quyền".
  3. *Cho* A nhập email không thuộc tài khoản GV đang hoạt động, *khi* A bấm chia sẻ, *thì* hệ thống báo "Không tìm thấy tài khoản giảng viên" và không tạo quyền.
  4. *Cho* A thu hồi quyền của B khi B đang mở ngân hàng, *khi* B thực hiện thao tác tiếp theo, *thì* thao tác bị từ chối (không đủ quyền) và nhật ký ghi "thu hồi quyền" kèm người thực hiện, thời điểm.
- **Ghi chú:** Danh sách gợi ý người nhận lấy từ thành viên HP (US011) nhưng được mời cả GV ngoài HP/khác bộ môn để phản biện chéo. Chỉ chủ ngân hàng được chia sẻ tiếp/thu hồi; ngân hàng đi theo chủ HP khi chuyển quyền chủ HP (US011). Quyền "Phản biện" không bao gồm quyền soạn — phục vụ ràng buộc "người soạn không tự phản biện" (US138).

#### US136 — Câu điền khuyết / trả lời ngắn
- **User story:** Là giảng viên, tôi muốn soạn câu điền khuyết / trả lời ngắn có đáp án dạng chuỗi (nhiều đáp án chấp nhận) hoặc dạng số có dung sai, để chấm tự động được các câu tính toán mà không cần phương án gợi ý.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** ĐX; caira (DIEN_KHUYET, DIEN_GIA_TRI, đáp án ngăn `|`); BM:Moodle (Short answer, Numerical)
- **Phụ thuộc:** US030
- **Tiêu chí chấp nhận:**
  1. *Cho* câu dạng số có đáp án 12,5 và dung sai tuyệt đối 0,1, *khi* GV bấm "Thử chấm" với các giá trị 12,45 / 12.6 / 12,7, *thì* kết quả lần lượt Đúng / Đúng / Sai (chấp nhận cả dấu phẩy và dấu chấm thập phân).
  2. *Cho* câu dạng chuỗi có các đáp án chấp nhận "khóa chính | khoá chính | primary key" và tùy chọn "không phân biệt hoa thường, bỏ khoảng trắng thừa", *khi* thử chấm "Khóa  Chính", *thì* kết quả Đúng.
  3. *Cho* câu có dung sai tương đối, *khi* GV nhập dung sai âm hoặc > 100 %, *thì* hệ thống báo "Dung sai không hợp lệ" và không cho lưu.
  4. *Cho* câu có 2 chỗ trống trong câu dẫn (đánh dấu `{1}`, `{2}`), *khi* một chỗ trống chưa có đáp án, *thì* hệ thống không cho lưu và chỉ rõ chỗ trống thiếu.
- **Ghi chú:** Điền khuyết nhiều chỗ trống có luật chấm riêng từng chỗ là phần "nâng cao" — có thể tách sang R3 khi lập kế hoạch sprint. Chuẩn hóa Unicode tiếng Việt (dựng sẵn/tổ hợp, "khóa"/"khoá") trước khi so khớp.

#### US137 — Câu chùm có dữ kiện chung
- **User story:** Là giảng viên, tôi muốn soạn câu chùm gồm một dữ kiện chung và nhiều câu con độc lập cục bộ, mỗi câu con có siêu dữ liệu riêng, để một tình huống lớn nuôi được nhiều câu mà không phạt sinh viên hai lần vì cùng một lỗi.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 8 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** DBS201 §14 (bản ghi CHÙM + CÂU CON, R30–R32, profile); TN2.0 (câu cha `[<#>]` / câu con); HT (độc lập cục bộ)
- **Phụ thuộc:** US030; US029; US028
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ HP bật "câu chùm" với số câu con 3–5, *khi* GV tạo chùm "Phòng khám Ánh Dương" có dữ kiện chung (bảng + hình), thời gian đọc 120 s và 4 câu con, *thì* chùm nhận mã bất biến (vd `CH-C5-001`), mỗi câu con có mã riêng, STT 1–4 liên tục và siêu dữ liệu riêng (CLO, độ khó, MA_ND, đáp án, thời gian trả lời).
  2. *Cho* câu dẫn của câu con 3 chứa cụm "theo kết quả câu trên" (hoặc "với khóa vừa tìm được", "dùng lược đồ đã tách ở câu 2"), *khi* GV lưu chùm, *thì* quy tắc dựng sẵn "độc lập cục bộ" (≙ R31, mức Chặn, không tắt và không nới được ở hồ sơ HP) báo lỗi tại câu con 3 kèm gợi ý "phát lại kết quả trung gian trong câu dẫn"; danh sách cụm tham chiếu chéo là tham số của hồ sơ HP.
  3. *Cho* chùm chỉ có 2 câu con trong khi hồ sơ yêu cầu 3–5, *khi* GV gửi phản biện hoặc chuyển Đã duyệt, *thì* hệ thống chặn với thông báo "Số câu con phải từ 3 đến 5".
  4. *Cho* chùm đang Đã duyệt, *khi* GV chuyển chùm sang Tạm khóa, *thì* mọi câu con chuyển Tạm khóa theo và không câu con nào được rút riêng vào đề.
  5. *Cho* chùm có 4 câu con, *khi* xem thẻ chùm, *thì* hệ thống hiển thị "dấu chân" tự tính (vd `B2: 1 TB + 2 K + 1 RK`) và tổng thời gian = thời gian đọc (tính một lần) + Σ thời gian trả lời các câu con.
- **Ghi chú:** Chùm là đơn vị soạn và rút đề, không phải đơn vị chấm — mỗi câu con vẫn được thống kê riêng. Profile/trần chùm và in liền khối khi rút đề thuộc E06 (R33–R35). Mặc định lớp Trường: TẮT câu chùm cho đến khi GV bật trong hồ sơ HP (US028). Quy tắc "độc lập cục bộ" (TC2) là một phần của US này, không phụ thuộc thư viện plugin của E05 (US115, US208).

#### US138 — Phản biện chéo theo PL8
- **User story:** Là giảng viên, tôi muốn gửi một nhóm câu cho giảng viên phản biện và để người phản biện nhận xét từng câu theo 6 tiêu chí PL8 rồi kết luận Đạt / Cần sửa / Loại bỏ, để thực hiện phản biện chéo theo QĐ 180 ngay trên hệ thống.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** QĐ180 Đ4.1c, PL8 (mỗi câu một bảng 6 tiêu chí: hình thức trình bày; bám sát đề cương; chính xác khoa học; đáp án–biểu điểm–thời gian; đáp án đầy đủ; văn phong — mỗi tiêu chí có "Nhận xét" và "Đề nghị sửa"; kèm "Mức độ khó", "Kết luận"), PL6 (phản biện đề); VKU (Đạt / Cần sửa / Loại bỏ); ĐX (kết luận Đạt / Cần sửa / Loại bỏ)
- **Phụ thuộc:** US135; US035; US150 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* GV A chọn 20 câu Nháp không lỗi Chặn và GV B có quyền Phản biện, *khi* A tạo "đợt phản biện" gửi B với hạn 15/10/2026, *thì* 20 câu chuyển Chờ phản biện, B thấy đợt trong "Việc cần phản biện", A không sửa được nội dung 20 câu cho đến khi có kết luận.
  2. *Cho* B mở một câu trong đợt, *khi* B đánh giá, *thì* phiếu theo mẫu PL8 hiển thị một bảng 6 tiêu chí cho câu đó, mỗi tiêu chí có ô "Nhận xét" và ô "Đề nghị sửa", kèm ô "Mức độ khó" (M1–M4 theo đánh giá của người phản biện) và "Kết luận" Đạt / Cần sửa / Loại bỏ (VKU); không cho gửi kết luận "Cần sửa" hoặc "Loại bỏ" nếu không có ít nhất một "Đề nghị sửa".
  3. *Cho* A là người soạn (hoặc đồng soạn đã sửa) câu `A-C1-013`, *khi* A cố tự đưa mình vào danh sách phản biện hoặc mở phiếu phản biện câu đó, *thì* hệ thống từ chối "Người soạn không được tự phản biện câu của mình".
  4. *Cho* B gửi kết luận cho cả 20 câu, *khi* đợt đóng, *thì* câu "Đạt" → Đã duyệt (nếu không còn lỗi Chặn; câu thuộc ngân hàng mục đích Thi KTHP mang nhãn "Duyệt nội bộ — chưa nghiệm thu" cho đến khi có biên bản nghiệm thu — US146), "Cần sửa" → Cần sửa, "Loại bỏ" → Loại bỏ; hệ thống lưu phiếu phản biện gắn phiên bản câu được phản biện.
  5. *Cho* đề tự luận Đã chốt "Đề số 03" trong ngân hàng đề (US150), *khi* A tạo đợt "phản biện theo đề" gửi B, *thì* B nhận phiếu điện tử theo mẫu PL6 (nhận xét theo từng tiêu chí và kết luận Đạt / Cần sửa / Loại bỏ cho cả đề), kết luận được gắn vào "Đề số 03" kèm phiên bản đề; các câu trong đề không đổi trạng thái riêng lẻ.
- **Ghi chú:** Phiếu phản biện điện tử là minh chứng nội bộ; bản PL6/PL8 có chữ ký tay xuất ở US145. Phản biện theo đề (TC5) là phần mở rộng cho đề tự luận (QĐ 180 PL6 lập theo đề). Một câu có thể có 2 người phản biện; khi kết luận khác nhau, lấy mức nghiêm hơn (cấu hình trong hồ sơ HP).

#### US139 — Xử lý kết quả phản biện
- **User story:** Là giảng viên soạn câu, tôi muốn xem nhận xét phản biện theo từng câu, sửa và phản hồi từng nhận xét rồi gửi lại để người phản biện kiểm chứng bản sửa, để vòng phản biện khép kín và có vết.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** VKU (tổ thẩm định kiểm chứng bản sửa); QĐ180 Đ4.1c
- **Phụ thuộc:** US138; US034
- **Tiêu chí chấp nhận:**
  1. *Cho* câu ở trạng thái Cần sửa có 2 nhận xét, *khi* A sửa câu và trả lời từng nhận xét ("Đã sửa: …" / "Giữ nguyên vì …"), *thì* hệ thống tạo phiên bản mới và cho gửi lại; nếu còn nhận xét chưa trả lời, nút "Gửi lại" bị vô hiệu.
  2. *Cho* A gửi lại câu, *khi* B mở câu, *thì* B thấy so sánh phiên bản được phản biện ↔ phiên bản đã sửa kèm các trả lời, và kết luận lại Đạt / Cần sửa / Loại bỏ.
  3. *Cho* một câu đã qua 3 vòng Cần sửa, *khi* A gửi lại lần thứ 4, *thì* hệ thống hiển thị cảnh báo "Câu đã qua 3 vòng phản biện" (không chặn) để A cân nhắc loại bỏ.
- **Ghi chú:** Toàn bộ vòng phản biện (nhận xét, trả lời, phiên bản) lưu vĩnh viễn làm vết.

#### US140 — Quan hệ "không chung đề"
- **User story:** Là giảng viên, tôi muốn khai quan hệ "không chung đề" giữa hai câu (hoặc hai chùm) và hệ thống tự giữ đối xứng, để câu trùng ý hoặc câu lộ đáp án của nhau không bao giờ rơi vào cùng một đề.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 23
- **Nguồn:** DBS201 §5.3 (KHONG_CHUNG_VOI đối xứng), R16, R23; HT (enemy items, x_i + x_j ≤ 1)
- **Phụ thuộc:** US030
- **Tiêu chí chấp nhận:**
  1. *Cho* GV mở câu `A-C3-010` và thêm `A-C3-021` vào "Không chung đề", *khi* lưu, *thì* cả hai thẻ câu đều hiển thị quan hệ với nhau (đối xứng tự động), kèm lý do tùy chọn ("trùng ý" / "lộ đáp án" / khác).
  2. *Cho* GV xóa quan hệ ở câu `A-C3-021`, *khi* lưu, *thì* quan hệ bị xóa ở cả hai câu và nhật ký ghi người xóa.
  3. *Cho* tệp nhập khai `B2-C5-001` không chung với `B2-C5-009` nhưng bản ghi `B2-C5-009` không khai ngược lại, *khi* nhập, *thì* hệ thống tự bổ sung chiều ngược lại và liệt kê trong báo cáo nhập "Đã bổ sung đối xứng: 1 cặp".
  4. *Cho* GV khai quan hệ tới một mã câu không tồn tại trong ngân hàng, *khi* lưu, *thì* hệ thống báo "Không tìm thấy câu B2-C5-099".
- **Ghi chú:** Quan hệ chỉ có hiệu lực trong cùng ngân hàng. Việc tôn trọng quan hệ khi rút đề (R23) thuộc E06. Ở cấp chùm, quan hệ khai giữa các chùm (DBS201 §14.2).

#### US141 — Lịch sử sử dụng và số liệu trên thẻ câu
- **User story:** Là giảng viên, tôi muốn thẻ câu hiển thị lịch sử sử dụng (kỳ, bài kiểm tra, mã đề, phiên bản) và số liệu p/D đã có, để quyết định dùng lại, sửa hay khóa câu.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** DBS201 §5.3 (KY_DA_DUNG, P_THUC_NGHIEM, D_PHAN_BIET), R29; ĐX
- **Phụ thuộc:** US034; US062; US111
- **Tiêu chí chấp nhận:**
  1. *Cho* câu `B2-C5-001` đã nằm trong mã đề 101, 103 của bài "Kiểm tra TN giữa kỳ (thành phần 4) — HK1 2026–2027" (phiên bản v2) và mã đề 202 của HK1 2027–2028 (v3), *khi* mở tab "Sử dụng", *thì* hiển thị 3 dòng (học kỳ, bài kiểm tra, mã đề, vị trí câu, phiên bản) và dòng tóm tắt "Kỳ đã dùng: 2026.1; 2027.1".
  2. *Cho* E11 đã ghi số liệu cho lần dùng 2026.1 (p = 0,42; D = 0,31; N = 118), *khi* xem thẻ câu, *thì* số liệu hiển thị theo từng kỳ kèm N; nếu N < ngưỡng mẫu nhỏ trong hồ sơ, số liệu hiện kèm biểu tượng "mẫu nhỏ".
  3. *Cho* câu chưa từng dùng, *khi* mở tab "Sử dụng", *thì* hiển thị "Chưa dùng trong đề nào" và cột p/D để trống (không hiện 0).
- **Ghi chú:** E04 chỉ HIỂN THỊ; tính toán p/D, đề xuất khóa câu thuộc E11; ghi lịch sử khi khóa đề thuộc E06. Lọc "chưa dùng ở 2 kỳ gần nhất" có trong US036.

#### US142 — Nhập tệp .md theo mẫu bản ghi DBS201
- **User story:** Là giảng viên, tôi muốn nhập tệp .md soạn theo mẫu bản ghi của hồ sơ nâng cao (như NHCH_DBS201.md), để ngân hàng nâng cao đã soạn ngoài hệ thống vào đủ 29 trường mà không nhập tay lại.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** DBS201 §8 (mẫu bản ghi trống), §9 (4 ví dụ), §14.8 (mẫu bản ghi chùm), §11 (CO_DU_KIEN suy từ khối Dữ kiện)
- **Phụ thuộc:** US113; US116; US140
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ DBS201 đã nạp (US116) và tệp .md chứa 4 bản ghi mục 9 (`A-C1-001`, `A-C1-013`, `B1-C4-001`, `B2-C5-001`), *khi* GV nhập, *thì* 4 câu được tạo với đúng mã, KHOI, CLO, CHUONG, MUC, MA_ND, DO_KHO, BLOOM, DANG_CAU, CAP_NHAM, câu dẫn, 4 phương án, đáp án, giải thích, bảng phân tích nhiễu 3 dòng, THOI_GIAN, NGUON, NGUOI_SOAN, NGAY_CAP_NHAT.
  2. *Cho* bản ghi `B1-C4-001` có khối "Dữ kiện (LOAI_DU_KIEN: `LDQH` + `BODL`)" gồm 2 bảng Markdown, *khi* nhập, *thì* dữ kiện được lưu giữ nguyên bảng, CO_DU_KIEN = Có (suy ra), LOAI_DU_KIEN = {LDQH, BODL}; bản ghi không có khối Dữ kiện nhận CO_DU_KIEN = Không.
  3. *Cho* một bản ghi thiếu dòng "**Đáp án: _**" hoặc có bảng định danh sai số cột, *khi* nhập, *thì* báo cáo chỉ rõ "Bản ghi `A-C2-014` (dòng 812): thiếu Đáp án" và bản ghi đó không được nhập, các bản ghi khác vẫn xem trước bình thường.
  4. *Cho* bản ghi có TRANG_THAI "Đang dùng" và KY_DA_DUNG "2026.1", *khi* nhập, *thì* trạng thái được ánh xạ sang "Đã duyệt" và kỳ đã dùng lưu vào lịch sử dùng ngoài hệ thống (vì "Đang dùng" là cờ suy ra), có ghi chú trong báo cáo nhập.
- **Ghi chú:** Bộ đọc .md dùng bảng ánh xạ tiêu đề trường → trường chuẩn/thuộc tính mở rộng lấy từ hồ sơ (không cứng theo DBS201). P_THUC_NGHIEM/D_PHAN_BIET trong tệp được lưu như "số liệu ngoài hệ thống" có nguồn, không trộn với số liệu E11 tự tính (VĐM32).

#### US143 — Phát hiện câu trùng / gần trùng
- **User story:** Là giảng viên, tôi muốn hệ thống cảnh báo câu trùng hoặc gần trùng khi lưu và khi nhập tệp, để ngân hàng không phình bằng các câu giống nhau và đề không chứa hai câu cùng ý.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** DBS201 R20 (câu dẫn giống ≥ 80 % cùng MA_ND + DO_KHO); HT (Jaccard / embedding tiếng Việt); ĐX
- **Phụ thuộc:** US140; US038
- **Tiêu chí chấp nhận:**
  1. *Cho* ngưỡng "gần trùng" trong hồ sơ = 0,80 (độ tương đồng từ vựng sau chuẩn hóa chữ thường, bỏ dấu câu, chuẩn hóa Unicode), *khi* GV lưu một câu có câu dẫn giống câu `A-C1-013` 0,86, *thì* hệ thống hiện cảnh báo "Gần trùng với A-C1-013 (86 %)" kèm so sánh hai câu và 3 lựa chọn: vẫn lưu / khai "không chung đề" / hủy.
  2. *Cho* tệp nhập có 2 dòng giống hệt nhau (độ tương đồng 1,0 cả câu dẫn lẫn phương án), *khi* xem trước, *thì* dòng thứ hai bị đánh dấu "Trùng hoàn toàn với dòng 14" và mặc định không nhập.
  3. *Cho* GV bấm "Rà trùng toàn ngân hàng", *khi* chạy xong, *thì* hệ thống liệt kê các cặp ≥ ngưỡng, chưa khai "không chung đề", sắp theo độ tương đồng giảm dần, cho phép khai quan hệ hàng loạt.
- **Ghi chú:** R2 dùng so khớp từ vựng (Jaccard trên n-gram). Phát hiện theo NGỮ NGHĨA (embedding tiếng Việt) để R3 — cần tách US riêng khi lập kế hoạch R3. Đây là nơi duy nhất thực hiện quy tắc R20 (độ giống câu dẫn) — thư viện quy tắc US115 không có plugin trùng; ngưỡng (mặc định 0,80) và cách nhóm (MA_ND + DO_KHO) là tham số của hồ sơ HP (US028).

#### US144 — Sao chép câu sang ngân hàng khác
- **User story:** Là giảng viên, tôi muốn sao chép câu hoặc nhóm câu sang một ngân hàng khác (HP khác hoặc phiên bản đề cương mới) với ánh xạ lại chương và CLO, để tái dùng câu tốt mà không làm lẫn lịch sử của câu gốc.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** TN2.0 (sao chép bộ câu hỏi; môn học tương đương); ĐX
- **Phụ thuộc:** US025; US033
- **Tiêu chí chấp nhận:**
  1. *Cho* GV chọn 30 câu của ngân hàng DBS201 (đề cương 2026) và ngân hàng đích DBS201 (đề cương 2028), *khi* sao chép, *thì* hệ thống hiện bảng ánh xạ chương/CLO cũ → mới (tự ghép theo mã trùng, GV sửa phần còn lại); câu không ánh xạ được CLO được đánh dấu "cần bổ sung CLO".
  2. *Cho* sao chép hoàn tất, *khi* xem câu mới, *thì* câu có mã mới theo mẫu của ngân hàng đích, trạng thái Nháp, trường "Sao chép từ: DBS201-2026 / A-C2-014 v3", lịch sử dùng và số liệu p/D KHÔNG được mang theo.
  3. *Cho* GV chỉ có quyền Xem trên ngân hàng nguồn, *khi* sao chép sang ngân hàng của mình, *thì* hệ thống cho phép nếu chủ ngân hàng nguồn bật "cho phép sao chép"; nếu không, báo "Chủ ngân hàng không cho phép sao chép".
- **Ghi chú:** Sao chép giữ quan hệ "không chung đề" nội bộ trong nhóm câu được chọn (ánh xạ sang mã mới), bỏ quan hệ trỏ ra ngoài nhóm. Liên kết học phần tương đương dùng chung một ngân hàng (thay vì sao chép) — VĐM31.

#### US185 — Câu ghép cặp và sắp thứ tự
- **User story:** Là giảng viên, tôi muốn soạn câu ghép cặp và câu sắp thứ tự, để đo khả năng liên hệ khái niệm và nắm trình tự quy trình.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 5 · **Release:** R3 · **Sprint:** 31
- **Nguồn:** ĐX; caira (DOI_SANH / SAP_THU_TU, chấm theo tỉ lệ gán đúng); BM:Moodle (Matching, Ordering)
- **Phụ thuộc:** US030
- **Tiêu chí chấp nhận:**
  1. *Cho* câu ghép cặp 4 mục trái và 6 đích phải (2 đích nhiễu), *khi* GV lưu, *thì* câu hợp lệ; nếu số đích < số mục, hệ thống báo "Số đích phải ≥ số mục" và không cho lưu.
  2. *Cho* câu sắp thứ tự 5 bước với luật chấm "tỉ lệ vị trí đúng", *khi* thử chấm một thứ tự có 3/5 vị trí đúng, *thì* điểm mô phỏng = 0,6 × điểm câu.
  3. *Cho* câu ghép cặp có hai mục trái trùng nội dung, *khi* GV lưu, *thì* hệ thống báo Chặn "Mục 2 và mục 3 trùng nội dung".
- **Ghi chú:** Mục/đích hỗ trợ LaTeX và ảnh nhỏ. Dạng "phân loại" và "chọn vùng trên ảnh" (có ở caira) để giai đoạn sau (E12).

#### US186 — Nhập/xuất Moodle XML, GIFT, Aiken
- **User story:** Là giảng viên, tôi muốn nhập và xuất câu hỏi theo Moodle XML, GIFT và Aiken, để trao đổi với LMS và tận dụng ngân hàng từ nguồn mở.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 5 · **Release:** R3 · **Sprint:** 31
- **Nguồn:** BM:Moodle (định dạng Moodle XML, GIFT, Aiken)
- **Phụ thuộc:** US038
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp Moodle XML có câu `multichoice` (single), `truefalse`, `shortanswer`, `numerical`, `matching`, `essay`, *khi* nhập, *thì* các câu được ánh xạ sang dạng tương ứng; loại không hỗ trợ (vd `calculated`) được liệt kê "bỏ qua — dạng chưa hỗ trợ".
  2. *Cho* tệp Aiken 30 câu, *khi* nhập, *thì* 30 câu TN một đáp án được tạo ở Nháp; câu thiếu dòng `ANSWER:` bị báo lỗi theo số dòng.
  3. *Cho* GV chọn 40 câu đã lọc, *khi* xuất Moodle XML, *thì* tệp tải về nhập lại được vào Moodle 4.x; CLO, chương, độ khó được ghi dưới dạng tag; ảnh nhúng base64; LaTeX giữ dạng `\( … \)`.
- **Ghi chú:** GIFT không mang ảnh — khi xuất GIFT, câu có ảnh bị cảnh báo. QTI 2.2/3.0 để giai đoạn sau.

#### US211 — Nhập đề tự luận từ Word theo PL3/PL4
- **User story:** Là giảng viên, tôi muốn nhập đề tự luận và đáp án từ tệp Word soạn theo mẫu PL3/PL4 (Đề số, Câu n (… điểm), nội dung ý – điểm), để đưa ngân hàng đề tự luận hiện có vào hệ thống mà không phải gõ lại.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** QĐ180 Đ3.2a (≥ 5 đề/TC; mỗi đề ≥ 2 câu; ý nhỏ nhất 0,1 điểm), PL3, PL4 (lập theo "Đề số"); ĐX (quy ước nhận dạng tệp)
- **Phụ thuộc:** US150; US032; US026
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp PL3 gồm 5 đề, mỗi đề 2–3 câu dạng "Câu n: (… điểm)", và tệp PL4 tương ứng (đáp án từng ý kèm điểm), *khi* GV nhập vào ngân hàng TL của DBS201, *thì* màn xem trước hiển thị 5 đề; sau khi GV xác nhận, hệ thống tạo 5 đề ở ngân hàng đề (US150) trạng thái Nháp, giữ "Đề số" theo tệp, và mỗi câu thành câu TL (US032) có đủ ý và điểm từng ý.
  2. *Cho* "Đề số 04" có tổng điểm 9,5 và "Đề số 05" câu 2 có ý 0,05 điểm, *khi* xem báo cáo nhập, *thì* hệ thống liệt kê lỗi theo dạng "Đề số 04 – tổng 9,5 ≠ 10" và "Đề số 05 – Câu 2 – ý b: 0,05 < 0,1"; hai đề này không được nhập, 3 đề còn lại vẫn nhập được.
  3. *Cho* một câu trong PL3 không tìm thấy đáp án tương ứng trong PL4 (khác "Đề số" hoặc khác số câu), *khi* nhập, *thì* báo "Đề số 02 – Câu 3: không có đáp án trong PL4" và đề đó không được nhập.
  4. *Cho* tệp có công thức Equation (OMML), ảnh nhúng, dòng thời gian làm bài và "Được/Không được sử dụng tài liệu", *khi* nhập, *thì* công thức chuyển sang LaTeX, ảnh lưu vào kho tệp của câu, còn thời gian làm bài và chế độ tài liệu được đọc vào thuộc tính của đề.
- **Ghi chú:** Quy ước nhận dạng ("Đề số", "Câu n: (x điểm)", dòng ý "a) … (0,5 điểm)") khai trong hồ sơ, đổi không cần sửa code. Câu tạo từ tệp được gắn cờ "cần bổ sung siêu dữ liệu" (chương, mức M1–M4, CLO) và phải bổ sung trước khi duyệt. Chưa có bản .docx gốc của PL3/PL4 — VĐM15.

### A.5. E05 — Hồ sơ cấu hình và bộ quy tắc soát

#### US027 — Bộ quy tắc soát lớp Trường theo mục đích ngân hàng
- **User story:** Là quản trị hệ thống, tôi muốn bộ quy tắc soát dựng sẵn của lớp Trường được sinh từ các tham số QĐ 180, đặt được mức, thông điệp, phạm vi áp dụng theo mục đích ngân hàng và xem trước tác động trước khi áp dụng, để mọi ngân hàng được soát thống nhất mà thay đổi quy tắc không gây bất ngờ cho giảng viên.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 4
- **Nguồn:** QĐ180 Đ3.2a–c (≥ 4 phương án 1 đáp án đúng, ý nhỏ nhất 0,1, ~100 câu/TC, cơ cấu ngân hàng ~25/35/25/15, > 50 câu VĐ, ≥ 5 đề/TC), Đ4.2; ĐX (phạm vi theo mục đích, dung sai ±5 điểm %, xem trước tác động)
- **Phụ thuộc:** US016
- **Tiêu chí chấp nhận:**
  1. *Cho* QT đã lưu tham số lớp Trường ở US016, *khi* mở "Bộ quy tắc lớp Trường", *thì* hệ thống hiển thị các quy tắc dựng sẵn sinh từ tham số, mỗi quy tắc có mã, phạm vi (câu / ngân hàng / đề), mục đích ngân hàng áp dụng, mức (Chặn / Cảnh báo), cờ khóa kế thừa từ tham số, thông điệp và căn cứ — tối thiểu: TN-01 "≥ 4 phương án", TN-02 "đúng 1 đáp án (ngân hàng Thi KTHP)", TL-01 "điểm ý ≥ 0,1", TL-02 "tổng điểm ý = điểm câu", CH-01 "đủ siêu dữ liệu bắt buộc", và 4 quy tắc cấp ngân hàng NH-01 "~100 câu TN/TC", NH-02 "cơ cấu độ khó ngân hàng TN ~25/35/25/15 (± 5 điểm %)", NH-03 "> 50 câu VĐ", NH-04 "≥ 5 đề TL/TC".
  2. *Cho* hệ thống mới cài, *khi* QT xem NH-01…NH-04, *thì* cả 4 quy tắc có phạm vi mặc định "ngân hàng mục đích Thi KTHP" và mức mặc định **Cảnh báo** (QĐ 180 ghi "khoảng"); ngân hàng mục đích "Kiểm tra thành phần" (vd "Kiểm tra TN giữa kỳ (thành phần 4)" của DBS201) và "Luyện tập" không bị soát theo 4 quy tắc này; quy tắc dựng sẵn không xóa được, chỉ tắt được nếu không mang cờ khóa.
  3. *Cho* ngân hàng TN mục đích Thi KTHP có 180 câu Đã duyệt với cơ cấu 33/39/19/8 %, *khi* QT chạy thử NH-02 trên ngân hàng này, *thì* kết quả là **Cảnh báo** "Cơ cấu độ khó ngân hàng lệch ~25/35/25/15 quá ± 5 điểm % ở M1 (+8), M3 (−6), M4 (−7) — QĐ 180 Đ3.2b", không chặn duyệt câu, sinh đề hay xuất hồ sơ.
  4. *Cho* QT đổi CH-01 từ Cảnh báo sang Chặn, *khi* bấm "Xem trước tác động", *thì* hệ thống chạy thử không lưu và báo "37 ngân hàng, 1.240 câu sẽ có lỗi Chặn mới", QT chọn ngày hiệu lực; GV chủ các ngân hàng bị ảnh hưởng nhận thông báo trước ngày hiệu lực.
- **Ghi chú:** Ranh giới: US016 chỉ giữ **giá trị** tham số, cờ khóa và phiên bản; US027 là **nơi duy nhất** gán mức, phạm vi theo mục đích ngân hàng và thông điệp cho quy tắc sinh từ tham số. Mẫu Word các phụ lục chuyển sang thư viện mẫu xuất (US204). Quy tắc cấp ngân hàng (NH-01…NH-04) kích hoạt theo mục đích ngân hàng = Thi KTHP, mức Cảnh báo; dung sai ±5 điểm % là ĐX (VĐM03). Quy tắc cấp đề và cấp bài (30–50 câu, ≥ 2 mã đề, 60/90 phút, 1 đề chính thức + 1 đề dự bị, đóng băng 30 ngày, cửa sổ sinh/xuất đề) kích hoạt theo cờ Thi KTHP của thành phần đánh giá (US021) và thực thi ở US046, E06; cơ cấu độ khó của **đề** không so với 25/35/25/15 mà với "cấu trúc đề của bộ môn" nếu hồ sơ HP khai (US028, US047). Không dùng mức "Chặn — cho phép ngoại lệ". Lớp Khoa/Bộ môn để sau (E12) nhưng mô hình dữ liệu phải chừa sẵn lớp giữa.

#### US028 — Hồ sơ HP kế thừa, chỉ được siết
- **User story:** Là giảng viên, tôi muốn tạo hồ sơ cấu hình cho học phần kế thừa lớp Trường, chỉ được siết thêm, khai cấu trúc đề của bộ môn và xem giá trị hiệu lực kèm lớp nguồn, để tùy biến theo đề cương mà vẫn đúng QĐ 180.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 4
- **Nguồn:** QĐ180 Đ3.1d (thống nhất toàn Trường), Đ3.2b (cơ cấu ngân hàng), Đ5 (đề theo cấu trúc bộ môn); DBS201 §15 (tái dùng mẫu cho HP khác), §15 "ba thứ không được nới"; VKU (ngưỡng p, D); ĐX
- **Phụ thuộc:** US016; US027; US008; US094 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tạo hồ sơ cho HP DBS201, *khi* mở màn "Giá trị hiệu lực", *thì* mỗi tham số/quy tắc hiển thị: giá trị hiệu lực, lớp nguồn (Trường / HP), biểu tượng khóa nếu là quy tắc khóa, và chiều "siết" (vd "tăng = siết" với số phương án tối thiểu).
  2. *Cho* quy tắc Trường "≥ 4 phương án" (Chặn, khóa), *khi* GV đặt "đúng 4 phương án", *thì* hệ thống chấp nhận (siết); *khi* GV đặt "≥ 3 phương án" hoặc hạ mức Chặn → Cảnh báo hoặc tắt quy tắc, *thì* hệ thống từ chối "Không được nới quy tắc Chặn của lớp Trường (QĐ 180 Đ3.2b)".
  3. *Cho* quy tắc Trường NH-02 (cơ cấu độ khó ngân hàng ~25/35/25/15, Cảnh báo, không khóa), *khi* GV đặt cơ cấu ngân hàng riêng 40/30/20/10 cho ngân hàng mục đích Thi KTHP, *thì* hệ thống chấp nhận, gắn nhãn "khác định mức Trường" và nhãn này xuất hiện trong PL5 (US043), PL10 (US209) và bảng tiến độ (US042).
  4. *Cho* GV khai "cấu trúc đề của bộ môn" cho thành phần "Thi cuối kỳ" có cờ Thi KTHP (cơ cấu độ khó của đề 30/40/20/10 theo M1–M4, kèm tệp văn bản bộ môn tùy chọn), *khi* lưu, *thì* hồ sơ lưu cấu trúc này làm chuẩn so sánh cho ma trận (US047); *cho* GV không khai, *thì* hồ sơ ghi "Không ràng buộc cơ cấu độ khó của đề" (mặc định).
  5. [Từ R2] *Cho* GV thêm quy tắc riêng mức Chặn (vd R09 — US114, US208), *khi* lưu, *thì* quy tắc chỉ áp dụng cho các ngân hàng của HP gắn hồ sơ này và soát lại được ngay (US037).
  6. *Cho* ngưỡng thống kê mặc định của Trường (US094: N_min = 30; D < 0,20 → đề xuất Tạm khóa; D < 0 → đề xuất Loại bỏ; ngưỡng p, r_pb, α theo VKU), *khi* GV siết ở hồ sơ HP (D tối thiểu 0,25; N_min = 40) và khai "p mong đợi theo mức" (vd M1 0,75–0,90; M2 0,55–0,75; M3 0,35–0,55; M4 0,15–0,35), *thì* hệ thống chấp nhận, tạo phiên bản hồ sơ mới và các phân tích E11 dùng giá trị hiệu lực của hồ sơ HP (báo cáo ghi phiên bản ngưỡng đã dùng); *khi* GV nới (N_min = 20 hoặc D tối thiểu 0,10), *thì* từ chối "Không được nới ngưỡng của lớp Trường".
- **Ghi chú:** Mỗi tham số khai "chiều siết": số tối thiểu (tăng = siết), số tối đa (giảm = siết), tập giá trị cho phép (thu hẹp = siết), mức quy tắc (Cảnh báo → Chặn = siết). Một HP có một hồ sơ hiệu lực; ngân hàng ghi lại phiên bản hồ sơ đã dùng. Cơ cấu 25/35/25/15 là cơ cấu của **ngân hàng** (QĐ 180 Đ3.2b); cơ cấu độ khó của **đề** mặc định không ràng buộc và chỉ so với "cấu trúc đề của bộ môn" khi GV khai (TC4; QĐ 180 Đ5) — VĐM03. TC6 chuyển từ US094 (QT đặt ngưỡng mặc định ở US094; GV chỉ siết ở đây). Luồng Trưởng BM duyệt cấu trúc đề thuộc E12.

#### US037 — Chạy soát và báo cáo lỗi
- **User story:** Là giảng viên, tôi muốn hệ thống soát tự động một câu khi lưu và soát toàn ngân hàng khi tôi yêu cầu, trả về báo cáo lỗi có liên kết tới từng câu, để sửa lỗi trước khi duyệt và trước mỗi kỳ ra đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 8
- **Nguồn:** DBS201 §10 ("chạy trước khi chuyển Nháp → Đã duyệt, và chạy lại trên toàn ngân hàng trước mỗi kỳ ra đề"); QĐ180 Đ1 (giảm sai sót), Đ3.1d; ĐX (phân mức Chặn/Cảnh báo, báo cáo soát)
- **Phụ thuộc:** US027; US028
- **Tiêu chí chấp nhận:**
  1. *Cho* GV lưu một câu, *khi* lưu xong, *thì* các quy tắc phạm vi Câu chạy trong ≤ 1 giây và lỗi hiển thị ngay tại trường liên quan (viền đỏ = Chặn, vàng = Cảnh báo) kèm mã quy tắc và thông điệp.
  2. *Cho* ngân hàng 200 câu, *khi* GV bấm "Soát toàn ngân hàng", *thì* trong ≤ 30 giây hệ thống trả báo cáo: tổng số lỗi theo mức và theo quy tắc, danh sách "mã câu – quy tắc – mức – thông điệp", mỗi dòng có liên kết mở câu tại đúng trường lỗi; báo cáo xuất được Excel.
  3. *Cho* hồ sơ vừa đổi phiên bản (thêm/sửa quy tắc), *khi* GV mở ngân hàng, *thì* hệ thống hiển thị "Kết quả soát đã cũ so với hồ sơ v4 — chạy lại?" và kết quả cũ gắn nhãn phiên bản hồ sơ đã dùng.
  4. *Cho* báo cáo có 37 lỗi, *khi* GV lọc "Mức = Chặn, quy tắc = CH-01", *thì* chỉ hiện các dòng tương ứng; sửa xong một câu và lưu, dòng đó tự biến mất khỏi báo cáo.
- **Ghi chú:** R1 chạy bộ quy tắc QĐ 180 cơ bản dựng sẵn của lớp Trường (US027); R2 chạy thêm quy tắc tùy biến (US114, US115, US208). Soát ĐỀ và MÃ ĐỀ (R22–R29) thuộc US054.

#### US040 — Chặn duyệt khi còn lỗi Chặn
- **User story:** Là giảng viên, tôi muốn hệ thống chặn chuyển câu sang "Đã duyệt" khi còn lỗi mức Chặn và yêu cầu ghi lý do khi bỏ qua cảnh báo, để không câu lỗi nào lọt vào đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 9
- **Nguồn:** DBS201 §10 (mức Chặn/Cảnh báo); QĐ180 Đ1 (giảm sai sót ra đề); ĐX (mức Chặn chặn duyệt)
- **Phụ thuộc:** US037; US035
- **Tiêu chí chấp nhận:**
  1. *Cho* câu còn 1 lỗi Chặn (vd thiếu CLO), *khi* GV bấm "Duyệt" hoặc "Gửi phản biện", *thì* hệ thống từ chối và liệt kê lỗi "Còn 1 lỗi Chặn: [R-CLO] Thiếu CLO" kèm liên kết tới trường.
  2. *Cho* câu chỉ còn 2 Cảnh báo, *khi* GV duyệt, *thì* hệ thống yêu cầu xác nhận từng cảnh báo và nhập lý do bỏ qua (≥ 10 ký tự); lý do lưu vào lịch sử câu và hiện trong báo cáo soát ở dạng "Cảnh báo đã chấp nhận".
  3. *Cho* GV duyệt hàng loạt 30 câu trong đó 4 câu còn lỗi Chặn, *khi* thực hiện, *thì* 26 câu chuyển Đã duyệt, 4 câu giữ nguyên trạng thái và được liệt kê kèm lỗi.
  4. *Cho* hồ sơ vừa thêm một quy tắc Chặn mới mà 12 câu Đã duyệt vi phạm, *khi* soát lại, *thì* 12 câu KHÔNG bị tự đổi trạng thái nhưng gắn cờ "vi phạm quy tắc mới" hiển thị trên danh sách và bảng tiến độ, để GV quyết định sửa/tạm khóa.
- **Ghi chú:** Ghi nhận kết quả nghiệm thu ngoài hệ thống (US146) cũng không vượt qua được lỗi Chặn. Việc E06 có loại câu mang cờ "vi phạm quy tắc mới" khỏi nguồn rút đề hay không — VĐM27.

#### US042 — Bảng tiến độ lấp ngân hàng
- **User story:** Là giảng viên, tôi muốn xem bảng tiến độ lấp ngân hàng so với định mức QĐ 180 và với số câu cần cho mỗi ô ma trận × n đề gốc không trùng câu, để biết còn thiếu bao nhiêu câu ở đâu và ngân hàng đủ cho tối đa mấy đề gốc không trùng câu.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 9
- **Nguồn:** QĐ180 Đ3.2a (≥ 5 đề/TC), Đ3.2b (~100 câu/TC, cơ cấu ngân hàng ~25/35/25/15), Đ3.2c (> 50 câu VĐ), Đ5; DBS201 §4 (quy mô = n đề × số câu/ô; "ô thiếu quyết định số đề tối đa"), §12; ĐX (dung sai ±5 điểm %)
- **Phụ thuộc:** US029; US028; US041 (tùy chọn); US150 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng TN mục đích "Thi KTHP" của HP 3 TC có 180 câu Đã duyệt phân bổ Tương đối dễ 60 / Trung bình 70 / Tương đối khó 35 / Khó 15, *khi* mở bảng tiến độ, *thì* hiển thị "180/300 câu (60 %)", cơ cấu thực 33/39/19/8 % so với cơ cấu ngân hàng ~25/35/25/15 %, các mức lệch quá ± 5 điểm % mang Cảnh báo (tô vàng), cột "cần thêm để đạt định mức" 15/35/40/30; mọi chỉ báo định mức ở mức Cảnh báo, không chặn thao tác nào.
  2. *Cho* ngân hàng Vấn đáp mục đích Thi KTHP có 42 câu Đã duyệt, *khi* xem tiến độ, *thì* hiển thị Cảnh báo "Chưa đạt: cần > 50 câu (thiếu 9)"; *cho* ngân hàng TL mục đích Thi KTHP của HP 2 TC, *thì* hiển thị số đề trong ngân hàng đề (US150) so với định mức ≥ 10 đề, và số câu TL theo chương × mức.
  3. *Cho* ma trận Đã chốt của thành phần "Kiểm tra TN giữa kỳ (thành phần 4)" (US041) và mục tiêu n = 3 đề gốc không trùng câu, *khi* xem tiến độ theo lưới, *thì* mỗi ô hiển thị "cần/đề – mục tiêu (× n) – đã có (Đã duyệt) – Nháp/Chờ phản biện – còn thiếu", và dòng tổng "Số đề gốc không trùng câu tối đa hiện tại = 2, do ô C2 · Tương đối dễ (45/60)" với ô quyết định được tô đậm.
  4. *Cho* bảng tiến độ, *khi* GV bấm vào một ô, *thì* mở danh sách câu đã lọc đúng điều kiện ô (US036); *khi* bấm "Theo chương", *thì* hiển thị số câu theo chương so với tỷ lệ số tiết của đề cương (và các MA_ND chưa có câu nào khi có US130).
  5. *Cho* ngân hàng mục đích "Kiểm tra thành phần", *khi* xem tiến độ, *thì* các chỉ báo định mức QĐ 180 (~100 câu/TC, 25/35/25/15, > 50 câu VĐ, ≥ 5 đề TL/TC) chỉ hiện dạng thông tin tham khảo, không Cảnh báo.
- **Ghi chú:** Chỉ đếm câu Đã duyệt vào "đã có" (Nháp/Chờ phản biện hiển thị cột riêng). Nếu E06 đã có ma trận cho bài kiểm tra, lưới lấy từ ma trận; nếu chưa, lấy lưới mục tiêu khai trong hồ sơ (R2 — US116). Khác US050 (khả thi của MỘT ma trận cụ thể có tính loại trừ lúc sinh đề): bảng này là tiến độ tích lũy của ngân hàng so với định mức. Định mức là quy tắc cấp ngân hàng NH-01…NH-04 (US027), chỉ áp cho mục đích "Thi KTHP" ở mức Cảnh báo trừ khi hồ sơ HP bật cho mục đích khác (VĐM03). "n đề gốc không trùng câu" là nghĩa "mã đề" của DBS201 §4 (VĐM07). Tiến độ cặp nhầm (DBS201 §12) = quy tắc R19 hiển thị dạng bảng.

#### US043 — Xuất PL3, PL4, PL5 ra Word
- **User story:** Là giảng viên, tôi muốn xuất PL3, PL4, PL5 ra Word đúng mẫu QĐ 180 từ dữ liệu ngân hàng, để nộp hồ sơ ngân hàng mà không phải chép tay.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 9
- **Nguồn:** QĐ180 Đ4.1b (GV biên soạn theo PL3 đề TL, PL4 đáp án TL, PL5 câu hỏi & đáp án TN chia 4 nhóm mức độ, có số câu, tỷ lệ %, thời gian trả lời phút/câu), Đ3.1c (mẫu thống nhất toàn Trường)
- **Phụ thuộc:** US032; US029; US150; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng TN có 300 câu Đã duyệt, *khi* GV xuất PL5, *thì* tệp .docx theo mẫu PL5 có phần đầu (HP, mã HP, số TC, GV biên soạn, học kỳ), 4 nhóm mức độ M1–M4 ghi nhãn TN "Tương đối dễ / Trung bình / Tương đối khó / Khó" (quy đổi theo ánh xạ nếu dùng thang riêng), mỗi nhóm ghi số câu, tỷ lệ % và thời gian trả lời phút/câu, từng câu có phương án và đáp án.
  2. *Cho* ngân hàng đề tự luận có 10 đề Đã chốt (US150), *khi* GV xuất PL3 và PL4, *thì* mỗi đề là một phần ngắt trang theo mẫu, lập theo "Đề số": PL3 gồm "Đề số", thời gian làm bài (không kể thời gian chép/phát đề), "Được/Không được sử dụng tài liệu", "Câu n: (… điểm)", "Tổng cộng có … câu", ô ký GV biên soạn và Trưởng BM; PL4 gồm câu hỏi, đáp án từng ý và điểm, tổng 10 điểm; GV chọn xuất tất cả hoặc một số "Đề số".
  3. *Cho* GV chọn "gồm cả câu chưa duyệt", *khi* xuất, *thì* tệp có dấu chìm "DỰ THẢO" và câu chưa duyệt được đánh dấu; mặc định chỉ xuất câu Đã duyệt.
  4. *Cho* câu có công thức LaTeX và ảnh, *khi* mở tệp trong Word, *thì* công thức là Equation sửa được, ảnh đúng vị trí; *cho* thư viện mẫu xuất (US204) chưa có mẫu PL5 chính thức, *khi* xuất, *thì* hệ thống dùng mẫu mặc định kèm cảnh báo "Chưa có mẫu PL5 chính thức của Trường".
- **Ghi chú:** Mẫu .docx của từng PL lấy từ thư viện mẫu xuất do QT quản lý (US204), có trường giữ chỗ (tên HP, bảng câu hỏi…) để thay mẫu không cần sửa code. PL3/PL4 lập theo từng "Đề số" (không theo danh sách câu) nên lấy dữ liệu từ ngân hàng đề TL (US150). Cần bản gốc .docx của PL1–PL13 (QĐ 180 hiện chỉ có bản scan) — VĐM15.

#### US046 — Đóng băng sửa ngân hàng thi KTHP trước ngày thi
- **User story:** Là giảng viên, tôi muốn hệ thống đóng băng việc thêm/sửa/duyệt câu của ngân hàng thi KTHP từ 30 ngày trước ngày thi (chỉ cho sửa sai sót có lý do), để tuân thủ hạn chỉnh sửa của QĐ 180 và giữ ngân hàng ổn định khi ra đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 4
- **Nguồn:** QĐ180 Đ4.2 (bổ sung, chỉnh sửa phải xong trước khi thi ít nhất 30 ngày), Đ6a (sai sót trước thi → khoa/bộ môn sửa và thông báo P. KT&ĐBCL)
- **Phụ thuộc:** US016; US205; US204; US044 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* lớp DBS201-01 khai ngày thi KTHP 20/12/2026 (US205) và ngân hàng TN mục đích "Thi KTHP" của HP, số ngày đóng băng 30, *khi* từ 00:00 ngày 21/11/2026 GV thêm câu, sửa nội dung hoặc duyệt câu, *thì* hệ thống từ chối "Ngân hàng đang đóng băng đến hết 20/12/2026 (QĐ 180 Đ4.2)"; các thao tác xem, lọc, xuất, sinh đề từ câu Đã duyệt và chuyển Tạm khóa vẫn được phép; không cần tạo bài kiểm tra nào trên hệ thống.
  2. *Cho* ngân hàng đang đóng băng và GV phát hiện đáp án sai, *khi* GV chọn "Sửa sai sót (QĐ 180 Đ6a)" và nhập lý do ≥ 20 ký tự, *thì* hệ thống cho sửa, tạo phiên bản mới, ghi nhật ký "sửa trong thời gian đóng băng" và hiện cảnh báo "Đề đã sinh có chứa phiên bản cũ của câu này: mã đề 101, 102" (nếu có).
  3. *Cho* GV vừa lưu một sửa sai sót trong thời gian đóng băng của ngân hàng thi KTHP, *khi* lưu xong, *thì* hệ thống sinh "Thông báo chỉnh sửa" (Word/PDF theo mẫu ở US204) gồm HP, mã câu, phiên bản cũ → mới, nội dung thay đổi, lý do, người sửa, thời điểm, để GV gửi P. KT&ĐBCL (QĐ 180 Đ6a); nhật ký ghi đã sinh thông báo; nhiều lần sửa trong cùng ngày được gộp vào một thông báo nếu GV chọn "Gộp".
  4. *Cho* hồ sơ HP đặt số ngày đóng băng 20, *khi* lưu, *thì* bị từ chối "Không được nới quy tắc khóa của lớp Trường (≥ 30 ngày)"; đặt 45 ngày thì được chấp nhận.
  5. *Cho* ngân hàng mục đích "Kiểm tra thành phần" có bài kiểm tra sau 10 ngày và hồ sơ không bật đóng băng cho mục đích này, *khi* GV sửa câu, *thì* không bị chặn; *cho* hai lớp của cùng HP có ngày thi KTHP 18/12/2026 và 22/12/2026, *thì* ngân hàng Thi KTHP đóng băng từ 00:00 ngày 19/11/2026 đến hết 22/12/2026 (hợp của hai khoảng).
  6. *Cho* ngày thi KTHP cuối cùng đã qua, *khi* sang ngày hôm sau, *thì* đóng băng tự gỡ và nhật ký ghi thời điểm gỡ.
- **Ghi chú:** Đóng băng 30 ngày là quy tắc cấp bài kích hoạt theo cờ Thi KTHP (US021): mốc ngày thi lấy từ lịch thi KTHP của lớp (US205) hoặc từ bài kiểm tra thuộc thành phần có cờ Thi KTHP nếu thi trên hệ thống (US044, tùy chọn); ngân hàng chưa có ngày thi KTHP nào thì không đóng băng. Đổi ngày thi khi đã ở trong cửa sổ 30 ngày: cảnh báo ở US205 — VĐM11.

#### US112 — Thang độ khó riêng có ánh xạ
- **User story:** Là giảng viên, tôi muốn khai thang độ khó riêng của học phần (vd D/TB/K/RK) kèm tiêu chí vận hành, thời gian chuẩn, P mong đợi và ánh xạ về 4 mức M1–M4 của QĐ 180, để dùng tiêu chí khó–dễ của mình mà báo cáo vẫn quy về chuẩn trường.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R2 · **Sprint:** 18
- **Nguồn:** DBS201 §6.2 (tiêu chí vận hành: việc SV làm, số bước, nhiễu, thời gian ~45/75/105/150 s, P mong đợi, khối được phép); QĐ180 Đ3.2a–b (4 mức)
- **Phụ thuộc:** US028
- **Tiêu chí chấp nhận:**
  1. *Cho* GV khai thang 4 mức D, TB, K, RK với thời gian chuẩn 45/75/105/150 s, khoảng P 0,75–0,90 / 0,55–0,75 / 0,35–0,55 / 0,15–0,35 và ánh xạ D→M1, TB→M2, K→M3, RK→M4, *khi* lưu, *thì* form câu dùng thang mới và thẻ câu hiển thị cả mức riêng lẫn mức QĐ 180 tương ứng (vd "D · M1 Tương đối dễ" với câu TN).
  2. *Cho* một mức chưa được ánh xạ về mức M1–M4, *khi* GV lưu thang, *thì* hệ thống báo "Mọi mức phải ánh xạ về đúng một mức M1–M4 của QĐ 180" và không lưu.
  3. *Cho* ngân hàng đã có 120 câu theo thang cũ, *khi* GV áp thang mới, *thì* hệ thống yêu cầu bảng chuyển đổi mức cũ → mới, hiển thị số câu bị ảnh hưởng theo từng mức và ghi nhật ký cho từng câu sau khi áp dụng.
  4. *Cho* PL5 (US043), PL10 (US209) và bảng tiến độ (US042), *khi* xuất/xem, *thì* số liệu được quy về 4 mức M1–M4 theo ánh xạ; bảng tiến độ có tùy chọn xem theo thang riêng.
- **Ghi chú:** Thang có 3–6 mức. Khoảng P mong đợi được E11 dùng để đề xuất hiệu chỉnh độ khó. Tham số "khối được phép" của DBS201 được biểu diễn bằng quy tắc (R02/R03), không phải bằng thang.

#### US113 — Thuộc tính mở rộng và danh mục giá trị
- **User story:** Là giảng viên, tôi muốn định nghĩa thuộc tính mở rộng cho câu hỏi (khóa, nhãn, kiểu, danh mục giá trị, bắt buộc có điều kiện, dùng làm chiều ma trận) như KHOI, CAP_NHAM, LOAI_DU_KIEN, để ngân hàng mang được các chiều riêng của đề cương mà không cần sửa phần mềm.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R2 · **Sprint:** 18
- **Nguồn:** DBS201 §5 (cột BB ● ○ ◐), §6.1 (KHOI), §6.4 (DANG_CAU), §6.5 (LOAI_DU_KIEN), §6.6 (CAP_NHAM); ĐX
- **Phụ thuộc:** US028
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tạo thuộc tính khóa `KHOI`, nhãn "Khối kiến thức", kiểu "danh mục đơn", giá trị A / B1 / B2 (mỗi giá trị có mô tả và thuộc tính phụ "CLO mặc định"), bắt buộc, bật "dùng làm chiều ma trận", *khi* lưu, *thì* form câu có trường KHOI bắt buộc, chọn KHOI = A tự gợi ý CLO2, và KHOI xuất hiện trong danh sách chiều của ma trận (US041) và bảng tiến độ (US042).
  2. *Cho* thuộc tính `LOAI_DU_KIEN` kiểu "danh mục nhiều" (LDQH, PTH, BTAH, BODL, PTACH, SDER) với điều kiện "bắt buộc khi câu có dữ kiện", *khi* GV lưu câu có dữ kiện mà để trống LOAI_DU_KIEN, *thì* hệ thống báo Chặn "LOAI_DU_KIEN bắt buộc khi có dữ kiện"; câu không có dữ kiện không bị yêu cầu.
  3. *Cho* thuộc tính `CAP_NHAM` tùy chọn với 4 giá trị (CSDL ↔ DBMS, …), *khi* GV dán danh sách giá trị từ Excel (mã | mô tả | chương), *thì* hệ thống tạo đủ 4 giá trị và báo trùng mã nếu có.
  4. *Cho* thuộc tính `KHOI` đã được 150 câu sử dụng, *khi* GV xóa thuộc tính, đổi khóa hoặc xóa giá trị B1 đang dùng, *thì* hệ thống từ chối và chỉ cho "ngừng dùng" (ẩn khỏi form câu mới, giữ dữ liệu cũ).
  5. *Cho* GV đặt khóa thuộc tính trùng tên trường chuẩn (vd `CLO`, `DO_KHO`), *khi* lưu, *thì* hệ thống báo "Khóa trùng trường chuẩn — hãy ánh xạ thay vì tạo mới".
- **Ghi chú:** Kiểu hỗ trợ: văn bản, văn bản dài (giàu định dạng), số, ngày, logic, danh mục đơn, danh mục nhiều, tham chiếu câu. Danh mục MA_ND là dữ liệu của E02 (đơn vị kiến thức) — hồ sơ chỉ tham chiếu, kèm cờ "phạm vi phụ" từng mã để quy tắc R21 dùng. Thuộc tính có thể suy ra (vd CO_DU_KIEN = có khối dữ kiện) — khai bằng biểu thức, không cho nhập tay.

#### US114 — Quy tắc soát dạng biểu thức điều kiện
- **User story:** Là giảng viên, tôi muốn viết quy tắc soát dạng biểu thức điều kiện trên các trường của câu (phạm vi câu hoặc ngân hàng, mức Chặn/Cảnh báo, thông điệp), để tự động bắt các ràng buộc riêng của đề cương.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 18
- **Nguồn:** DBS201 §10.1 (R02–R05), §10.2; ĐX
- **Phụ thuộc:** US113
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tạo quy tắc mã "R02", phạm vi Câu, điều kiện `KHOI = "A"`, yêu cầu `DO_KHO in ["D","TB"] and BLOOM in ["Nhớ","Hiểu"] and CLO = "CLO2"`, mức Chặn, thông điệp "Khối A chỉ nhận mức D/TB, Bloom Nhớ/Hiểu, CLO2", *khi* bấm "Thử trên ngân hàng", *thì* hệ thống chạy thử không lưu và báo số câu vi phạm kèm 5 câu đầu tiên.
  2. *Cho* biểu thức tham chiếu trường không tồn tại (`KHOII`) hoặc sai cú pháp, *khi* lưu quy tắc, *thì* hệ thống báo lỗi chỉ rõ vị trí ("ký tự 7: trường 'KHOII' không tồn tại") và không lưu.
  3. *Cho* quy tắc phạm vi Ngân hàng "với mỗi giá trị của CAP_NHAM: đếm câu (trạng thái ∈ {Đã duyệt}) ≥ 4", mức Cảnh báo, *khi* soát toàn ngân hàng, *thì* báo cáo liệt kê từng giá trị chưa đủ kèm số hiện có (vd "Thực thể ↔ Kiểu thực thể: 2/4").
  4. *Cho* GV khai quy tắc phạm vi "Mã đề" (vd R27 tổng thời gian ≤ 3600 s), *khi* lưu, *thì* quy tắc được lưu trong hồ sơ, gắn nhãn "thực thi ở US054" và không chạy trong soát ngân hàng.
- **Ghi chú:** Ngôn ngữ biểu thức an toàn, không thực thi mã tùy ý (NFR). Hỗ trợ: so sánh, `in`, `and/or/not`, `empty`, `len`, `count` theo nhóm, `regex`. Quy tắc có thể bật/tắt, sắp thứ tự, có mã tự đặt để khớp tài liệu của GV (R01…).

#### US115 — Thư viện quy tắc mẫu có tham số
- **User story:** Là giảng viên, tôi muốn bật các quy tắc mẫu có tham số dựng sẵn (mẫu mã câu, số phương án, không trùng phương án, cụm từ cấm, độ dài phương án, bảng nhiễu đủ dòng, thời gian theo mức…), để có phép soát chuyên sâu chỉ bằng cách chọn và điền tham số.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 18
- **Nguồn:** DBS201 §10 (các quy tắc dạng mẫu có tham số trong R01–R21, trừ R09, R12, R13 — US208 và R20 — US143); HT (item-writing guidelines: độ dài phương án, cụm từ cấm)
- **Phụ thuộc:** US114
- **Tiêu chí chấp nhận:**
  1. *Cho* GV bật mẫu "Độ dài phương án đúng" với hệ số 1,25, mức Cảnh báo (≙ R11), *khi* soát một câu có phương án đúng dài 60 ký tự và 3 nhiễu trung bình 40 ký tự, *thì* hệ thống cảnh báo "Phương án đúng dài 1,50 × TB nhiễu (ngưỡng 1,25)".
  2. *Cho* GV bật mẫu "Cụm từ cấm" với danh sách "Tất cả đều đúng | Tất cả đều sai | Cả A và B", mức Chặn (≙ R08), *khi* soát câu có phương án D "Tất cả đều đúng", *thì* hệ thống báo Chặn "Phương án D chứa cụm từ cấm 'Tất cả đều đúng' (R08)"; câu không chứa cụm nào trong danh sách qua được.
  3. *Cho* GV nhập tham số ngoài miền (hệ số độ dài = 0, sai lệch thời gian theo mức = 150 %), *khi* lưu, *thì* hệ thống từ chối và nêu miền hợp lệ (vd "Hệ số độ dài phải trong khoảng 1,00–3,00").
  4. *Cho* thư viện mẫu, *khi* GV mở danh mục, *thì* mỗi mục có mô tả, tham số, phạm vi, phiên bản và ví dụ vi phạm; tối thiểu 13 mẫu: mẫu mã (regex), số phương án, không trùng phương án, cụm từ cấm, bảng nhiễu đủ dòng, độ dài phương án, thời gian theo mức (± %), đối xứng quan hệ, ngưỡng thống kê → trạng thái, đủ câu mỗi ô, tối thiểu theo giá trị, phủ danh mục, mục tồn tại trong cây mục; danh mục không có mục "độ giống câu dẫn".
- **Ghi chú:** Tách: plugin phân tích ngôn ngữ (phụ thuộc dữ kiện R09, từ phủ định R12, giải thích nhiều bước R13) chuyển sang US208; độc lập cục bộ câu chùm (R31) là tiêu chí của US137; độ giống câu dẫn (R20) dùng US143. Mẫu mới = bản phát hành phần mềm (dùng chung toàn trường), KHÔNG phải sửa code riêng cho một HP. R15 (MUC trỏ tới tệp giáo trình) được thay bằng "mục tồn tại trong cây mục của đề cương (US020)".

#### US116 — Nạp/xuất hồ sơ YAML/JSON (tiêu chí DBS201)
- **User story:** Là giảng viên, tôi muốn nạp và xuất toàn bộ hồ sơ cấu hình học phần dưới dạng tệp YAML/JSON, để chia sẻ, lưu phiên bản và đưa một hồ sơ nâng cao như DBS201 vào hệ thống mà không phải sửa code.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R2 · **Sprint:** 19
- **Nguồn:** DBS201 §5–§15 (toàn bộ đặc tả hồ sơ); ĐX
- **Phụ thuộc:** US028; US112; US113; US114; US115; US208
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp `ho-so-DBS201.yaml` mô tả: thang D/TB/K/RK + ánh xạ M1–M4; ánh xạ 29 trường (trường chuẩn hoặc thuộc tính mở rộng KHOI, CAP_NHAM, LOAI_DU_KIEN, DANG_CAU, CO_DU_KIEN suy ra); danh mục giá trị; mẫu mã `^(A|B1|B2)-C[1-5]-\d{3}$`; quy tắc R01–R21; quy tắc cấp đề R22–R29; câu chùm TẮT; lưới mục tiêu (§4, n = 3 đề gốc không trùng câu), *khi* GV nạp, *thì* hệ thống kiểm tra lược đồ, hiển thị bản xem trước "sẽ tạo: 1 thang, 5 thuộc tính, 4 danh mục, 21 quy tắc câu/ngân hàng, 8 quy tắc cấp đề (chuyển E06), 1 lưới mục tiêu" và chỉ áp dụng khi GV xác nhận — **không cần sửa code hay phát hành bản mới**.
  2. *Cho* hồ sơ DBS201 đã nạp và 4 câu mẫu §9 (`A-C1-001`, `A-C1-013`, `B1-C4-001`, `B2-C5-001`) được tạo bằng form hoặc bằng tệp JSON mẫu đi kèm lược đồ, *khi* soát, *thì* 0 lỗi Chặn; *khi* sửa `A-C1-001` thành DO_KHO = K, *thì* R02 báo Chặn; *khi* xóa khối Dữ kiện của `B1-C4-001`, *thì* R03 và R09 báo Chặn; *khi* khai `KHONG_CHUNG_VOI` một chiều, *thì* hệ thống tự đối xứng (R16 không còn lỗi).
  3. *Cho* tệp có lỗi (quy tắc tham chiếu plugin không tồn tại, trường chưa khai), *khi* nạp, *thì* hệ thống báo lỗi kèm dòng/cột ("dòng 142: plugin 'PHU_THUOC_DU_KIEN_V2' không tồn tại") và KHÔNG áp dụng phần nào (nguyên tử).
  4. *Cho* tệp chứa một quy tắc nới quy tắc khóa của lớp Trường, *khi* nạp, *thì* quy tắc đó bị từ chối kèm lý do và toàn bộ lần nạp dừng lại cho đến khi GV sửa tệp.
  5. *Cho* GV xuất hồ sơ hiện hành rồi nạp vào HP khác, *khi* nạp, *thì* cấu hình hiệu lực giống hệt (khứ hồi), trừ các tham chiếu riêng HP (chương, CLO, MA_ND) được liệt kê để GV ánh xạ; mỗi lần nạp tạo một phiên bản hồ sơ, xem lịch sử và khôi phục được phiên bản trước.
- **Ghi chú:** Lược đồ tệp hồ sơ được công bố (JSON Schema) kèm tệp mẫu DBS201, tệp mẫu "tối thiểu QĐ 180" và tệp JSON 4 câu mẫu §9. Đây là **tiêu chí nghiệm thu của E05**. Quy tắc cấp đề R22–R29, R33–R35 và ràng buộc ma trận §3 chỉ được lưu và chuyển cho E06 thực thi (US148, US054). Gỡ vòng phụ thuộc với US142: TC2 dùng câu mẫu tạo bằng form/JSON, không cần bộ nhập .md. Gỡ nghịch ưu tiên (Must → Should): phần nạp/xuất tham số của hồ sơ HP chỉ cần US028; các phần thang riêng, thuộc tính mở rộng, quy tắc biểu thức, mẫu và plugin (US112, US113, US114, US115, US208) là phụ thuộc tùy chọn — nạp trọn hồ sơ DBS201 (TC1–TC2) nghiệm thu khi các US đó đã có.

#### US145 — Xuất PL1, PL2, PL6, PL8
- **User story:** Là giảng viên, tôi muốn xuất PL1 (danh sách học phần đăng ký xây dựng NHCH), PL2 (bảng phân công biên soạn) và phiếu phản biện PL6/PL8 điền sẵn danh sách câu/đề ra Word, để hoàn thiện hồ sơ theo QĐ 180 khi các bước duyệt vẫn làm ngoài hệ thống.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 19
- **Nguồn:** QĐ180 Đ4.1b–c, PL1 (danh sách HP đăng ký xây dựng NHCH), PL2 (bảng phân công biên soạn), PL6 (phản biện đề), PL8 (phản biện từng câu TN)
- **Phụ thuộc:** US043; US204; US138 (tùy chọn); US150 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* HP DBS201 có ngân hàng TN mục đích Thi KTHP, *khi* GV xuất PL1 và PL2, *thì* PL1 điền sẵn tên HP, mã HP, số TC, hình thức thi và tháng hoàn thành (GV nhập khi xuất); PL2 điền sẵn từng GV biên soạn và dải câu/đề mỗi người ("từ câu … đến câu …", số câu; với ngân hàng đề TL "từ đề … đến đề …", số đề) lấy theo người soạn; ô ký và ô ý kiến Trưởng BM để trống.
  2. *Cho* GV chọn 100 câu, *khi* xuất PL8, *thì* mỗi câu là một bảng theo mẫu PL8 gồm mã câu, câu dẫn, 6 tiêu chí (hình thức trình bày; bám sát đề cương; chính xác khoa học; đáp án–biểu điểm–thời gian; đáp án đầy đủ; văn phong), mỗi tiêu chí có cột "Nhận xét" và "Đề nghị sửa", kèm ô "Mức độ khó" và "Kết luận" để trống cho người phản biện ghi tay; tùy chọn "điền kết quả phản biện điện tử" (US138) nếu có.
  3. *Cho* ngân hàng đề TL có Đề số 01–05 (US150), *khi* GV xuất PL6 cho "Đề số 03", *thì* phiếu phản biện đề điền sẵn tên HP, mã HP, "Đề số 03", hình thức thi, thời gian làm bài; các ô nhận xét theo tiêu chí và kết luận để trống.
  4. *Cho* 12 trong 100 câu chưa có kết quả phản biện điện tử, *khi* GV xuất PL8 với tùy chọn "điền kết quả phản biện điện tử", *thì* bảng của 12 câu đó để trống và cuối tệp ghi "12 câu chưa có phản biện điện tử".
- **Ghi chú:** Priority Must theo MoSCoW của tài liệu (hồ sơ bắt buộc theo QĐ 180 Đ4.1b–c), giữ R2. PL10 (đánh giá bộ câu TN) lập ở US209. PL12 (bàn giao) do khoa/bộ môn lập — xuất ở US213 cùng PL13. PL7/PL9 (nghiệm thu, Hội đồng khoa lập) và PL11 (bốc thăm, P. KT&ĐBCL lập) không xuất ở giai đoạn này, chỉ đính kèm bản scan (US146). Mẫu lấy từ thư viện mẫu xuất (US204).

#### US146 — Ghi nhận biên bản duyệt ngoài hệ thống cho câu, đề, ma trận
- **User story:** Là giảng viên, tôi muốn đính kèm biên bản phản biện/nghiệm thu/duyệt đã ký (bản scan PL6, PL7, PL9) và ghi nhận kết luận cho từng câu, đề hoặc ma trận, để trạng thái câu/đề phản ánh kết quả duyệt ngoài hệ thống và có minh chứng khi kiểm định.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 6
- **Nguồn:** QĐ180 Đ3.1c (mỗi đề được Trưởng BM ký duyệt), Đ4.1c–f (phản biện, thẩm định, Hội đồng KH&ĐT khoa nghiệm thu, Trưởng BM duyệt), PL6, PL7, PL9; ĐX (ghi nhận kết luận trên hệ thống)
- **Phụ thuộc:** US025; US034; US048 (tùy chọn); US062 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tạo bản ghi biên bản (loại: phản biện PL6/PL8 / nghiệm thu HĐ khoa PL7 (TL) hoặc PL9 (TN) / Trưởng BM duyệt; phạm vi: câu, đề hoặc ma trận; ngày; số biên bản; người/hội đồng ký; kết luận chung) kèm tệp PDF scan 8 MB, *khi* lưu, *thì* bản ghi và tệp xuất hiện ở mục "Hồ sơ minh chứng" của ngân hàng; tệp ngoài PDF/JPG/PNG hoặc > 20 MB bị từ chối.
  2. *Cho* GV nhập bảng kết luận từng câu (mã câu | Đạt / Cần sửa / Loại bỏ | ghi chú) cho 120 câu của biên bản PL9 số 12/BB, *khi* áp dụng, *thì* câu "Đạt" không còn lỗi Chặn → Đã duyệt, mang nhãn "Đã nghiệm thu — BB số 12/BB" (thay nhãn "Duyệt nội bộ — chưa nghiệm thu" nếu có); "Cần sửa" → Cần sửa kèm ghi chú; "Loại bỏ" → Loại bỏ; câu còn lỗi Chặn giữ nguyên trạng thái và được liệt kê; dòng có mã không tồn tại báo "Không tìm thấy mã", các dòng khác vẫn được áp dụng.
  3. *Cho* đề tự luận Đã chốt "Đề số 03" thuộc thành phần có cờ Thi KTHP, *khi* GV đính kèm PL7 đã ký và chọn kết luận "Đạt", *thì* đề mang nhãn "Đã nghiệm thu — BB số …"; *khi* GV chuyển một đề thuộc thi KTHP chưa có biên bản kết luận "Đạt" (PL7/PL9 hoặc Trưởng BM duyệt) sang "Đã phát hành" (US062), *thì* hệ thống từ chối "Đề thi KTHP chưa có biên bản nghiệm thu/duyệt (QĐ 180 Đ3.1c)"; ma trận Đã chốt được ghi nhận biên bản Trưởng BM duyệt thì mang nhãn "Đã duyệt ngoài hệ thống — BB số …" (US048).
  4. *Cho* biên bản đã được áp dụng, *khi* GV cố xóa, *thì* hệ thống không cho xóa, chỉ cho đánh dấu "thay thế bởi" một biên bản mới; thẻ câu/đề hiển thị liên kết tới biên bản đã duyệt nó.
- **Ghi chú:** Đây là cách giai đoạn này đáp ứng QĐ 180 Đ4.1c–f mà không làm luồng duyệt nhiều cấp trên phần mềm (E12). Xếp Must R1 để GV không tự duyệt câu thi KTHP mà không có minh chứng. Phần rà soát tổng thể 2 năm tách sang US212. Nhãn "Duyệt nội bộ — chưa nghiệm thu" do US035 gắn. Ghi nhận biên bản không vượt qua được lỗi Chặn (US040).

#### US147 — Nhắc hạn cập nhật, đóng băng, rà soát
- **User story:** Là giảng viên, tôi muốn được nhắc các mốc của ngân hàng (cập nhật đầu học kỳ, hạn đóng băng trước ngày thi KTHP, rà soát tổng thể 2 năm/lần), để không lỡ hạn theo QĐ 180.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** QĐ180 Đ3.1b (cập nhật đầu mỗi học kỳ trước khi giảng dạy), Đ4.2 (rà soát 2 năm/lần; chỉnh sửa xong trước thi ≥ 30 ngày)
- **Phụ thuộc:** US046; US212; US006; US012; US205
- **Tiêu chí chấp nhận:**
  1. *Cho* HK1 2026–2027 bắt đầu 07/09/2026 và GV có lớp HP DBS201 trong học kỳ đó, *khi* đến 24/08/2026 (14 ngày trước, cấu hình được), *thì* GV nhận thông báo trên trang chủ GV và email "Cập nhật NHCH DBS201 trước khi giảng dạy (QĐ 180 Đ3.1b)"; GV bấm "Đã rà soát cập nhật" thì ghi ngày và tắt nhắc.
  2. *Cho* lớp DBS201-01 khai ngày thi KTHP 20/12/2026 (US205) và đóng băng 30 ngày (hạn chót sửa 20/11/2026), *khi* đến 13/11 và 19/11/2026, *thì* GV nhận nhắc "Còn 7 ngày / 1 ngày trước khi đóng băng ngân hàng" kèm số câu đang Nháp/Cần sửa.
  3. *Cho* lần rà soát tổng thể gần nhất ghi ngày 15/09/2024 (US212), *khi* đến 16/08/2026 (30 ngày trước hạn 2 năm), *thì* GV nhận nhắc; sau 15/09/2026 ngân hàng hiển thị nhãn đỏ "Quá hạn rà soát tổng thể".
  4. *Cho* GV tắt email nhắc, *khi* đến mốc, *thì* thông báo vẫn hiện trên trang chủ GV (không tắt được nhắc trong ứng dụng).
- **Ghi chú:** Giữ Should vì US046 đã cưỡng chế hạn đóng băng; US này chỉ nhắc. Khoảng thời gian nhắc là tham số lớp Trường (US016). Mốc "3 tuần trước thi chọn/tạo đề" (QĐ180 Đ5) do US058 gắn cờ và hiện ở trang chủ GV (US206).

#### US208 — Plugin soát dựng sẵn R09, R12, R13
- **User story:** Là giảng viên, tôi muốn bật các plugin soát dựng sẵn cho câu phụ thuộc dữ kiện (R09), từ phủ định in hoa đậm (R12) và giải thích nhiều bước (R13) với điều kiện áp dụng theo thuộc tính của câu, để bắt các lỗi viết câu mà biểu thức điều kiện không diễn đạt được.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 18
- **Nguồn:** DBS201 §10 (R09 — xóa dữ kiện thì câu hết trả lời được; R12 — `DANG_CAU = PĐ` thì từ phủ định in hoa, in đậm; R13 — giải thích khối B ≥ 2 bước); HT (item-writing guidelines); ĐX (plugin dùng chung toàn trường)
- **Phụ thuộc:** US114; US115
- **Tiêu chí chấp nhận:**
  1. *Cho* GV bật plugin "Câu phụ thuộc dữ kiện" với điều kiện áp dụng `KHOI in ["B1","B2"]`, mức Chặn (≙ R09), *khi* soát câu B2 có dữ kiện `R(A, B, C, D)` nhưng câu dẫn "Dạng chuẩn 3NF là gì?" và phương án không nhắc ký hiệu nào của dữ kiện, không có chỉ từ trỏ về dữ kiện, *thì* báo Chặn "Câu không phụ thuộc dữ kiện (R09)"; câu mẫu `B2-C5-001` ("Lược đồ `R` đạt dạng chuẩn cao nhất…") qua được.
  2. *Cho* GV bật plugin "Từ phủ định in hoa đậm" với điều kiện `DANG_CAU = "PĐ"`, mức Chặn (≙ R12), *khi* soát câu có câu dẫn "Phát biểu nào sau đây không đúng về khóa chính?" (chữ "không" thường, không đậm), *thì* báo Chặn "Từ phủ định 'không' phải in hoa và in đậm (R12)"; câu viết "**KHÔNG**" qua được; danh sách từ phủ định (KHÔNG, NGOẠI TRỪ, SAI) là tham số.
  3. *Cho* GV bật plugin "Giải thích nhiều bước" với điều kiện `KHOI in ["B1","B2"]`, mức Chặn (≙ R13), *khi* soát câu B1 có GIAI_THICH chỉ một câu không đánh số, *thì* báo Chặn "Giải thích phải có ≥ 2 bước đánh số hoặc ngăn bằng ';' (R13)"; câu có "1) Tìm bao đóng…; 2) So sánh với khóa…" qua được.
  4. *Cho* GV đặt điều kiện áp dụng tham chiếu trường chưa khai (vd `KHOII`), *khi* lưu plugin, *thì* hệ thống báo "Trường 'KHOII' không tồn tại" và không bật plugin.
- **Ghi chú:** Tách từ US115. Plugin là bản phát hành phần mềm dùng chung toàn trường, không phải sửa code riêng cho một HP — phù hợp tiêu chí "không sửa code". Plugin R09 là phép thử gần đúng (proxy) nên GV tự chọn mức Chặn/Cảnh báo. Độc lập cục bộ (R31) thuộc US137; độ giống câu dẫn (R20) thuộc US143.

#### US209 — Lập PL10 đánh giá bộ câu trắc nghiệm
- **User story:** Là giảng viên, tôi muốn lập PL10 (đánh giá bộ câu hỏi trắc nghiệm) từ dữ liệu ngân hàng và từ 1–3 ma trận đã chốt, chọn nguồn thời gian "dự kiến" hoặc "thực nghiệm", để Hội đồng khoa có sẵn số liệu khi nghiệm thu ngân hàng trắc nghiệm.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 19
- **Nguồn:** QĐ180 Đ4.1e (Hội đồng khoa nghiệm thu), PL10 (số lượng và tỷ lệ theo mức; thời gian trả lời theo từng loại; đề nghị bổ sung theo phần nội dung; phương án đề 1–3); ĐX (nguồn thời gian "dự kiến", gợi ý bổ sung tự động)
- **Phụ thuộc:** US042; US048; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng TN mục đích Thi KTHP có 300 câu Đã duyệt, *khi* GV lập PL10 với nguồn thời gian "dự kiến", *thì* tệp có số câu và tỷ lệ % theo 4 mức M1–M4 (nhãn TN), và mục B gồm 4 dòng theo mức, mỗi dòng ghi thời gian trả lời ngắn nhất / dài nhất / trung bình (giây) tính từ THOI_GIAN của câu; đầu mục B ghi "Nguồn thời gian: dự kiến".
  2. *Cho* 2 ma trận Đã chốt của thành phần có cờ Thi KTHP (US048), *khi* GV chọn chúng làm phương án đề 1 và 2, *thì* mục D điền sẵn cho mỗi phương án: tổng thời gian làm bài (phút) và số câu theo 4 mức M1–M4; *khi* GV chọn ma trận thứ 4, *thì* từ chối "PL10 tối đa 3 phương án đề"; ma trận chưa Đã chốt không chọn được.
  3. *Cho* bảng tiến độ theo chương (US042) có chương 3 đạt 35/60 câu so với mục tiêu theo tỷ lệ số tiết, *khi* lập PL10, *thì* phần "đề nghị bổ sung theo phần nội dung" điền sẵn "Chương 3: bổ sung ≥ 25 câu", gợi ý chỉ gồm các chương có số câu Đã duyệt < mục tiêu theo tỷ lệ số tiết; GV sửa được trước khi xuất.
  4. *Cho* chưa có số liệu thời gian làm bài thực nghiệm, *khi* GV chọn nguồn "thực nghiệm", *thì* lựa chọn bị vô hiệu kèm chú thích "Chưa có số liệu thi thử — bổ sung ở US177"; *cho* 12 câu chưa khai THOI_GIAN, *thì* mục B dùng thời gian mặc định theo mức và ghi chú "12 câu dùng thời gian mặc định".
- **Ghi chú:** Nơi duy nhất lập PL10 (gộp phần PL10 trước đây của US145 và US177). US177 chỉ bổ sung số liệu thực nghiệm (p, thời gian thật, nguồn "thi thử do GV tổ chức" — VĐM09) vào PL10 đã lập. Mục D là "phương án đề thi" được PL13 tham chiếu (US213).

#### US212 — Ghi nhận rà soát tổng thể 2 năm
- **User story:** Là giảng viên, tôi muốn ghi nhận mỗi lần rà soát tổng thể ngân hàng (2 năm/lần) kèm biên bản và danh sách câu cần sửa/loại, để hệ thống tính hạn rà soát kế tiếp và có minh chứng theo QĐ 180 Đ4.2.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** QĐ180 Đ4.2 (rà soát tổng thể 2 năm/lần); ĐX (cách tính mốc khi chưa có lần rà soát)
- **Phụ thuộc:** US146
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng TN mục đích Thi KTHP của DBS201, *khi* GV tạo bản ghi "Rà soát tổng thể" ngày 15/09/2026 kèm biên bản PDF scan, *thì* ngày này được ghi làm mốc và ngân hàng hiển thị "Rà soát gần nhất: 15/09/2026 — hạn kế tiếp: 15/09/2028".
  2. *Cho* ngân hàng chưa có bản ghi rà soát tổng thể nào, *khi* xem thông tin ngân hàng, *thì* mốc tính từ ngày biên bản nghiệm thu đầu tiên (US146) hoặc, nếu chưa có, từ ngày tạo ngân hàng, kèm nhãn "Chưa rà soát tổng thể".
  3. *Cho* bản ghi rà soát kèm bảng kết luận 40 câu (mã câu | Giữ / Cần sửa / Loại bỏ), *khi* áp dụng, *thì* 40 câu được xử lý như bảng kết luận của US146 và bản ghi rà soát hiển thị thống kê "Giữ 30 · Cần sửa 7 · Loại bỏ 3".
  4. *Cho* bản ghi rà soát đã lưu, *khi* GV cố sửa ngày rà soát, *thì* hệ thống chỉ cho tạo bản ghi thay thế kèm lý do ≥ 10 ký tự; mốc tính theo bản ghi mới nhất còn hiệu lực.
- **Ghi chú:** Tách từ US146. Nhắc hạn rà soát ở US147.

#### US213 — Xuất PL12 và PL13
- **User story:** Là giảng viên, tôi muốn xuất PL12 (dòng bàn giao học phần kèm danh mục hồ sơ đã có trên hệ thống) và PL13 (phương án đề thi cho các lớp học phần trong học kỳ), để bộ môn ký và gửi P. KT&ĐBCL.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 24
- **Nguồn:** QĐ180 Đ4.1g (nộp bản cứng + biên bản bàn giao), PL12 (HP, mã, số TC, bản in / dữ liệu đã nhập hệ thống / hồ sơ phản biện và nghiệm thu, số đề), PL13 (lớp HP, hình thức thi, phương án đề, thời gian làm bài); ĐX (điền sẵn từ dữ liệu hệ thống)
- **Phụ thuộc:** US146; US209; US150; US205; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* 2 lớp HP DBS201-01, DBS201-02 có thành phần cờ Thi KTHP hình thức TN, đã khai lịch thi (US205) và dùng phương án 2 của PL10 mục D (US209) với thời gian 60 phút, *khi* xuất PL13, *thì* tệp có 2 dòng, mỗi dòng: lớp HP, "Trắc nghiệm", "2", "60 phút".
  2. *Cho* ngân hàng TL của HP có đủ biên bản phản biện và nghiệm thu (US146) và 15 đề Đã chốt trong ngân hàng đề (US150), *khi* xuất PL12, *thì* dòng của HP ghi tên HP, mã HP, số TC, cột Nội dung đánh dấu đủ 3 mục ("bản in", "dữ liệu đã nhập hệ thống", "hồ sơ phản biện và nghiệm thu") và cột Số đề thi = 15; với ngân hàng TN, cột này lấy số câu Đã duyệt.
  3. *Cho* HP chưa có biên bản nghiệm thu nào, *khi* xuất PL12, *thì* mục "hồ sơ phản biện và nghiệm thu" để trống, hệ thống cảnh báo "Chưa có biên bản nghiệm thu (US146)" nhưng vẫn cho xuất.
- **Ghi chú:** PL12 và PL13 do khoa/bộ môn lập (QĐ 180 Đ4.1g); hệ thống chỉ điền sẵn dữ liệu, ký tay ngoài hệ thống. Nhiều HP của cùng GV có thể gộp vào một PL12. Mẫu lấy từ thư viện mẫu xuất (US204).

### A.6. E06 — Ma trận đề và sinh đề

#### US041 — Tạo ma trận đề nhiều chiều
- **User story:** Là giảng viên, tôi muốn tạo ma trận đề cho một thành phần đánh giá bằng cách chọn các chiều (CLO, chương, độ khó, Bloom, loại câu, thuộc tính mở rộng như KHOI) và khai số câu, điểm cho từng ô để đề nào sinh ra cũng bám đúng cấu trúc và CĐR của đề cương.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 4
- **Nguồn:** DBS201 §3.1–3.2; VKU; TN2.0; caira; HT (blueprint Bloom); ĐX (chiều thuộc tính mở rộng)
- **Phụ thuộc:** US019; US020; US021; US028; US029; US112 (tùy chọn); US113 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* thành phần đánh giá "Thi cuối kỳ" (TN, có cờ Thi KTHP) của HP có CLO1–CLO4 và 5 chương, *khi* GV tạo ma trận, chọn chiều chính "Chương × Độ khó" và bộ lọc chung "Loại câu = TN một đáp án", *thì* hệ thống hiển thị lưới 5 hàng × 4 cột (M1–M4, hoặc theo thang độ khó riêng của hồ sơ HP), mỗi ô có hai trường "Số câu" và "Điểm/câu", dòng tổng và cột tổng tự cập nhật khi nhập.
  2. [Từ R2] *Cho* hồ sơ HP có thuộc tính mở rộng KHOI (US113; giá trị A/B1/B2, mỗi giá trị gắn một CLO), *khi* GV chọn chiều chính "KHOI × Độ khó" và thêm lưới biên "KHOI × Chương", *thì* hệ thống hiển thị CLO suy ra trên nhãn hàng (A → CLO2, B1/B2 → CLO3), và lưới biên được lưu như ràng buộc tổng theo hàng/cột, không sinh thêm ô.
  3. *Cho* GV nhập 20 câu, 0,2 điểm/câu vào ô "C1 × M1", *khi* lưu, *thì* ô hiển thị tổng điểm ô 4,0; *nếu* GV nhập số câu âm, số câu lẻ thập phân, hoặc điểm/câu không là bội của bước điểm cấu hình (mặc định 0,01), *thì* ô báo lỗi đỏ và ma trận không lưu được.
  4. *Cho* GV chọn thêm chiều chính thứ 4, *khi* xác nhận, *thì* hệ thống từ chối với thông báo "Ma trận chính tối đa 3 chiều; chiều còn lại hãy khai dạng lưới biên hoặc bộ lọc".
- **Ghi chú:** Ba loại khai báo: *ô* (tổ hợp giá trị chiều chính → số câu, điểm/câu), *lưới biên* (tổng theo cặp chiều khác, vd Khối × Chương §3.2 DBS201), *bộ lọc chung* (loại câu, ngân hàng nguồn, trạng thái). Điểm có thể khai theo ô hoặc khai theo trọng số CLO/khối rồi chia đều cho các câu. Thang tổng lấy từ thành phần đánh giá (10; TN thi KTHP có thể 100 rồi quy đổi — QĐ 180 Đ3.2b, quy đổi thuộc E10).

#### US047 — Kiểm tra ma trận theo QĐ 180 và hồ sơ HP
- **User story:** Là giảng viên, tôi muốn hệ thống kiểm tra ma trận theo QĐ 180 và hồ sơ HP (số câu, tổng điểm, cơ cấu độ khó so với cấu trúc đề của bộ môn, độ phủ CLO) để phát hiện sai cấu trúc trước khi sinh đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** QĐ180 Đ3.2b, Đ5 (30–50 câu; đề theo cấu trúc bộ môn); DBS201 §3.1; ĐX (so sánh cơ cấu độ khó với cấu trúc đề do bộ môn quy định — QĐ180 Đ5)
- **Phụ thuộc:** US041; US027; US028; US112 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* thành phần đánh giá có cờ Thi KTHP (US021), hình thức trắc nghiệm, *khi* ma trận có tổng 28 câu, *thì* hệ thống báo mức **Chặn** "Đề TN thi KTHP phải có 30–50 câu (QĐ 180 Đ5)" và nút "Chốt ma trận" bị vô hiệu.
  2. *Cho* thành phần có cờ Thi KTHP và hồ sơ HP khai "cấu trúc đề của bộ môn" với cơ cấu độ khó 30/40/20/10 (US028), *khi* ma trận có cơ cấu 40/30/20/10 (sau ánh xạ nếu dùng thang riêng), *thì* hệ thống hiện **Cảnh báo** "Cơ cấu độ khó khác cấu trúc bộ môn: M1 40% so với 30%; M2 30% so với 40%" kèm ô lý do bắt buộc; lý do được lưu và in vào bản GV (US060); *cho* hồ sơ HP không khai cấu trúc đề, *thì* chỉ hiện thông tin so sánh với cơ cấu ngân hàng ~25/35/25/15, không cảnh báo, không chặn.
  3. *Cho* thang điểm của thành phần là 10, *khi* tổng điểm ma trận là 9,8, *thì* báo **Chặn** "Tổng điểm 9,8 ≠ 10".
  4. *Cho* thành phần đánh giá khai đo CLO2 và CLO3 (US021), *khi* ma trận không có ô nào gắn CLO3, *thì* báo **Chặn** "CLO3 của thành phần đánh giá chưa được đo"; *khi* có ô gắn CLO4 không thuộc thành phần, *thì* báo **Cảnh báo**.
  5. *Cho* thành phần không có cờ Thi KTHP (vd "Kiểm tra TN giữa kỳ (thành phần 4)"), *khi* kiểm tra, *thì* quy tắc riêng của thi KTHP (30–50 câu) chỉ hiển thị dạng thông tin, không Chặn; quy tắc tổng điểm, độ phủ CLO và so sánh với cấu trúc đề của bộ môn (nếu hồ sơ khai cho thành phần này) vẫn áp dụng.
- **Ghi chú:** Mức và dung sai lấy từ hồ sơ Trường → HP (US027, US028). Cơ cấu 25/35/25/15 là cơ cấu của **ngân hàng** (QĐ 180 Đ3.2b — soát ở US027, US042), không áp làm mức Chặn cho đề; cơ cấu của đề do bộ môn quy định (Đ5). Không dùng mức "Chặn — cho phép ngoại lệ" (VĐM03). tiêu chí trước đây (tỷ lệ riêng kèm lý do) đã gộp vào TC2.

#### US048 — Phiên bản và sao chép ma trận
- **User story:** Là giảng viên, tôi muốn ma trận có phiên bản, trạng thái và sao chép được sang kỳ sau để sửa ma trận không làm hỏng các đề đã sinh.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 9
- **Nguồn:** caira (trạng thái + version); BM:Moodle (versioning); ĐX
- **Phụ thuộc:** US041
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận v1 ở trạng thái "Đã chốt" và đã có đề sinh từ v1, *khi* GV sửa số câu của một ô, *thì* hệ thống tạo v2 ở trạng thái "Nháp", v1 giữ nguyên và các đề cũ vẫn trỏ tới v1.
  2. *Cho* ma trận ở trạng thái "Khóa" (đã có đề phát hành), *khi* GV mở chế độ sửa, *thì* hệ thống không cho sửa và đưa nút "Tạo phiên bản mới".
  3. *Cho* ma trận có v1 và v2, *khi* GV chọn "So sánh phiên bản", *thì* các ô khác nhau được tô màu kèm giá trị cũ → mới, và danh sách ràng buộc thêm/bớt/đổi mức được liệt kê.
  4. *Cho* ma trận của HP kỳ 2025.2, *khi* GV "Sao chép sang" thành phần đánh giá kỳ 2026.1, *thì* ma trận mới ở trạng thái Nháp; giá trị chiều không còn tồn tại trong đề cương mới (vd CLO đổi mã, chương bị gộp) được tô đỏ để GV ánh xạ lại trước khi chốt.
- **Ghi chú:** Trạng thái: Nháp → Đã chốt (qua US047 không còn Chặn) → Khóa (tự động khi có đề phát hành). GV có thể ghi nhận "Đã duyệt ngoài hệ thống" + đính kèm biên bản Trưởng BM duyệt ma trận qua US146 (không có luồng duyệt trên phần mềm — E12). Ánh xạ trạng thái exam-core (NHAP/CHO_DUYET/DA_DUYET/TU_CHOI/KHOA) để tích hợp sau — E12.

#### US049 — Ràng buộc cơ bản cấp đề
- **User story:** Là giảng viên, tôi muốn khai các ràng buộc cơ bản cấp đề (ngân sách thời gian, cân bằng vị trí đáp án, loại câu đã dùng k kỳ gần nhất, KHONG_CHUNG_VOI) để đề sinh ra làm kịp giờ và không lộ, không lặp.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 5
- **Nguồn:** DBS201 §3.3, §6.7 (#8), §10.3 (R23, R25, R27, R29), §13 (bước 2, 4, 6, 7); ĐX (cân bằng vị trí đáp án 20–30%, loại câu dùng k kỳ gần nhất)
- **Phụ thuộc:** US041; US029; US062 (tùy chọn); US140 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận đề 60 phút với ràng buộc "Σ thời gian ≤ 3.600 s", *khi* bộ sinh đề chọn được tổ hợp 3.825 s, *thì* hệ thống thay câu nặng bằng câu nhẹ hơn **cùng ô** cho tới khi ≤ 3.600 s; *nếu* không thể, *thì* báo "Vượt ngân sách thời gian 225 s — các ô không còn câu nhẹ hơn: …".
  2. *Cho* có câu không khai THOI_GIAN, *khi* tính ngân sách, *thì* hệ thống dùng thời gian mặc định theo mức độ của hồ sơ HP (vd M1 45 s, M2 75 s, M3 105 s, M4 150 s) và ghi chú "x câu dùng thời gian mặc định".
  3. *Cho* ràng buộc "câu đã dùng trong 2 kỳ gần nhất" đặt chế độ "Loại khỏi nguồn rút", *khi* sinh đề cho kỳ 2026.1, *thì* không câu nào có KY_DA_DUNG chứa 2025.1 hoặc 2025.2 được chọn; *nếu* đặt chế độ "Ưu tiên câu chưa dùng", *thì* câu đã dùng chỉ được chọn khi ô hết câu khác và được đánh dấu trong báo cáo sinh đề.
  4. *Cho* ràng buộc cân bằng vị trí đáp án 20–30%, *khi* mã đề 50 câu TN một đáp án 4 phương án được tạo, *thì* mỗi chữ cái A/B/C/D là đáp án của 10–15 câu (thực hiện ở US055).
  5. [Từ R2] *Cho* GV mở danh sách ràng buộc của ngân hàng đã có quan hệ "không chung đề" (US140), *khi* cố tắt "KHONG_CHUNG_VOI", *thì* hệ thống không cho tắt (ràng buộc cố định mức Chặn).
- **Ghi chú:** Giá trị k (số kỳ gần nhất), hệ số ngân sách (mặc định 100% thời lượng), khoảng tỷ lệ vị trí đáp án đều cấu hình trong hồ sơ (US028). "Kỳ gần nhất" tính theo danh mục học kỳ do QT khai (US006). KY_DA_DUNG do US062 ghi — khai là phụ thuộc tùy chọn để tránh vòng US049 → US062 → US054 → US049.

#### US050 — Kiểm tra khả thi và số đề tối đa
- **User story:** Là giảng viên, tôi muốn kiểm tra khả thi ma trận với ngân hàng hiện có để biết ô nào thiếu câu và sinh được tối đa bao nhiêu đề gốc không trùng câu.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 6
- **Nguồn:** DBS201 §4, §12; QĐ180 Đ5; HT (ATA)
- **Phụ thuộc:** US041; US049; US035
- **Tiêu chí chấp nhận:**
  1. *Cho* ô "C4 × M4" cần 4 câu/đề và ngân hàng có 10 câu khả dụng (Đã duyệt, sau khi loại câu dùng 2 kỳ gần nhất), *khi* GV bấm "Kiểm tra khả thi" với mục tiêu 3 đề gốc không trùng câu, *thì* ô hiện "10/12 — thiếu 2" màu đỏ và kết luận "Số đề gốc không trùng câu tối đa: 2 (giới hạn bởi ô C4 × M4)".
  2. *Cho* mọi ô đủ câu, *khi* kiểm tra, *thì* hiển thị "Khả thi — tối đa n đề gốc không trùng câu", với n = min theo mọi ô ⌊số câu khả dụng / số câu cần⌋, có xét cả lưới biên.
  3. *Cho* ô đang thiếu câu, *khi* GV bấm vào ô, *thì* mở danh sách câu của NHCH lọc đúng điều kiện ô, tách hai nhóm "khả dụng" và "chưa khả dụng (Nháp/Chờ phản biện/Cần sửa)" kèm số lượng.
- **Ghi chú:** Khác bảng tiến độ lấp ngân hàng của US042 (so với định mức chung): ở đây tính theo **một ma trận cụ thể** và các ràng buộc loại trừ tại thời điểm sinh đề. Từ R2, n còn xét ràng buộc đủ giá trị bắt buộc (US148). Câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" không được tính là khả dụng cho ma trận của thành phần có cờ Thi KTHP (US035).

#### US051 — Sinh một đề tự động theo ma trận (có seed)
- **User story:** Là giảng viên, tôi muốn sinh tự động một đề theo ma trận với seed ngẫu nhiên để có đề đúng cấu trúc trong vài giây và tái lập được khi cần giải trình.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R1 · **Sprint:** 6
- **Nguồn:** QĐ180 Đ3.2a ("phần mềm chọn ngẫu nhiên"), Đ5 (lấy đề ngẫu nhiên trong khoảng thời gian xác định); DBS201 §13; TN2.0 (tạo đề theo cấu trúc); HT (ATA — van der Linden 2005); ĐX (seed)
- **Phụ thuộc:** US047; US049; US050; US016; US205 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận 50 câu ở trạng thái Đã chốt và khả thi, *khi* GV bấm "Sinh đề" không nhập seed, *thì* trong ≤ 5 giây hệ thống tạo đề đúng số câu mỗi ô, thỏa mọi ràng buộc Chặn, và lưu kèm: seed, phiên bản ma trận, phiên bản thuật toán, phiên bản từng câu, người sinh, thời điểm.
  2. *Cho* cùng seed, cùng phiên bản ma trận và tập câu khả dụng không đổi, *khi* GV sinh lại, *thì* đề thu được trùng 100% (cùng câu, cùng thứ tự); *nếu* tập câu khả dụng đã thay đổi, *thì* hệ thống cảnh báo "Nguồn câu đã thay đổi từ lần sinh trước — kết quả có thể khác".
  3. *Cho* ma trận không khả thi (ô thiếu câu, hoặc ràng buộc Chặn không thỏa sau số lần thử tối đa), *khi* sinh đề, *thì* hệ thống không tạo đề, liệt kê ô/ràng buộc gây thất bại và gợi ý (bổ sung câu cho ô…, chuyển ràng buộc … sang chế độ ưu tiên, giảm số câu ô…).
  4. *Cho* ngân hàng có câu ở trạng thái Nháp, Chờ phản biện, Cần sửa, Tạm khóa hoặc Loại bỏ, *khi* sinh đề, *thì* không câu nào thuộc các trạng thái này được chọn; *cho* ma trận của thành phần có cờ Thi KTHP, *thì* câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" (US035) cũng bị Chặn khỏi nguồn rút và báo cáo sinh đề ghi số câu bị loại vì lý do này.
  5. *Cho* đề sinh xong, *thì* đề ở trạng thái Nháp và có báo cáo tóm tắt: số câu theo ô, tổng thời gian, các ràng buộc Cảnh báo chưa thỏa.
  6. *Cho* QT bật cửa sổ sinh/xuất đề thi KTHP "từ T − 21 đến T − 1 ngày thi" (US016) và lớp DBS201-01 có ngày thi KTHP T = 20/12/2026 (US205), *khi* GV sinh đề cho ma trận của thành phần có cờ Thi KTHP ngày 25/11/2026, *thì* hệ thống chặn "QĐ 180 Đ5: chỉ sinh đề thi KTHP trong khoảng 29/11/2026–19/12/2026" và ghi nhật ký lần bị chặn; sinh ngày 01/12/2026 thì được; *cho* cửa sổ tắt (mặc định) hoặc đề không thuộc thi KTHP, *thì* không giới hạn thời gian.
- **Ghi chú:** Cửa sổ sinh/xuất đề thi KTHP là tham số lớp Trường, mặc định tắt — VĐM33.

#### US052 — Sinh nhiều đề với tỷ lệ không trùng
- **User story:** Là giảng viên, tôi muốn sinh nhiều đề cùng lúc với tỷ lệ không trùng tối thiểu giữa từng cặp đề để có đề chính thức, đề dự bị và ngân hàng đề mà vẫn kiểm soát lặp câu.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** TN2.0 (nhiều đề theo cấu trúc, tỷ lệ không trùng); QĐ180 Đ3.2a, Đ4.1h (2 đề giấy thay thế khi chưa dùng được phần mềm), Đ5; DBS201 §4
- **Phụ thuộc:** US051
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận 40 câu khả thi cho 4 đề gốc không trùng câu, *khi* GV yêu cầu sinh 4 đề với tỷ lệ không trùng tối thiểu 100%, *thì* 4 đề không có câu chung nào.
  2. *Cho* yêu cầu 6 đề 40 câu với tỷ lệ không trùng tối thiểu 70%, *khi* sinh, *thì* mọi cặp đề có ≤ 12 câu chung, và hệ thống hiển thị ma trận 6 × 6 số câu chung từng cặp.
  3. *Cho* yêu cầu không khả thi, *khi* sinh, *thì* hệ thống báo "Với tỷ lệ 70% chỉ sinh được tối đa 4 đề" và "Với 6 đề, tỷ lệ không trùng cao nhất đạt được là 55%", để GV chọn phương án hoặc hủy; không tạo đề nào nếu GV hủy.
  4. *Cho* lô đề đã sinh, *thì* mỗi đề lưu seed riêng suy ra từ seed của lô, sinh lại từ seed lô cho ra cùng lô đề.
- **Ghi chú:** Hai đề giấy thay thế khi chưa dùng được phần mềm (QĐ 180 Đ4.1h) = lô 2 đề không trùng câu, xuất in ở US059. "n mã đề" theo nghĩa DBS201 = n đề gốc không trùng câu sinh bằng US này (VĐM07). Lô đề TL cho ngân hàng đề: US214.

#### US053 — Lập đề thủ công đối chiếu ma trận
- **User story:** Là giảng viên, tôi muốn lập đề thủ công bằng cách chọn câu từ ngân hàng với lưới ma trận đối chiếu trực tiếp để chủ động chọn câu mà vẫn biết đề đã khớp ma trận chưa.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** TN2.0 (tạo đề thủ công); VKU (bảng mã đề – tiêu chí – mã câu)
- **Phụ thuộc:** US041; US036; US140 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận Đã chốt, *khi* GV mở trình lập đề thủ công, *thì* màn hình có danh sách câu khả dụng với bộ lọc (chương, CLO, độ khó M1–M4, Bloom, loại câu, kỳ đã dùng, từ khóa; MA_ND từ R2) và lưới ma trận hiển thị "đã chọn/cần" từng ô.
  2. *Cho* ô "C2 × M2" cần 5 câu, *khi* GV thêm câu thứ 6 vào ô này, *thì* ô chuyển màu cam "thừa 1" và thanh trạng thái báo "Đề chưa khớp ma trận".
  3. [Từ R2] *Cho* câu X đã có trong đề, *khi* GV thêm câu Y có quan hệ KHONG_CHUNG_VOI với X (US140), *thì* hệ thống không thêm và báo "Y không được chung đề với X".
  4. *Cho* GV đã chọn tay một phần câu, *khi* bấm "Lấp đầy tự động", *thì* hệ thống rút ngẫu nhiên (có seed) cho các ô còn thiếu, giữ nguyên câu đã chọn tay.
  5. *Cho* đề đã đủ câu, *khi* GV kéo thả đổi thứ tự câu hoặc chia đề thành Phần I/Phần II, *thì* thứ tự và phần được lưu.
  6. *Cho* đề thuộc thành phần có cờ Thi KTHP, *khi* GV thêm câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" (US035), *thì* hệ thống Chặn "Câu chưa nghiệm thu — không dùng cho đề thi KTHP" và không thêm câu; với đề không thuộc thi KTHP thì thêm được.

#### US054 — Soát đề trước khi chốt
- **User story:** Là giảng viên, tôi muốn chạy bộ soát đề (quy tắc QĐ 180 và R22–R29 kiểu DBS201) trước khi chốt để không phát hành đề sai cấu trúc.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** DBS201 §10.3 (R22–R29), §14.9 (R33–R35); QĐ180 Đ3.1d, Đ3.2a, Đ3.2b, Đ5
- **Phụ thuộc:** US049; US027; US028
- **Tiêu chí chấp nhận:**
  1. *Cho* đề Nháp đã có mã đề, *khi* GV bấm "Soát đề", *thì* hệ thống chạy mọi quy tắc cấp đề của hồ sơ (với đề thuộc thành phần có cờ Thi KTHP: 30–50 câu TN và ≥ 2 mã đề; với mọi đề: mỗi câu TN ≥ 4 phương án và đúng 1 đáp án khi hình thức chỉ cho phép một đáp án, tổng điểm = thang, khớp ma trận) trên đề gốc **và từng mã đề**, rồi trả báo cáo: mã quy tắc, mức, mã đề/câu liên quan, gợi ý sửa.
  2. *Cho* báo cáo có ≥1 vi phạm Chặn, *khi* GV bấm "Chốt đề", *thì* hệ thống từ chối và dẫn tới vi phạm đầu tiên.
  3. *Cho* báo cáo chỉ còn Cảnh báo, *khi* GV chốt, *thì* hệ thống yêu cầu nhập lý do (từng cảnh báo hoặc lý do chung ≥ 10 ký tự), lưu vào đề và in vào bản GV.
  4. *Cho* một câu trong đề đã chuyển sang Tạm khóa/Loại bỏ sau khi sinh đề, *khi* soát, *thì* báo Chặn "Câu A-C2-014 không còn ở trạng thái được dùng"; *cho* đề thuộc thi KTHP chứa câu mang nhãn "Duyệt nội bộ — chưa nghiệm thu" (US035), *thì* cũng báo Chặn.
  5. *Cho* đề tự luận, *khi* soát, *thì* kiểm: ≥2 câu, mỗi câu ≥2 ý, mỗi ý ≥ 0,1 điểm và là bội 0,1, tổng 10, mọi ý có đáp án; với đề thuộc thi KTHP còn kiểm thời lượng khớp số TC (2 TC → 60 phút, ≥ 3 TC → 90 phút).
  6. [Từ R2] *Cho* hồ sơ DBS201 đã nạp (US116, US148), *khi* soát đề, *thì* hệ thống chạy thêm R22–R29 và R33–R35 (khi bật câu chùm) với đúng mức Chặn/Cảnh báo của hồ sơ.

#### US055 — Sinh mã đề (trộn câu và phương án)
- **User story:** Là giảng viên, tôi muốn sinh ≥2 mã đề bằng cách trộn câu trong từng phần/khối và trộn phương án (trừ câu không đảo phương án) kèm đáp án theo mã để chống chép bài mà vẫn chấm đúng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R1 · **Sprint:** 6
- **Nguồn:** QĐ180 Đ5 (≥ 2 mã đề; trộn câu + phương án; đáp án theo mã đề); DBS201 §6.7 (#8), §13 (bước 6, 8), §14.9 (R34); TN2.0; KTest; BM:McMIX, Azota; ĐX (cân bằng vị trí đáp án 20–30%)
- **Phụ thuộc:** US051; US053 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* đề gốc TN thuộc thành phần có cờ Thi KTHP (US021), *khi* GV yêu cầu 4 mã đề bắt đầu từ 101, *thì* hệ thống tạo mã 101–104, không có hai mã đề trùng hoàn toàn thứ tự câu và phương án; *nếu* GV nhập 1 mã đề, *thì* báo Chặn "Thi KTHP trắc nghiệm cần ≥2 mã đề (QĐ 180 Đ5)"; đề không thuộc thi KTHP chỉ Cảnh báo (ĐX).
  2. *Cho* đề chia Phần I → Phần II, *khi* trộn, *thì* thứ tự câu chỉ đổi **bên trong** mỗi phần, thứ tự phần giữ nguyên.
  3. *Cho* câu có cờ "không đảo phương án" (US030), *khi* trộn, *thì* thứ tự phương án của câu đó giữ nguyên; các câu còn lại được hoán vị phương án sao cho mỗi chữ cái A/B/C/D chiếm 20–30% số câu TN một đáp án của **từng** mã đề; *nếu* không đạt do quá nhiều câu không đảo phương án, *thì* báo Cảnh báo kèm tỷ lệ thực tế.
  4. *Cho* câu đúng/sai nhiều ý (US031), *khi* trộn, *thì* thứ tự các ý giữ nguyên (mặc định, cấu hình được) và câu chỉ đổi vị trí trong phần của nó.
  5. *Cho* các mã đề đã sinh, *thì* hệ thống lưu ánh xạ (mã đề, vị trí câu) ↔ (MA_CAU, phiên bản câu, hoán vị phương án) và đáp án đúng theo từng mã; sinh lại với cùng seed cho cùng kết quả.
  6. [Từ R2] *Cho* đề chia khối A → B1 → B2 (thuộc tính KHOI — US113) và có câu chùm (US137), *khi* trộn, *thì* thứ tự câu chỉ đổi bên trong mỗi khối; câu chùm luôn in liền, chỉ trộn vị trí giữa các chùm/câu lẻ và (tùy chọn) thứ tự bên trong chùm.
- **Ghi chú:** Câu ghép cặp và sắp thứ tự (US185, R3) được trộn phần tử khi có. "Mã đề" ở US này là hoán vị của một đề gốc (VĐM07).

#### US056 — Bảng "đề đáp ứng CLO" 7 cột
- **User story:** Là giảng viên, tôi muốn hệ thống tự sinh bảng "đề đáp ứng CLO" 7 cột để chứng minh đề đo đúng CLO/PLO khi kiểm định mà không phải lập tay.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** VKU (bảng Yêu cầu của đề thi đáp ứng CLO); TT04/2025 (TC 4.5); ĐX
- **Phụ thuộc:** US051; US053 (tùy chọn); US099 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* một đề đã có câu, *khi* GV mở tab "Đáp ứng CLO", *thì* hệ thống sinh bảng 7 cột: Ký hiệu CLO · Nội dung CLO · Hình thức (TN/TL/VĐ) · Trọng số CLO (%) = Σ điểm câu gắn CLO ÷ tổng điểm đề · Câu hỏi số · Điểm tối đa · Đánh dấu "lấy dữ liệu đo PLO".
  2. *Cho* CLO2 liên kết PLO3 trong đề cương (US099), *khi* bảng được sinh, *thì* cột "Đo PLO" của CLO2 mặc định được đánh dấu; GV đổi được và thay đổi được lưu.
  3. *Cho* trọng số CLO3 trong đề là 30% trong khi thành phần đánh giá khai CLO3 40%, *khi* sinh bảng, *thì* hiện Cảnh báo "CLO3 lệch 10 điểm % so với đề cương" (ngưỡng mặc định 5 điểm %).
  4. *Cho* đề có nhiều mã đề, *thì* cột "Câu hỏi số" theo đề gốc ở màn hình chính, và bản GV của từng mã đề in cột này theo số câu của mã đó; bảng tự cập nhật khi thay câu.
  5. *Cho* xuất bản SV (US059), *thì* bảng này không xuất hiện.

#### US057 — Đề tự luận theo QĐ 180
- **User story:** Là giảng viên, tôi muốn tạo đề tự luận có ≥2 câu, ý–điểm tổng 10, thời lượng theo số tín chỉ và chế độ tài liệu để đề TL đúng QĐ 180 ngay từ đầu.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** QĐ180 Đ3.2a, PL3, PL4
- **Phụ thuộc:** US041; US032
- **Tiêu chí chấp nhận:**
  1. *Cho* thành phần có cờ Thi KTHP (US021) của HP 2 TC, *khi* GV tạo đề TL, *thì* thời lượng mặc định 60 phút; HP ≥3 TC mặc định 90 phút; GV đổi khác mặc định thì phải nhập lý do (Cảnh báo, in vào bản GV); đề của thành phần không có cờ Thi KTHP không áp mặc định này.
  2. *Cho* ma trận TL "Câu 1: Chương 1–2, mức Dễ/Trung bình (M1/M2), 4 điểm; Câu 2: Chương 3–5, mức Tương đối khó/Khó (M3/M4), 6 điểm", *khi* GV bấm "Sinh đề", *thì* hệ thống chọn ngẫu nhiên (có seed) mỗi vị trí một câu thỏa tiêu chí; vị trí không có câu thỏa → báo tên vị trí và tiêu chí thiếu.
  3. *Cho* đề TL, *khi* GV chỉnh điểm ý, *thì* hệ thống kiểm: mỗi ý ≥ 0,1 và là bội 0,1; mỗi câu ≥2 ý; tổng đề = 10; điểm câu trong đề khác điểm gốc của câu → cho phép nhưng ghi chú "điểm điều chỉnh" trong bản GV.
  4. *Cho* GV chưa chọn chế độ tài liệu, *khi* chốt đề, *thì* Chặn "Chọn Được/Không được sử dụng tài liệu"; lựa chọn được in trên bản SV.
- **Ghi chú:** "Tiêu chí của bộ môn" để chọn ngẫu nhiên do GV khai vào ma trận TL (có thể đính kèm văn bản bộ môn); luồng bộ môn duyệt tiêu chí thuộc E12. Thời lượng cho HP 1 TC và ≥ 4 TC — VĐM04. Đề TL đã chốt được lưu vào ngân hàng đề ở US150.

#### US058 — Đề chính thức và đề dự bị
- **User story:** Là giảng viên, tôi muốn chọn 1 đề chính thức và 1 đề dự bị cho mỗi lớp HP (hoặc nhóm lớp thi cùng giờ) của bài kiểm tra do tôi tự tổ chức, và ghi nhận kết quả chọn đề của P. KT&ĐBCL đối với thi KTHP, để có phương án thay thế khi sự cố và đúng QĐ 180 Đ5.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** QĐ180 Đ5 (1 đề chính thức + 1 đề dự bị cho mỗi lớp HP/nhóm lớp thi cùng giờ; 3 tuần trước thi P. KT&ĐBCL chọn/tạo đề, lập PL11; P. KT&ĐBCL nhân bản, bảo mật đề)
- **Phụ thuộc:** US052; US057; US012; US205
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra do GV tự tổ chức (thành phần không có cờ Thi KTHP) có ≥ 2 đề Đã chốt cùng ma trận, *khi* GV chọn nhóm lớp thi cùng giờ và bấm "Chọn ngẫu nhiên", *thì* hệ thống gán 1 đề chính thức và 1 đề dự bị khác nhau (ưu tiên không trùng câu), ghi nhật ký seed, thời điểm, người thực hiện.
  2. *Cho* bài kiểm tra do GV tự tổ chức và đề đã là đề chính thức của lớp thi lúc 7h30 ngày 10/01/2027, *khi* GV gán đề này cho lớp khác thi ở ca khác, *thì* hệ thống cảnh báo "Đề đã dùng cho lớp … thi lúc … — nguy cơ lộ đề" và yêu cầu xác nhận.
  3. *Cho* việc chọn đề do P. KT&ĐBCL làm ngoài hệ thống (bốc thăm, PL11), *khi* GV chọn "Ghi nhận kết quả chọn đề bên ngoài", *thì* GV chỉ định đề chính thức/dự bị cho từng lớp HP (hoặc nhóm lớp thi cùng giờ — US205) và phải đính kèm biên bản scan (PDF/JPG ≤ 10 MB).
  4. *Cho* đề thuộc thành phần có cờ Thi KTHP, *khi* GV mở "Chọn đề chính thức", *thì* chức năng chọn ngẫu nhiên bị ẩn và hiện hướng dẫn "QĐ 180 Đ5: P. KT&ĐBCL chọn/tạo đề — xuất bộ đề để bàn giao và ghi nhận kết quả bốc thăm"; chỉ còn lựa chọn "Ghi nhận kết quả chọn đề bên ngoài" (TC3).
  5. *Cho* lớp DBS201-01 có ngày thi KTHP 20/12/2026 (US205) và chưa ghi nhận đề chính thức, *khi* đến 00:00 ngày 29/11/2026 (T − 21 ngày), *thì* lớp mang cờ "Bàn giao bộ đề / ghi nhận kết quả bốc thăm — QĐ 180 Đ5: 3 tuần trước thi" và cờ này hiện trong mục việc cần làm của trang chủ GV (US206).
- **Ghi chú:** Kích hoạt đề dự bị khi sự cố thuộc E08. Với TN, đề chính thức và dự bị là hai đề gốc khác nhau, mỗi đề có ≥ 2 mã đề. "Đề dự bị" chỉ dùng theo nghĩa QĐ 180 Đ5. Với thi KTHP, việc chọn/tạo, nhân bản và bảo mật đề là của P. KT&ĐBCL (Đ5; phát triển sau ở US195) — GV chỉ bàn giao bộ đề (US059, US060) và ghi nhận kết quả.

#### US059 — Xem trước và xuất bản SV
- **User story:** Là giảng viên, tôi muốn xem trước đề như SV thấy và xuất bản SV ra Word/PDF theo mẫu trường để in thi hoặc kiểm tra hiển thị trước khi phát hành.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** QĐ180 Đ3.1c (mẫu thống nhất toàn Trường), Đ4.1h (in 2 đề giấy thay thế khi chưa dùng được phần mềm), Đ5 (xem/xuất đề trong khoảng thời gian xác định); VKU (đề cho SV không có CLO); BM:Azota; ĐX (mã kiểm soát ẩn)
- **Phụ thuộc:** US055; US204; US016; US205 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* đề đã có mã đề, *khi* GV chọn "Xem trước như SV" cho mã 101, *thì* hệ thống hiển thị giao diện làm bài online (render LaTeX, ảnh, bảng, đúng dạng câu) và bản in; cả hai không có CLO, đáp án, giải thích, độ khó, mã câu.
  2. *Cho* mã đề 101, *khi* GV xuất bản SV dạng .docx và .pdf, *thì* tài liệu có phần đầu theo mẫu trường (tên trường, khoa, tiêu đề "ĐỀ THI KẾT THÚC HỌC PHẦN" hoặc "ĐỀ KIỂM TRA", tên và mã HP, số TC, học kỳ – năm học, hình thức, thời gian làm bài, "Được/Không được sử dụng tài liệu"), các ô Họ tên, Mã SV, SBD, Lớp; chân trang "Mã đề 101 – Trang x/y"; dòng "— HẾT —" cuối đề.
  3. *Cho* đề có công thức LaTeX, *khi* xuất .docx, *thì* công thức thành công thức Word (OMML) sửa được, ảnh giữ tỷ lệ.
  4. *Cho* 4 mã đề, *khi* xuất hàng loạt, *thì* GV chọn được một tệp ZIP (mỗi mã một tệp, tên `MaHP_HocKy_MaDe`) hoặc một tệp gộp ngắt trang theo mã.
  5. *Cho* tệp bản SV đã xuất, *khi* tìm văn bản, *thì* không có chuỗi "CLO", "Đáp án", "Giải thích" hay bất kỳ MA_CAU nào.
  6. *Cho* GV xuất bản SV của mã đề 101 hai lần, *khi* so sánh hai tệp, *thì* mỗi tệp mang một mã kiểm soát ẩn khác nhau gắn với lần xuất (tra ra người xuất, thời điểm trong nhật ký) và trang đề không in tên người tải (NFR11).
  7. *Cho* QT bật cửa sổ sinh/xuất đề thi KTHP "từ T − 21 đến T − 1 ngày thi" (US016) và ngày thi KTHP T = 20/12/2026 (US205), *khi* GV xuất bản SV của đề thuộc thành phần có cờ Thi KTHP vào ngày 25/11/2026 hoặc 20/12/2026, *thì* hệ thống chặn "QĐ 180 Đ5: chỉ xuất đề thi KTHP trong khoảng 29/11/2026–19/12/2026" và ghi nhật ký lần bị chặn; *cho* cửa sổ tắt (mặc định), *thì* không giới hạn.
- **Ghi chú:** Mẫu phần đầu đề lấy từ thư viện mẫu xuất (US204). Cửa sổ sinh/xuất đề — VĐM33. In 2 đề giấy thay thế (Đ4.1h): xuất bản SV của lô 2 đề không trùng câu (US052).

#### US060 — Xuất bản GV (đáp án, thang điểm)
- **User story:** Là giảng viên, tôi muốn xuất bản GV có CLO, đáp án, thang điểm/hướng dẫn chấm và bảng 7 cột để lưu hồ sơ đề và làm căn cứ chấm.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** QĐ180 Đ3.1c (mỗi đề phải có đáp án), PL4; VKU (bản nội bộ có CLO)
- **Phụ thuộc:** US059; US056; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* mã đề 102, *khi* GV xuất bản GV, *thì* tài liệu có mọi nội dung bản SV, cộng với từng câu: MA_CAU, CLO, chương, mức độ, đáp án đúng (theo mã 102), giải thích; với câu TL: đáp án chia ý và điểm từng ý; cuối tài liệu: bảng "đề đáp ứng CLO" 7 cột, ma trận thực tế của đề, danh sách cảnh báo đã chấp nhận kèm lý do, ô ký "Người ra đề".
  2. *Cho* bản GV, *thì* mỗi trang có dòng "TÀI LIỆU MẬT – BẢN GIẢNG VIÊN" và watermark tên người xuất + thời điểm xuất.
  3. *Cho* mỗi lần xuất bản GV, *thì* nhật ký ghi người, thời điểm, đề/mã đề, định dạng.

#### US061 — Phiếu đáp án theo mã đề
- **User story:** Là giảng viên, tôi muốn xuất phiếu đáp án theo mã đề (tách điểm theo phần) để chấm giấy nhanh, không nhầm mã đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** QĐ180 Đ5 (sinh đáp án theo mã đề); DBS201 §2 (#7), §13 (bước 9); BM:Azota
- **Phụ thuộc:** US055; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* đề có mã 101–104, *khi* GV xuất "Phiếu đáp án", *thì* hệ thống tạo bảng Câu 1…n × mã đề với đáp án từng ô, dạng Word/PDF và Excel; câu nhiều đáp án ghi dạng "AC", câu đúng/sai nhiều ý ghi dạng "Đ-S-Đ-Đ".
  2. *Cho* đề chia Phần I (câu 1–30) và Phần II (câu 31–50) và hồ sơ HP yêu cầu tách điểm theo phần, *khi* xuất, *thì* phiếu có cột phần cho từng câu và dòng điểm tối đa từng phần.
  3. *Cho* GV xuất phiếu đáp án, *khi* mở tệp, *thì* mỗi trang có watermark tên người xuất + thời điểm xuất (NFR11) và nhật ký ghi người, thời điểm, đề/mã đề, định dạng.
  4. *Cho* đề đã phát hành, *khi* GV muốn đổi đáp án, *thì* hệ thống không cho sửa ở đây và dẫn tới chức năng điều chỉnh sai đề (US128).
  5. [Từ R2] *Cho* hồ sơ DBS201 yêu cầu tách điểm theo khối (điểm khối A và tổng điểm B1 + B2 — thuộc tính KHOI, US113), *khi* xuất, *thì* phiếu có cột khối cho từng câu và dòng điểm tối đa từng khối.
- **Ghi chú:** Theo D7, US này không còn phần phiếu trả lời OMR: phiếu trắng theo đề (số câu, danh sách mã đề hợp lệ) xuất ở US124 (R2), phiếu OMR cá nhân hóa ở US160.

#### US062 — Chốt, khóa đề và ghi lịch sử sử dụng câu
- **User story:** Là giảng viên, tôi muốn chốt đề, khóa đề đã phát hành/đã dùng và tự ghi kỳ đã dùng vào từng câu để đề không bị sửa sau khi phát hành và lần ra đề sau tránh được câu vừa dùng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** QĐ180 Đ5 (phân quyền, bảo mật), Đ6; DBS201 §5.3 (KY_DA_DUNG), §13 (bước 10); caira (KHOA)
- **Phụ thuộc:** US054; US034; US082 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* đề ở trạng thái "Đã phát hành" (đã gắn bài kiểm tra đã mở, hoặc đã xuất bản SV để in thi), *khi* GV sửa nội dung, thứ tự hoặc đáp án, *thì* hệ thống chặn và chỉ cho "Tạo bản sao làm đề mới" (Nháp, có liên kết đề nguồn).
  2. *Cho* câu Q trong đề Đã chốt được sửa nội dung ở NHCH (tạo phiên bản mới — US034), *thì* đề vẫn dùng phiên bản cũ và hiển thị biểu tượng "Câu có phiên bản mới"; GV chỉ cập nhật được khi đề chưa phát hành.
  3. *Cho* bài kiểm tra dùng đề ở kỳ 2026.1 đóng bài (US082) hoặc GV xác nhận "Đề giấy đã thi ngày …", *thì* mọi câu của đề (qua mọi mã đề) được thêm "2026.1" vào KY_DA_DUNG đúng một lần, đề chuyển "Đã dùng", và bản ghi sử dụng (đề, lớp, ngày, mã đề, phiên bản câu) được lưu cho từng câu (hiển thị ở US141).
  4. *Cho* đề dự bị không được kích hoạt, *khi* kỳ thi kết thúc, *thì* KHÔNG ghi KY_DA_DUNG cho câu của đề dự bị; GV có thể ghi thủ công kèm lý do (vd nghi lộ).
  5. *Cho* đề ở trạng thái Đã dùng, *khi* GV bấm xóa, *thì* hệ thống không cho xóa; đề Nháp xóa được.
- **Ghi chú:** Trạng thái đề: Nháp → Đã chốt → Đã phát hành → Đã dùng; nhánh "Hủy" cho đề đã chốt mà không dùng. Đề thuộc thi KTHP chỉ chuyển "Đã phát hành" khi đã có biên bản nghiệm thu/duyệt kết luận "Đạt" (US146 TC3). Mặc định bài thi thử/luyện tập không ghi KY_DA_DUNG (cấu hình được) — VĐM10.

#### US104 — Gợi ý phân bổ theo số tiết và trọng số CLO
- **User story:** Là giảng viên, tôi muốn hệ thống gợi ý phân bổ số câu theo tỷ lệ số tiết của chương và trọng số CLO để đề phản ánh đúng thời lượng đã dạy mà không phải tính tay.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** DBS201 §3.2; HT; ĐX
- **Phụ thuộc:** US041; US020; US021
- **Tiêu chí chấp nhận:**
  1. *Cho* HP có 5 chương với số tiết 4/8/8/8/12 (tổng 40) và ma trận 50 câu, *khi* GV bấm "Gợi ý theo số tiết", *thì* cột tổng theo chương được điền 5/10/10/10/15, làm tròn theo phương pháp phần dư lớn nhất sao cho tổng luôn bằng 50, và bảng hiện cột "% tiết" cạnh "% câu".
  2. *Cho* trọng số CLO của thành phần là CLO2 60% / CLO3 40%, *khi* GV bấm "Gợi ý theo trọng số CLO", *thì* hệ thống phân 30 câu cho CLO2 và 20 câu cho CLO3, rồi chia tiếp xuống các mức độ khó theo tỷ lệ của hồ sơ HP.
  3. *Cho* GV đã ghim ô "C5" = 15 câu, *khi* chạy lại gợi ý, *thì* ô đã ghim giữ nguyên và phần còn lại được phân bổ lại để tổng vẫn đúng.
  4. *Cho* chương có |% câu − % tiết| > 10 điểm % (ngưỡng cấu hình), *khi* lưu ma trận, *thì* hiện **Cảnh báo** "Chương X lệch thời lượng giảng dạy: 30% câu / 15% tiết" nhưng vẫn cho lưu.

#### US105 — Thay câu cùng ô và ghim câu
- **User story:** Là giảng viên, tôi muốn thay một câu trong đề bằng câu khác cùng ô và ghim các câu muốn giữ để tinh chỉnh đề mà không phá ma trận và ràng buộc.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** DBS201 §13 (bước 4, 5, 7); ĐX
- **Phụ thuộc:** US051; US053 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* đề Nháp, *khi* GV chọn "Thay câu" tại câu 12 (ô C3 × M2), *thì* hệ thống đưa danh sách ứng viên cùng ô thỏa mọi ràng buộc Chặn (không trùng câu trong đề, không vi phạm KHONG_CHUNG_VOI, không vượt ngân sách thời gian), sắp ưu tiên câu chưa dùng gần đây; nút "Thay ngẫu nhiên" chọn một ứng viên.
  2. *Cho* ô C3 × M2 không còn ứng viên hợp lệ, *khi* GV chọn "Thay câu", *thì* hệ thống báo "Không còn câu thay thế hợp lệ trong ô C3 × M2".
  3. *Cho* GV ghim câu 5 và câu 8, *khi* bấm "Sinh lại", *thì* hai câu này giữ nguyên vị trí và nội dung, các câu còn lại được rút lại.
  4. *Cho* đề ở trạng thái Đã chốt hoặc Đã phát hành, *khi* GV chọn "Thay câu", *thì* hệ thống không cho thay (Đã chốt: phải mở lại về Nháp; Đã phát hành: phải tạo bản sao — US062).
- **Ghi chú:** Mọi lần thay ghi lịch sử: câu cũ, câu mới, người, thời điểm, lý do (tùy chọn).

#### US117 — Bộ phiếu vấn đáp
- **User story:** Là giảng viên, tôi muốn sinh bộ phiếu vấn đáp (≥2 câu/phiếu, phối hợp mức độ, số phiếu ≥50% số SV/phòng) để tổ chức thi vấn đáp đúng quy định.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 19
- **Nguồn:** QĐ180 Đ3.2c (> 50 câu VĐ/HP), Đ5 (số phiếu đề ≥ 50% số SV/phòng); VKU (phiếu chấm vấn đáp); ĐX (≥ 2 câu/phiếu, phối hợp mức độ)
- **Phụ thuộc:** US041; US032; US204; US158 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* ngân hàng VĐ 60 câu và cấu trúc phiếu "Câu 1: lý thuyết mức Dễ/Trung bình (4 điểm); Câu 2: vận dụng mức Tương đối khó/Khó (6 điểm)", *khi* GV sinh bộ phiếu cho phòng 30 SV, *thì* hệ thống đề xuất tối thiểu 15 phiếu (= ⌈50% × 30⌉), GV tăng được, mỗi phiếu có đúng cấu trúc và tổng 10 điểm.
  2. *Cho* phòng 30 SV, *khi* GV nhập 12 phiếu, *thì* Chặn "Số phiếu phải ≥ 50% số SV trong phòng (QĐ 180 Đ5)".
  3. *Cho* tùy chọn "Không trùng câu giữa các phiếu" bật và ngân hàng không đủ câu, *khi* sinh, *thì* hệ thống báo số phiếu tối đa đạt được; *khi* tùy chọn tắt, *thì* một câu xuất hiện ở tối đa m phiếu (mặc định m = 2).
  4. *Cho* bộ phiếu đã chốt, *khi* xuất, *thì* có bản bốc thăm (mã phiếu, câu hỏi, không đáp án) và bản GV (đáp án/gợi ý chấm, điểm tối đa từng câu, CLO), dạng Word/PDF theo mẫu ở thư viện mẫu xuất (US204), mỗi phiếu nửa trang A4.
  5. *Cho* lớp chưa được xếp phòng (US158), *khi* GV sinh bộ phiếu, *thì* GV phải nhập sĩ số phòng lớn nhất (vd 35) và hệ thống kiểm số phiếu ≥ ⌈50% × 35⌉ = 18 theo số này; *khi* lớp đã có danh sách phòng, *thì* sĩ số lấy theo phòng đông nhất và ô nhập tay bị ẩn.
- **Ghi chú:** Bốc phiếu cho SV (không trùng trong phòng) thuộc E08; phiếu chấm vấn đáp thuộc E10. QĐ 180 chỉ quy định số phiếu ≥ 50% số SV/phòng; "≥ 2 câu/phiếu" là ĐX — VĐM08.

#### US148 — Ràng buộc nâng cao theo hồ sơ HP
- **User story:** Là giảng viên, tôi muốn khai các ràng buộc nâng cao theo hồ sơ HP (trần câu phủ định, mỗi MA_ND ≤ k câu, đủ giá trị bắt buộc như 4 cặp khái niệm dễ nhầm, lưới biên khớp chính xác) để áp được hồ sơ kiểu DBS201 mà không sửa code.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 25
- **Nguồn:** DBS201 §3.2, §6.4, §6.6, §10.3 (R22, R24, R26, R28); ĐX
- **Phụ thuộc:** US049; US113; US114; US116
- **Tiêu chí chấp nhận:**
  1. *Cho* ràng buộc "tối đa 3 câu dạng phủ định (PĐ, TH+PĐ)/đề", *khi* bộ sinh đề đã chọn 4 câu phủ định, *thì* câu phủ định thứ 4 được thay bằng câu không phủ định cùng ô; *nếu* không thay được, *thì* báo R26 (mức theo hồ sơ).
  2. *Cho* ràng buộc "mỗi MA_ND ≤ 4 câu/đề", *khi* sinh đề, *thì* không MA_ND nào có quá 4 câu trong đề.
  3. *Cho* ràng buộc "đủ giá trị bắt buộc: CAP_NHAM ∈ {CSDL↔DBMS, Thực thể↔Kiểu thực thể, Khóa chính↔Khóa dự tuyển, Toàn vẹn thực thể↔Toàn vẹn tham chiếu}, mỗi giá trị ≥1 câu", *khi* sinh đề, *thì* đề chứa ≥1 câu cho mỗi cặp; *nếu* ngân hàng không còn câu khả dụng cho một cặp, *thì* báo "Thiếu câu cho cặp Khóa chính↔Khóa dự tuyển" và đề không được chốt.
  4. *Cho* lưới biên KHOI × Chương đặt "khớp chính xác", *khi* sinh đề, *thì* số câu mỗi ô lưới biên bằng đúng giá trị khai (R22).
  5. *Cho* GV đã nạp hồ sơ DBS201 (US116), *khi* mở ma trận của thành phần tương ứng, *thì* các ràng buộc R22–R29 tự xuất hiện trong danh sách ràng buộc với đúng mức Chặn/Cảnh báo như hồ sơ, GV không phải khai tay.
- **Ghi chú:** Ràng buộc chỉ được siết so với hồ sơ lớp trên, không được nới quy tắc Chặn (US028).

#### US149 — Sinh đề có câu chùm
- **User story:** Là giảng viên, tôi muốn sinh đề có câu chùm theo profile và trần chùm để dùng tình huống/dữ kiện dài mà ma trận đề không bị vỡ.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 25
- **Nguồn:** DBS201 §14.2–14.6, §14.9 (R30–R35)
- **Phụ thuộc:** US051; US148; US137; US028
- **Tiêu chí chấp nhận:**
  1. *Cho* hồ sơ HP bật câu chùm với profile P-B (1 TB + 2 K + 1 RK), trần 1 chùm/khối và ≤ 16% câu chùm, chính sách "Trọn chùm", *khi* sinh đề, *thì* hệ thống rút chùm trước, trừ dấu chân chùm khỏi các ô, rồi rút câu lẻ cho phần còn lại; số câu mỗi ô vẫn khớp chính xác ma trận.
  2. *Cho* đề 50 câu đã có 2 chùm 4 câu (16%), *khi* GV thêm thủ công chùm thứ 3, *thì* soát đề báo R33 mức Chặn.
  3. *Cho* đề có chùm, *khi* tính ngân sách thời gian, *thì* THOI_GIAN_DOC của mỗi chùm được cộng đúng một lần, cộng Σ THOI_GIAN của mọi câu (kể cả câu con).
  4. *Cho* hai chùm cùng NGHIEP_VU hoặc có KHONG_CHUNG_VOI cấp chùm, *khi* sinh đề, *thì* hai chùm không cùng rơi vào một đề (R35).
  5. *Cho* GV chọn chính sách "Tối thiểu k câu" (k ≥ 3), *khi* rút một tập con câu con, *thì* đề được gắn cảnh báo "Cần soát lại độc lập cục bộ cho tập con của chùm …".

#### US150 — Ngân hàng đề tự luận
- **User story:** Là giảng viên, tôi muốn lưu mỗi đề tự luận đã chốt vào ngân hàng đề của học phần và theo dõi số đề so với định mức 5 đề/tín chỉ để đáp ứng QĐ 180 Đ3.2a và xuất được PL3/PL4 theo từng "Đề số".
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 9
- **Nguồn:** QĐ180 Đ3.2a (tối thiểu 05 đề/1 tín chỉ), Đ3.1c (mỗi đề có đáp án), PL3, PL4 (lập theo "Đề số")
- **Phụ thuộc:** US057; US062
- **Tiêu chí chấp nhận:**
  1. *Cho* đề TL Đã chốt (US057, US062) của HP DBS201, *khi* GV bấm "Lưu vào ngân hàng đề", *thì* đề nhận số hiệu "Đề số 01", "Đề số 02"… tăng dần và không tái dùng, kèm snapshot phiên bản từng câu, đáp án từng ý và tổng 10 điểm.
  2. *Cho* HP 3 TC có 11 đề trong ngân hàng đề mục đích Thi KTHP, *khi* GV mở ngân hàng đề TL, *thì* hiển thị định mức "≥ 15 đề (5 đề/TC)", tiến độ "11/15 đề Đã chốt" và Cảnh báo "Thiếu 4 đề (QĐ 180 Đ3.2a)".
  3. *Cho* một đề có ít nhất một ý chưa có đáp án/điểm, *khi* GV lưu vào ngân hàng đề, *thì* Chặn "Đề chưa hoàn chỉnh: câu 2 ý b thiếu đáp án".
  4. *Cho* đề mới có bộ câu trùng hoàn toàn "Đề số 05", *khi* lưu vào ngân hàng đề, *thì* Chặn "Trùng Đề số 05".
  5. *Cho* "Đề số 07" đã dùng ở kỳ 2025.2, *khi* GV lọc "chưa dùng 2 kỳ gần nhất", *thì* đề đó bị ẩn.
- **Ghi chú:** Xếp Must R1 vì PL3/PL4 lập theo "Đề số" và định mức ≥ 5 đề/TC là bắt buộc theo QĐ 180. Xuất PL3/PL4 theo từng "Đề số": US043 (TC2). Sinh lô đề TL với tỷ lệ không trùng tách sang US214 (R2); nhập đề TL từ Word PL3/PL4: US211 (R2); phản biện theo đề (PL6): US138. Đề trong ngân hàng đề được chọn làm đề chính thức/dự bị ở US058.

#### US151 — Đề kết hợp TL + TN nhiều phần
- **User story:** Là giảng viên, tôi muốn tạo đề kết hợp tự luận + trắc nghiệm gồm nhiều phần có tỷ lệ điểm riêng để dùng hình thức "tự luận kết hợp trắc nghiệm".
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 25
- **Nguồn:** QĐ180 Đ1; ĐX
- **Phụ thuộc:** US041; US055; US057
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tạo đề "Kết hợp" với Phần I TN 30 câu (6 điểm) và Phần II TL 2 câu (4 điểm), *khi* lưu, *thì* mỗi phần có ma trận riêng, hệ thống kiểm tổng điểm hai phần = 10 và từng phần theo quy tắc của hình thức tương ứng.
  2. *Cho* đề kết hợp, *khi* sinh mã đề, *thì* chỉ Phần I được trộn câu và phương án, Phần II giữ nguyên, thứ tự phần giữ nguyên.
  3. *Cho* thời lượng chung 90 phút, *khi* tính ngân sách, *thì* Σ thời gian dự kiến hai phần được so với 90 phút; vượt → Cảnh báo.
  4. *Cho* đề kết hợp, *khi* xuất bản SV, *thì* mỗi phần có hướng dẫn riêng (vd "Phần I: tô phiếu trả lời; Phần II: làm trên giấy thi") và bảng 7 cột gộp cả hai phần, cột "Hình thức" ghi TN/TL theo từng câu.

#### US152 — Đề riêng cho từng SV thi online
- **User story:** Là giảng viên, tôi muốn sinh cho mỗi SV một đề riêng từ ma trận trước giờ mở bài kiểm tra online không thuộc thi KTHP để giảm trao đổi bài mà mọi đề vẫn cùng cấu trúc.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 25
- **Nguồn:** BM:Moodle (random question theo bộ lọc); KTest (trộn mỗi lượt); caira (snapshot câu); ĐX
- **Phụ thuộc:** US051; US044; US013
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra online không thuộc thi KTHP (US044) đặt nguồn đề "Sinh mỗi SV một đề từ ma trận" cho lớp 120 SV, *khi* GV bấm "Sinh đề cho từng SV" trước giờ mở bài, *thì* hệ thống chạy nền với thanh tiến độ ("126/126 thành công"), sinh 120 đề + 6 đề dư (5 %, cấu hình được), mỗi đề thỏa ma trận và ràng buộc Chặn, đóng băng các đề trước giờ mở bài và hoàn tất ≤ 2 phút (NFR03); *nếu* ô ma trận thiếu câu, *thì* liệt kê ô thiếu và không sinh đề nào.
  2. *Cho* bài kiểm tra thuộc thành phần có cờ Thi KTHP (US021), *khi* GV mở danh sách nguồn đề, *thì* lựa chọn "Sinh mỗi SV một đề từ ma trận" bị vô hiệu kèm chú thích "Chỉ dùng cho bài không thuộc thi KTHP (VĐM25)".
  3. *Cho* các đề đã sinh, *thì* mỗi đề lưu snapshot phiên bản câu, thứ tự câu/phương án và seed = f(seed lô, mã SV), sinh lại cho ra cùng đề (phục vụ phúc khảo).
  4. *Cho* lô đề SV, *khi* GV xem thống kê, *thì* thấy tỷ lệ trùng câu trung bình giữa hai đề, số lần xuất hiện nhiều nhất của một câu, và (nếu câu có P thực nghiệm) chênh lệch Σ độ khó dự kiến giữa các đề; vượt ngưỡng ε cấu hình → Cảnh báo.
  5. *Cho* một câu trong lô chuyển sang Tạm khóa trước giờ mở bài, *khi* hệ thống kiểm tra lại lúc mở bài, *thì* các đề chứa câu đó được thay câu cùng ô và GV được thông báo số đề bị thay.
- **Ghi chú:** US này nhận phần "sinh mỗi SV một đề" từ US063 (US063 chỉ còn chọn bộ mã đề đã sinh và phân mã đề cho SV, phụ thuộc US này ở dạng tùy chọn). Đề dư dùng cho SV được thêm vào lớp sau khi đã sinh. Ngưỡng ε và việc giới hạn cho kiểm tra thường xuyên — VĐM25.

#### US214 — Sinh lô đề tự luận cho ngân hàng đề
- **User story:** Là giảng viên, tôi muốn sinh một lô đề tự luận theo ma trận TL với tỷ lệ không trùng tối thiểu giữa từng cặp đề và đưa vào ngân hàng đề để nhanh chóng đạt định mức 5 đề/tín chỉ mà vẫn kiểm soát lặp câu.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 25
- **Nguồn:** QĐ180 Đ3.2a (≥ 5 đề/TC; phần mềm chọn ngẫu nhiên theo tiêu chí bộ môn); TN2.0 (nhiều đề theo cấu trúc, tỷ lệ không trùng); ĐX
- **Phụ thuộc:** US150; US052
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận TL "Câu 1: Chương 1–2, M1/M2, 4 điểm; Câu 2: Chương 3–5, M3/M4, 6 điểm" và ngân hàng đủ câu, *khi* GV sinh 10 đề TL một lần với tỷ lệ không trùng tối thiểu 50%, *thì* 10 đề được tạo ở trạng thái Nháp, mọi cặp đề có ≤ 1 câu chung (≤ 50%), và sau khi chốt mỗi đề được lưu vào ngân hàng đề (US150) với "Đề số" kế tiếp.
  2. *Cho* ngân hàng chỉ đủ câu cho 6 đề với tỷ lệ không trùng 50%, *khi* GV yêu cầu 10 đề, *thì* hệ thống báo "Với tỷ lệ 50% chỉ sinh được tối đa 6 đề" để GV chọn sinh 6 đề hoặc hủy; không tạo đề nào nếu GV hủy.
  3. *Cho* lô 10 đề đã sinh, *khi* GV xem lô, *thì* hiển thị ma trận 10 × 10 số câu chung từng cặp và seed lô; sinh lại từ seed lô với cùng nguồn câu cho ra cùng lô đề.
- **Ghi chú:** Tách từ US150; dùng cùng thuật toán tỷ lệ không trùng của US052.

### A.7. E07 — Rubric và bài đánh giá theo rubric

#### US118 — Thư viện rubric và cấu hình mức
- **User story:** Là giảng viên, tôi muốn có thư viện rubric (tạo mới, tạo từ mẫu 4 mức, sao chép, cấu hình số mức và khoảng điểm) để dùng lại rubric qua nhiều lớp và học kỳ.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 19
- **Nguồn:** VKU (rubric 4 mức); BM:WISEflow (rubric chuẩn/tùy biến), Canvas; ĐX
- **Phụ thuộc:** US008
- **Tiêu chí chấp nhận:**
  1. *Cho* GV mở thư viện rubric, *khi* chọn "Tạo từ mẫu 4 mức", *thì* rubric mới có 4 mức: Giỏi 8,5–10; Khá 7,0–8,4; Trung bình 5,0–6,9; Yếu 0–4,9.
  2. *Cho* GV đổi thành 5 mức, *khi* lưu với khoảng bị hở (vd 8,4 → 8,6) hoặc chồng lấn, *thì* báo lỗi "Các mức phải phủ liên tục 0–10 theo bước 0,1, không chồng lấn" và không lưu; số mức cho phép 2–6.
  3. *Cho* rubric R thuộc HP A, *khi* GV "Sao chép" sang HP B, *thì* bản sao giữ tiêu chí, trọng số, mô tả mức nhưng bỏ liên kết CLO/PI và gắn nhãn "Cần gán CLO".
  4. *Cho* rubric đã gắn bài đánh giá đã có điểm chấm, *khi* GV xóa, *thì* hệ thống không cho xóa, chỉ cho "Lưu trữ".
  5. *Cho* thư viện có nhiều rubric, *khi* GV lọc theo HP, loại bài (đồ án/BTL, tiểu luận, thực hành, thuyết trình), trạng thái, *thì* danh sách đúng bộ lọc; GV chia sẻ được rubric cho GV đồng soạn cùng HP (quyền xem/sao chép).

#### US119 — Tiêu chí gắn CLO/PI, trọng số và mô tả mức
- **User story:** Là giảng viên, tôi muốn khai tiêu chí rubric gắn CLO (và PI), có trọng số % và mô tả từng mức kèm khoảng điểm để điểm rubric đo được mức đạt CLO.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** VKU (CLO → tiêu chí → PI → 4 mức); BM:Canvas (outcome gắn ở mức rubric); TT04/2025
- **Phụ thuộc:** US118; US019; US099 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* rubric gắn HP có CLO1–CLO4, *khi* GV thêm tiêu chí "Phân tích yêu cầu", *thì* GV phải chọn ≥1 CLO (chỉ trong CLO của HP), chọn PI tùy chọn (chỉ PI thuộc PLO liên kết với CLO đã chọn), nhập trọng số % trong (0; 100].
  2. *Cho* tiêu chí đã tạo, *khi* GV nhập mô tả từng mức, *thì* mỗi mức bắt buộc có mô tả hành vi quan sát được (1–1.000 ký tự) và khoảng điểm mặc định kế thừa từ mức, GV thu hẹp được trong khoảng của mức; nhập khoảng vượt khoảng mức → báo lỗi.
  3. *Cho* tiêu chí gắn 2 CLO, *khi* lưu, *thì* GV phải khai tỷ lệ phân bổ điểm tiêu chí cho từng CLO (mặc định chia đều, tổng 100%) để E11 tính mức đạt CLO.
  4. *Cho* rubric đang soạn, *thì* màn hình hiển thị lưới tiêu chí × mức, kéo thả đổi thứ tự tiêu chí, tổng trọng số cập nhật tức thì.

#### US120 — Kiểm tra rubric
- **User story:** Là giảng viên, tôi muốn hệ thống kiểm tra rubric (tổng trọng số = 100%, mọi CLO của thành phần đánh giá đều có tiêu chí đo, thang không hở) để không dùng rubric lỗi.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** VKU; ĐX
- **Phụ thuộc:** US119; US021
- **Tiêu chí chấp nhận:**
  1. *Cho* rubric có tổng trọng số 95%, *khi* GV chuyển sang "Sẵn sàng", *thì* Chặn "Tổng trọng số phải bằng 100% (hiện 95%)".
  2. *Cho* thành phần đánh giá đo CLO2 và CLO3, *khi* GV gắn rubric không có tiêu chí nào đo CLO3, *thì* Chặn "CLO3 của thành phần đánh giá chưa có tiêu chí đo".
  3. *Cho* tiêu chí gắn CLO4 không thuộc thành phần đánh giá, *thì* báo Cảnh báo; *cho* một mức của tiêu chí chưa có mô tả, *thì* Chặn; *cho* hai mức của cùng tiêu chí có mô tả giống hệt, *thì* Cảnh báo.
  4. *Cho* tỷ trọng CLO trong rubric (Σ trọng số tiêu chí theo CLO) lệch > 10 điểm % so với trọng số CLO khai ở thành phần đánh giá, *thì* Cảnh báo kèm số liệu hai bên.
- **Ghi chú:** Qua kiểm tra → trạng thái "Sẵn sàng"; còn Chặn → giữ "Nháp".

#### US121 — Tạo bài đánh giá theo rubric
- **User story:** Là giảng viên, tôi muốn tạo bài đánh giá theo rubric (đồ án/BTL, tiểu luận, thực hành, thuyết trình) với nhiệm vụ, cá nhân/nhóm, hạn nộp và quy định nộp muộn để giao bài rõ ràng cho lớp.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** QĐ180 Đ3.1a (không lập NHCH cho tiểu luận, thực hành, đồ án → đánh giá bằng rubric); BM:Moodle (Assignment); ĐX
- **Phụ thuộc:** US120; US012; US021
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tạo bài đánh giá, *khi* lưu, *thì* bắt buộc có: tên; loại (Đồ án/BTL, Tiểu luận, Thực hành, Thuyết trình, Khác); thành phần đánh giá (US021); ≥1 lớp HP; mô tả nhiệm vụ (văn bản + tệp đính kèm ≤ 20 MB/tệp); rubric ở trạng thái Sẵn sàng (hệ thống gắn bản chụp phiên bản rubric); hình thức Cá nhân/Nhóm; ngày mở; hạn nộp.
  2. *Cho* hình thức Nhóm, *khi* GV đặt số SV mỗi nhóm, *thì* chỉ chấp nhận tối thiểu–tối đa trong khoảng 2–5; nhập 6 → báo lỗi.
  3. *Cho* GV chọn "Cho nộp muộn có trừ điểm", *khi* lưu, *thì* phải khai mức trừ (vd 10%/ngày) và hạn chót tuyệt đối (vd 3 ngày sau hạn); chọn "Không cho nộp muộn" → nộp đóng đúng hạn nộp; hạn nộp trước ngày mở → báo lỗi.
  4. *Cho* bài có sản phẩm, *thì* GV khai yêu cầu nộp: loại tệp (pdf, docx, pptx, zip, dwg, jpg/png…), dung lượng tối đa/tệp (≤ hạn mức QT), số tệp tối đa, có cho nộp đường link; *hoặc* chọn "Không yêu cầu nộp sản phẩm" (thuyết trình/thực hành chấm trực tiếp).
  5. *Cho* bài đánh giá của kỳ trước, *khi* GV "Sao chép" sang lớp/kỳ mới, *thì* bản sao giữ nhiệm vụ, rubric, cấu hình nộp; ngày tháng để trống buộc nhập lại.

#### US122 — Công bố nhiệm vụ và rubric cho SV
- **User story:** Là giảng viên, tôi muốn công bố nhiệm vụ và rubric cho SV trước khi làm bài để SV biết rõ tiêu chí đánh giá.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 2 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** VKU; TT04/2025 (tiêu chí đánh giá minh bạch); ĐX
- **Phụ thuộc:** US121
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đánh giá có rubric Sẵn sàng, *khi* GV bấm "Công bố", *thì* SV của các lớp được giao thấy nhiệm vụ, tệp đính kèm, hạn nộp, quy định nộp muộn và rubric đầy đủ (tiêu chí, trọng số, mô tả mức, khoảng điểm; CLO hiển thị nếu GV chọn), và nhận thông báo trong hệ thống/email.
  2. *Cho* bài chưa công bố, *khi* đến ngày mở, *thì* chức năng nộp không mở và GV thấy cảnh báo "Rubric phải công bố trước khi SV làm bài".
  3. *Cho* rubric đã công bố và chưa có bài nào được chấm, *khi* GV sửa rubric, *thì* bắt buộc nhập lý do; hệ thống tạo phiên bản mới, thông báo SV và hiển thị "Rubric cập nhật ngày … — lý do …"; *khi* đã có ≥1 bài được chấm (US168), *thì* rubric bị khóa.
  4. *Cho* SV đang xem bài, *khi* chọn "Tải rubric", *thì* nhận tệp PDF của rubric.

#### US123 — SV nộp sản phẩm online
- **User story:** Là sinh viên, tôi muốn nộp sản phẩm online (tệp hoặc đường link), nộp lại nhiều lần trước hạn và nhận biên nhận để chứng minh đã nộp đúng hạn.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** BM:Moodle (Assignment), Canvas; TT08/2025 (lưu trữ bài); TT56/2026 (minh bạch sử dụng AI — cần đối chiếu nguyên văn); ĐX
- **Phụ thuộc:** US122
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đang mở nhận nộp, *khi* SV tải lên 2 tệp (pdf 15 MB, zip 80 MB) trong giới hạn, *thì* hệ thống tạo phiên bản nộp số 1 gồm thời điểm server, người nộp, danh sách tệp, dung lượng, mã băm SHA-256, và hiện biên nhận (kèm email) cho SV — với bài nhóm thì cho mọi thành viên.
  2. *Cho* SV nộp lại trước hạn, *thì* phiên bản 2 được tạo, phiên bản 1 vẫn lưu; "bản nộp chính thức" là phiên bản mới nhất trước hạn; GV thấy toàn bộ lịch sử.
  3. *Cho* tệp sai định dạng hoặc vượt dung lượng, *khi* SV nộp, *thì* tệp bị từ chối với thông báo cụ thể ("Tệp .exe không được phép" / "Tệp 120 MB vượt giới hạn 100 MB"), không tạo phiên bản.
  4. *Cho* bài cho nộp muộn, *khi* SV nộp sau hạn nhưng trước hạn chót tuyệt đối, *thì* phiên bản gắn nhãn "Muộn 1 ngày 3 giờ" và mức trừ dự kiến (áp khi chấm — US168); *khi* quá hạn chót tuyệt đối hoặc bài không cho nộp muộn, *thì* nút nộp bị khóa.
  5. *Cho* bài cho nộp đường link, *khi* SV nhập URL không bắt đầu bằng http/https, *thì* báo lỗi; URL hợp lệ được lưu kèm thời điểm và nhắc SV bật quyền xem cho GV.
  6. *Cho* GV bật "Cam kết liêm chính / khai báo sử dụng AI", *khi* SV nộp, *thì* SV phải tích xác nhận (và mô tả nếu có dùng AI) mới nộp được; nội dung lưu cùng phiên bản.
  7. *Cho* SV đã nộp 3 phiên bản, *khi* SV mở bài, *thì* SV thấy danh sách phiên bản (thời điểm server, tệp, mã băm SHA-256, nhãn "chính thức" hoặc "muộn") và tải lại được biên nhận của từng phiên bản; với bài nhóm, mọi thành viên thấy cùng danh sách.
  8. *Cho* SV đang tải tệp zip 80 MB và mất mạng khi đã tải 60 %, *khi* kết nối lại trước hạn nộp và bấm "Tiếp tục", *thì* hệ thống tải tiếp từ phần đã nhận (không tải lại từ đầu); phiên bản nộp chỉ được tạo khi đã nhận đủ tệp và mã băm khớp; phần tải dở quá 24 giờ bị xóa (NFR23).

#### US153 — Danh sách đề tài
- **User story:** Là giảng viên, tôi muốn lập danh sách đề tài cho bài đánh giá (nhập tay/Excel, số nhóm tối đa mỗi đề tài, cách phân) để SV chọn hoặc được phân đề tài minh bạch.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 25
- **Nguồn:** ĐX; BM:Moodle (Group choice)
- **Phụ thuộc:** US121
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đánh giá, *khi* GV thêm đề tài, *thì* đề tài có mã, tên, mô tả/yêu cầu sản phẩm, số nhóm (hoặc SV) tối đa nhận (mặc định 1), GV hướng dẫn (trong các GV của lớp).
  2. *Cho* tệp Excel theo mẫu (Mã | Tên | Mô tả | Số nhóm tối đa), *khi* GV nhập, *thì* dòng hợp lệ được thêm, dòng lỗi (trùng mã, thiếu tên, số nhóm ≤ 0) được liệt kê theo số dòng và không nhập.
  3. *Cho* GV chọn cách phân "Ngẫu nhiên", *khi* bấm phân, *thì* mọi nhóm/SV chưa có đề tài được gán đề tài còn chỗ, ghi nhật ký seed và thời điểm; cách phân khác: "GV phân công" hoặc "SV đăng ký" (US154).
  4. *Cho* đề tài đã có nhóm nhận, *khi* GV xóa, *thì* không cho xóa, chỉ cho ẩn.

#### US154 — SV đăng ký nhóm và đề tài
- **User story:** Là sinh viên, tôi muốn đăng ký nhóm và đề tài trong hạn để nhóm tôi được nhận đề tài mong muốn.
- **Actor:** Sinh viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** ĐX; BM:Moodle (Group choice)
- **Phụ thuộc:** US153; US133 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* bài nhóm 3–5 SV cho phép SV tự lập nhóm, *khi* SV A tạo nhóm và mời B, C (cùng lớp), *thì* B, C nhận thông báo và phải xác nhận; nhóm chỉ "Hợp lệ" khi có ≥3 thành viên đã xác nhận; SV đã thuộc nhóm khác của cùng bài không mời được.
  2. *Cho* đề tài T còn 1 chỗ, *khi* hai nhóm đăng ký gần như đồng thời, *thì* chỉ nhóm đăng ký trước (theo thời điểm server) nhận đề tài; nhóm sau nhận thông báo "Đề tài đã đủ".
  3. *Cho* GV bật "Duyệt đăng ký", *khi* nhóm đăng ký, *thì* đăng ký ở trạng thái "Chờ duyệt" đến khi GV duyệt hoặc từ chối kèm lý do.
  4. *Cho* hạn đăng ký đã qua, *khi* SV đổi đề tài/nhóm, *thì* hệ thống không cho; GV thấy danh sách SV/nhóm chưa có đề tài để phân công hoặc phân ngẫu nhiên (US153).
  5. *Cho* GV chọn "Dùng nhóm có sẵn của lớp" (US133), *thì* SV không tự lập nhóm, chỉ nhóm trưởng đăng ký đề tài.

#### US155 — GV theo dõi nộp, gia hạn và tải hàng loạt
- **User story:** Là giảng viên, tôi muốn theo dõi tình hình nộp, gia hạn riêng và tải hàng loạt bài nộp để quản lý lớp đông mà không bỏ sót.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** BM:Moodle (Assignment — grant extension, download all); ĐX
- **Phụ thuộc:** US123
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đánh giá của lớp 60 SV, *khi* GV mở bảng theo dõi, *thì* mỗi SV/nhóm hiện đề tài, trạng thái (Chưa nộp / Đã nộp / Nộp muộn / Được gia hạn), số phiên bản, thời điểm nộp cuối; có bộ lọc và bộ đếm từng trạng thái.
  2. *Cho* SV X có lý do chính đáng, *khi* GV gia hạn riêng cho X đến ngày mới kèm lý do, *thì* hạn riêng áp dụng cho X (không tính muộn trong hạn mới) và nhật ký ghi người, thời điểm, lý do.
  3. *Cho* bài có bản nộp, *khi* GV chọn "Tải tất cả", *thì* nhận tệp ZIP chứa bản nộp chính thức, mỗi SV/nhóm một thư mục tên `MaSV_HoTen` hoặc `Nhom_TenNhom`, kèm tệp Excel danh sách (trạng thái, thời điểm, đường link nếu có).
  4. *Cho* còn 24 giờ đến hạn, *khi* GV bấm "Nhắc SV chưa nộp", *thì* SV chưa nộp nhận thông báo; GV bật được nhắc tự động trước hạn x giờ.

#### US156 — Xuất phiếu chấm rubric và danh sách đề tài
- **User story:** Là giảng viên, tôi muốn xuất phiếu chấm rubric (Word) và danh sách đề tài để chấm tay khi bảo vệ/thuyết trình và lưu hồ sơ.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** VKU (phiếu chấm rubric: điểm từng tiêu chí, nhận xét); ĐX
- **Phụ thuộc:** US119; US153; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đánh giá có 12 nhóm, *khi* GV xuất phiếu chấm rubric, *thì* nhận một tệp .docx gồm 12 phiếu (ngắt trang), mỗi phiếu có: HP, lớp, bài đánh giá, đề tài, họ tên + mã SV từng thành viên; bảng tiêu chí × mức (mô tả), trọng số, CLO (tùy chọn hiển thị), cột điểm từng tiêu chí, điểm tổng, ô nhận xét, chữ ký GV chấm 1 và GV chấm 2.
  2. *Cho* GV chọn "Phiếu trống", *khi* xuất, *thì* nhận 1 phiếu mẫu không có tên SV để nhân bản.
  3. *Cho* bài có danh sách đề tài, *khi* GV xuất danh sách, *thì* nhận tệp Word/Excel gồm STT, mã đề tài, tên đề tài, nhóm/SV nhận, GV hướng dẫn.
  4. *Cho* bài đã được chấm theo rubric (US168), *khi* GV tích "Kèm điểm đã chấm", *thì* phiếu điền sẵn điểm từng tiêu chí và nhận xét đã nhập.

### A.8. E08 — Tổ chức bài kiểm tra

#### US044 — Tạo bài kiểm tra cho lớp học phần
- **User story:** Là giảng viên, tôi muốn tạo một bài kiểm tra cho một hoặc nhiều lớp học phần, gắn với một thành phần đánh giá và chọn kênh làm bài (online, giấy, vấn đáp) để tổ chức đánh giá đúng đề cương và đưa điểm về đúng cột điểm.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 4
- **Nguồn:** QĐ180 PL13 (phương án đề theo lớp HP); QĐ180 Đ4.1d (thi thử do P. KT&ĐBCL tổ chức — ở đây GV tự tổ chức, VĐM09); TN2.0 (gán đề – lịch thi); caira; ĐX
- **Phụ thuộc:** US021; US012; US013; US205 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* HP "Cơ sở dữ liệu" có 3 lớp HP học kỳ 1/2026–2027 (52, 50, 50 SV, trong đó 2 SV có tên ở 2 lớp) *khi* GV tạo bài kiểm tra và chọn cả 3 lớp *thì* danh sách dự kiểm tra có 150 SV (gộp trùng theo mã SV) và bài ở trạng thái "Nháp".
  2. *Cho* GV chọn thêm một lớp HP thuộc học phần khác *khi* lưu *thì* hệ thống chặn với thông báo "Các lớp của một bài kiểm tra phải cùng học phần và học kỳ".
  3. *Cho* loại bài "Chính thức" *khi* GV lưu mà chưa chọn thành phần đánh giá *thì* không lưu được; *cho* loại "Thi thử/Luyện tập" *khi* lưu *thì* được phép để trống thành phần và điểm không chuyển vào bảng điểm HP (E10).
  4. *Cho* kênh "Vấn đáp" *khi* GV chọn hình thức đề *thì* chỉ có "Vấn đáp"; *cho* kênh "Online" hoặc "Giấy" *thì* chỉ có "Trắc nghiệm", "Tự luận", "Kết hợp TN + TL"; *cho* hình thức khác với hình thức của thành phần đánh giá đã khai báo (E02) *thì* hiện cảnh báo "Lệch hình thức với đề cương".
  5. *Cho* thành phần "Thi kết thúc HP" có cờ Thi KTHP (US021) *khi* GV gắn bài vào thành phần đó *thì* bài hiện nhãn "Thi KTHP" (chỉ đọc, suy ra từ thành phần, không sửa ở bài) và các quy tắc QĐ 180 cấp bài (≥ 2 mã đề, thời lượng 60/90 phút, 1 đề chính thức + 1 đề dự bị, đóng băng 30 ngày) được kích hoạt ở mức gán tại US027; *cho* bài gắn thành phần không có cờ Thi KTHP *thì* các quy tắc này chỉ ở mức Cảnh báo (ĐX).
- **Ghi chú:** Vòng đời bài: Nháp → Sẵn sàng → Đang mở → Đã đóng → Lưu trữ (chuyển trạng thái ở US068 và US082). Thuộc tính "Thi KTHP" chỉ lấy từ cờ của thành phần đánh giá; loại bài (Chính thức/Thi thử/Luyện tập) không kích hoạt quy tắc QĐ 180. Với bài thi KTHP, ngày thi mặc định lấy từ lịch thi KTHP đã khai (US205) nếu có. Loại "Thi thử" do GV tự tổ chức để thu số liệu p, thời gian làm câu cho PL10 (US177) — thay tạm cho thi thử của P. KT&ĐBCL theo QĐ180 Đ4.1d (VĐM09). Kênh online có thêm thuộc tính "Hình thức tổ chức": *Tại phòng máy có giám sát trực tiếp* / *Làm từ xa* (dùng cho US106).

#### US045 — Thời gian, số lần làm, cách lấy điểm
- **User story:** Là giảng viên, tôi muốn đặt thời điểm mở–đóng, thời lượng, thời gian ân hạn, số lần làm và cách lấy điểm khi làm nhiều lần để bài kiểm tra diễn ra đúng kế hoạch và điểm được tính nhất quán.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 10
- **Nguồn:** QĐ180 Đ3.2a (2 TC → 60 phút, ≥ 3 TC → 90 phút); KTest (thời lượng toàn cục là rủi ro đã ghi nhận); caira (maxAttempt); BM:Moodle (grading method); ĐX (số lần làm, cách lấy điểm, ân hạn)
- **Phụ thuộc:** US044
- **Tiêu chí chấp nhận:**
  1. *Cho* GV nhập mở 08:00, đóng 07:30 cùng ngày *khi* lưu *thì* báo "Thời điểm đóng phải sau thời điểm mở"; *cho* thời lượng 90 phút mà khoảng mở–đóng 60 phút *thì* báo "Thời lượng vượt khoảng mở–đóng".
  2. *Cho* bài tự luận thuộc thành phần có cờ Thi KTHP (US021) của HP 3 TC *khi* GV đặt thời lượng 60 phút *thì* bị Chặn "QĐ 180 Đ3.2a: HP ≥ 3 TC làm bài 90 phút" (mức gán ở US027); *cho* bài tự luận không thuộc thi KTHP *thì* chỉ hiện Cảnh báo (ĐX) và vẫn lưu được.
  3. *Cho* số lần làm = 3 *khi* SV hoàn thành 2 lượt đạt 6,0 và 8,0 *thì* điểm bài kiểm tra chuyển sang E10 là 7,0 với cách "Trung bình", 8,0 với "Cao nhất", 8,0 với "Lần cuối", 6,0 với "Lần đầu".
  4. *Cho* loại bài "Chính thức" *khi* tạo mới *thì* mặc định số lần = 1, ân hạn = 30 giây (cho phép 0–300 giây), "Cắt theo giờ đóng" bật; *cho* hai bài khác thời lượng mở cùng lúc *thì* mỗi bài dùng thời lượng riêng.
- **Ghi chú:** Lượt đã bắt đầu tính là 1 lần. "Cắt theo giờ đóng": hạn nộp = min(giờ bắt đầu + thời lượng + thời gian riêng, giờ đóng). Kênh giấy/vấn đáp chỉ dùng ngày giờ + thời lượng. Thời lượng bài TN thi KTHP chưa có định mức trong QĐ 180 nên không kiểm (VĐM04).

#### US063 — Chọn bộ mã đề và phân mã đề
- **User story:** Là giảng viên, tôi muốn chọn bộ mã đề đã sinh cho bài kiểm tra và phân mã đề cho sinh viên để giảm khả năng trao đổi bài mà vẫn bảo đảm mọi sinh viên làm các đề tương đương.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** QĐ180 Đ5 (≥ 2 mã đề, trộn câu + phương án — áp cho thi KTHP); KTest (gán mã đề cho thí sinh); caira; ĐX (phân cân bằng; mức Cảnh báo cho bài không thuộc thi KTHP)
- **Phụ thuộc:** US044; US055; US062; US152 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* bộ 4 mã đề đã chốt, khóa (US062) và 150 SV kênh online *khi* GV chọn bộ mã đề đó và bấm "Phân mã đề" (ngẫu nhiên cân bằng) *thì* mỗi SV được gán đúng 1 mã, chênh lệch số SV giữa các mã ≤ 1 (38/38/37/37); bảng phân công xem và xuất Excel được.
  2. *Cho* bài TN thuộc thành phần có cờ Thi KTHP (US021) chỉ chọn 1 mã đề *khi* lưu *thì* bị Chặn "QĐ 180 Đ5: đề thi KTHP phải có ≥ 2 mã đề" (mức mặc định gán ở US027); *cho* bài không thuộc thi KTHP *thì* chỉ hiện Cảnh báo (ĐX) và vẫn lưu được.
  3. *Cho* bộ mã đề chưa chốt, đã gắn nhãn "Đã hủy" hoặc thuộc học phần khác *khi* GV mở danh sách nguồn đề *thì* bộ đó không có trong danh sách chọn.
  4. *Cho* SV được thêm vào lớp sau khi đã phân mã đề *khi* SV đó vào bài *thì* hệ thống tự gán mã đề đang có ít SV nhất trong ≤ 3 giây và ghi nhật ký "phân mã đề bổ sung".
  5. *Cho* số lần làm > 1 và tùy chọn "Mỗi lượt một mã đề khác" bật *khi* SV bắt đầu lượt 2 *thì* SV nhận mã đề khác lượt 1 (nếu còn mã chưa dùng với SV đó).
- **Ghi chú:** Mã đề của từng SV được chụp (snapshot) vào lượt làm; sửa câu trong NHCH sau đó không ảnh hưởng lượt đã phân. Kênh giấy phân mã theo chỗ ngồi ở US159. Sinh mỗi SV một đề riêng từ ma trận thuộc US152 (Should, R2, chỉ cho bài không thuộc thi KTHP — VĐM25); khi có US152, danh sách nguồn đề có thêm lựa chọn này. Thuật toán sinh đề và sinh mã đề thuộc E06.

#### US064 — Mật khẩu vào bài và giới hạn dải IP
- **User story:** Là giảng viên, tôi muốn đặt mật khẩu vào bài, giới hạn dải IP phòng máy và chọn chế độ khóa lượt làm theo máy hoặc theo phiên để chỉ sinh viên có mặt đúng phòng mới vào được bài và không ai làm hộ từ máy khác.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** KTest (khóa IP theo lượt); caira (FR-P-006, giới hạn dải IP); TN2.0 (mật khẩu đợt thi); ĐX
- **Phụ thuộc:** US044; US098 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* GV nhập "10.10.5.0/24" và "10.10.6.10-10.10.6.60" *khi* lưu *thì* hệ thống chấp nhận; *cho* "10.10.5.0/33" hoặc "10.10.6.60-10.10.6.10" *thì* báo lỗi định dạng tại đúng dòng; dải rộng hơn /16 *thì* cảnh báo.
  2. *Cho* dải 10.10.5.0/24 *khi* SV vào bài từ 10.10.5.77 *thì* qua bước IP; *khi* từ 113.160.12.5 *thì* bị chặn với thông báo "Máy của bạn (IP 113.160.12.5) không thuộc phòng máy được phép" và ghi nhật ký.
  3. *Cho* mật khẩu vào bài đang là "K7PQ" *khi* GV đổi thành "M2XZ" lúc bài đang mở *thì* SV vào sau phải dùng mật khẩu mới, SV đã vào không bị ảnh hưởng, việc đổi được ghi nhật ký.
  4. *Cho* bài có khai báo dải IP *khi* tạo mới *thì* chế độ khóa mặc định "Theo máy (IP)"; không có dải IP *thì* mặc định "Theo phiên trình duyệt"; GV có thể chọn "Không khóa" cho bài luyện tập.
- **Ghi chú:** Chưa có danh mục phòng máy (US098) thì GV nhập tay dải IP. IP phải lấy từ kết nối thật qua danh sách proxy tin cậy (NFR11). Hành vi khi phát hiện đăng nhập nơi khác và mở khóa ở US079. Mật khẩu hiển thị cỡ lớn để GV chiếu lên màn hình phòng.

#### US065 — Cấu hình hiển thị, điều hướng và trộn
- **User story:** Là giảng viên, tôi muốn cấu hình cách trình bày bài làm (số câu mỗi trang, cho quay lại câu trước, trộn câu và phương án, được dùng tài liệu, các cờ giám sát) để bài kiểm tra phù hợp mục tiêu đánh giá và điều kiện tổ chức.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** QĐ180 Đ5 (trộn câu + phương án); KTest (is_random, is_random_option); caira; TN2.0 (gạch chân = không đảo); BM:Moodle; ĐX (câu/trang, quay lại, cờ giám sát)
- **Phụ thuộc:** US063; US030; US137 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* "Trộn phương án" bật và một câu có cờ "Không đảo phương án" (US030) *khi* sinh lượt làm *thì* phương án của câu đó giữ nguyên thứ tự, các câu khác được trộn; câu được trộn trong từng phần/khối, thứ tự các khối giữ nguyên.
  2. *Cho* "Không cho quay lại câu trước" *khi* SV gửi đáp án cho câu đã rời khỏi (gọi thẳng API) *thì* server từ chối (mã 409) và ghi nhật ký; giao diện chỉ có nút "Câu tiếp".
  3. [Từ R2] *Cho* "Số câu mỗi trang" = 5 và có câu chùm 4 câu con (US137) *khi* hiển thị *thì* câu chùm không bị cắt qua 2 trang.
  4. *Cho* "Được dùng tài liệu" = "Chỉ tài liệu giấy" *khi* SV đọc hướng dẫn (US071) hoặc khi in đề giấy *thì* hiển thị nguyên văn dòng "Được sử dụng tài liệu giấy" ở trang hướng dẫn và đầu đề in.
  5. *Cho* GV tắt cờ "Rời tab" *khi* SV rời tab *thì* không tạo cờ; *cho* cờ "Đăng nhập nơi khác" và "Đổi IP" *thì* luôn bật, không tắt được.
- **Ghi chú:** Mặc định: 1 câu/trang, cho quay lại, trộn câu và phương án bật, "Trộn thêm theo lượt" tắt với bộ mã đề (giữ đáp án theo mã) và bật với đề sinh từ ma trận (US152, từ R2).

#### US066 — Chế độ công bố điểm và mức xem lại
- **User story:** Là giảng viên, tôi muốn đặt chế độ công bố điểm (Tự động khi nộp, Tự động khi đóng bài, Thủ công) và mức xem lại bài làm, đáp án mặc định cho bài kiểm tra để sinh viên biết kết quả đúng lúc mà không làm lộ câu hỏi ngân hàng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** KTest (show_results); caira (FR-L, AC-026 công bố/ẩn kết quả); BM:Moodle (review options); ĐX
- **Phụ thuộc:** US044
- **Tiêu chí chấp nhận:**
  1. *Cho* bài chỉ có câu chấm tự động *khi* GV chọn chế độ "Tự động khi nộp" *thì* lưu được; *cho* bài có câu tự luận *thì* lựa chọn này bị vô hiệu với chú thích "Bài có câu chấm tay".
  2. *Cho* bài thuộc thành phần có cờ Thi KTHP (US021) *khi* tạo mới *thì* mặc định chế độ "Thủ công" và mức xem lại "Chỉ điểm" (bài làm và đáp án không cho xem); *cho* bài khác *thì* mặc định "Tự động khi đóng bài" và "Chỉ điểm"; mọi mặc định sửa được trước khi mở bài.
  3. *Cho* GV chọn mức xem lại "+ đáp án đúng + giải thích" và bài dùng 40 câu ngân hàng còn tái sử dụng *khi* lưu *thì* cảnh báo "Công bố đáp án sẽ làm lộ 40 câu đang dùng lại".
  4. *Cho* bài đã có ≥ 1 lượt làm *khi* GV đổi chế độ công bố hoặc mức xem lại *thì* lưu được (không thuộc nhóm trường bị khóa ở US068), nhật ký ghi giá trị cũ/mới và thay đổi chỉ áp cho các lần công bố tạo sau đó.
- **Ghi chú:** US này chỉ lưu hai thiết lập của bài: (a) chế độ công bố: Tự động khi nộp / Tự động khi đóng bài / Thủ công; (b) mức xem lại mặc định: chỉ điểm / + bài làm đúng–sai từng câu / + đáp án đúng / + giải thích / + nhận xét GV. Sự kiện công bố (tạo tự động theo chế độ hoặc do GV bấm), thu hồi, hạn phúc khảo và trang SV xem kết quả thuộc US086 (nơi duy nhất ghi sự kiện công bố) và US087.

#### US067 — Đề dự bị và kích hoạt khi sự cố
- **User story:** Là giảng viên, tôi muốn gắn đề dự bị cho bài kiểm tra và kích hoạt nhanh khi đề chính thức bị lỗi hoặc lộ để xử lý sự cố theo QĐ 180 mà không phải hủy cả buổi kiểm tra.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** QĐ180 Đ5 (1 đề chính thức + 1 đề dự bị); QĐ180 Đ6b, Đ6d (sai sót trong thi, lộ đề); ĐX
- **Phụ thuộc:** US063; US058; US035; US017; US207 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* bài tự luận thuộc thành phần có cờ Thi KTHP (US021) chưa gắn đề dự bị *khi* chạy kiểm tra sẵn sàng (US068) *thì* mục "Đề dự bị" báo Chặn (mức gán ở US027); *cho* bài không thuộc thi KTHP *thì* mục này chỉ Cảnh báo (ĐX).
  2. *Cho* bài chưa mở *khi* GV "Kích hoạt đề dự bị" với lý do "Lộ đề" *thì* mọi SV được phân lại theo đề dự bị, đề chính thức gắn nhãn "Đã hủy – lộ đề" và không được dùng lại (US062).
  3. *Cho* bài đang mở có 40 SV đang làm và 10 SV chưa vào *khi* GV kích hoạt dự bị với phạm vi "SV chưa vào" *thì* 10 SV đó nhận đề dự bị, 40 SV giữ đề cũ; *khi* phạm vi "Tất cả, làm lại từ đầu" *thì* lượt của 40 SV bị hủy (lưu lại, không xóa), SV nhận thông báo trong ≤ 10 giây và bắt đầu đề dự bị với đủ thời lượng.
  4. *Cho* phát hiện câu sai trong giờ *khi* GV gửi "Thông báo đính chính" (vd "Câu 12: đổi 'không' thành 'có'") *thì* mọi SV đang làm thấy thông báo nổi trong ≤ 10 giây và phải bấm "Đã đọc"; thông báo lưu vào nhật ký bài.
  5. *Cho* đề chính thức 40 câu vừa bị hủy với lý do "Lộ đề" *khi* GV xác nhận hủy *thì* hệ thống đề xuất chuyển cả 40 câu sang "Tạm khóa" với lý do "lộ đề" (GV xác nhận cả loạt hoặc bỏ chọn từng câu — US035) và cho xuất Excel nhật ký xem/xuất/in đề đó (người, thời điểm, thao tác, IP) để phối hợp xác minh theo QĐ 180 Đ6d.
- **Ghi chú:** Điều chỉnh điểm do câu sai sau buổi kiểm tra (Đ6c) thuộc US109 (cho điểm tối đa, R1) và US128 (R2). Với TN online, đề dự bị có thể là bộ mã đề dự bị hoặc bộ mã đề sinh lại từ ma trận. Với bài thi KTHP, đề chính thức và đề dự bị do P. KT&ĐBCL chọn (QĐ 180 Đ5) — GV chỉ gắn hai đề đã ghi nhận ở US058; khi kích hoạt đề dự bị do lộ đề, GV báo P. KT&ĐBCL (Đ6b, Đ6d), hệ thống lưu nhật ký và hồ sơ xuất ở TC5.

#### US068 — Kiểm tra sẵn sàng và khóa cấu hình
- **User story:** Là giảng viên, tôi muốn hệ thống kiểm tra danh mục sẵn sàng trước khi mở bài và khóa các cấu hình trọng yếu khi đã có lượt làm để không mở một bài thiếu đề, thiếu đáp án hoặc bị đổi luật giữa chừng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** QĐ180 Đ3.1c (mỗi đề phải có đáp án); QĐ180 Đ4.2 (sửa xong trước thi ≥ 30 ngày); QĐ180 Đ5; QĐ180 Đ6; DBS201 (R22–R29 soát mã đề); ĐX
- **Phụ thuộc:** US063; US045; US064; US065; US067; US021; US027; US054; US205 (tùy chọn); US106 (tùy chọn); US158 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* bài có 3 SV chưa có đề và 1 câu TN thiếu đáp án *khi* GV bấm "Kiểm tra sẵn sàng" *thì* danh mục hiện "3 SV chưa có đề" (Chặn, có nút "Phân bổ sung") và "Câu … thiếu đáp án" (Chặn); bài không chuyển sang "Sẵn sàng" được khi còn mục Chặn.
  2. *Cho* bài TN thuộc thành phần có cờ Thi KTHP (US021) chỉ có 1 mã đề, hoặc bài tự luận thi KTHP của HP 3 TC đặt thời lượng 60 phút, *khi* kiểm tra sẵn sàng *thì* mục "≥ 2 mã đề (QĐ 180 Đ5)" hoặc "Thời lượng (QĐ 180 Đ3.2a)" báo ở mức gán tại US027 (mặc định Chặn); *cho* cùng tình huống ở bài không thuộc thi KTHP *thì* hai mục này chỉ Cảnh báo (ĐX).
  3. *Cho* chỉ còn mục Cảnh báo *khi* GV đánh dấu "Đã xem" kèm lý do *thì* bài chuyển "Sẵn sàng" và tự chuyển "Đang mở" đúng giờ mở (sai lệch ≤ 30 giây).
  4. *Cho* bài "Đang mở" đã có ≥ 1 lượt làm *khi* GV định sửa nguồn đề, trộn, số lần làm hoặc cách lấy điểm *thì* các trường này bị khóa; GV vẫn sửa được giờ đóng (chỉ lùi sau), mật khẩu, dải IP, thời gian riêng; mỗi thay đổi ghi nhật ký (người, thời điểm, giá trị cũ/mới).
  5. *Cho* GV bấm "Xem như sinh viên" *khi* làm thử *thì* giao diện giống SV (đồng hồ, trộn, tự lưu), lượt thử không tính vào số lần và không vào thống kê.
- **Ghi chú:** Danh mục mặc định: (1) đề/mã đề đã soát, không lỗi mức Chặn (US054); (2) mọi câu có đáp án (TL chia ý – điểm); (3) mọi SV có đề (online); [Từ R2] phòng/SBD cho bài giấy, vấn đáp (US158); (4) thời gian hợp lệ, cảnh báo trùng giờ với bài khác của cùng SV; (5) ≥ 2 mã đề (TN) và thời lượng theo QĐ 180 Đ3.2a (tự luận); (6) đề dự bị (tự luận, Đ5); (7) mật khẩu/dải IP nếu chọn; (8) TT 56/2026 (US106); (9) [Từ R2] vấn đáp: số phiếu ≥ 50% số SV mỗi phòng (US117, US161); (10) câu bị sửa trong 30 ngày trước ngày thi (bài thi KTHP lấy ngày theo lịch thi US205 nếu đã khai, nếu không lấy giờ mở bài) — Cảnh báo. Mục (5), (6) áp theo cờ Thi KTHP của thành phần đánh giá (US021): bài thi KTHP ở mức gán tại US027, bài khác chỉ Cảnh báo (ĐX). Mức Chặn/Cảnh báo của các mục khác lấy từ bộ quy tắc Trường (US027) và hồ sơ HP (US028).

#### US069 — Sinh viên nhận thông báo và xem lịch kiểm tra
- **User story:** Là sinh viên, tôi muốn nhận thông báo và xem lịch các bài kiểm tra của mình (thời gian, kênh, phòng, số báo danh, ca vấn đáp, được dùng tài liệu) để chuẩn bị và có mặt đúng giờ, đúng chỗ.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** caira (AC-004, AC-005 lịch thi SV); TN2.0 (SV chọn lịch thi); KTest; ĐX
- **Phụ thuộc:** US044; US001; US013; US158 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* GV bấm "Công bố lịch" cho bài giữa kỳ *khi* SV thuộc lớp đăng nhập *thì* mục "Lịch kiểm tra" hiện tên bài, HP, kênh, ngày giờ (mở–đóng hoặc giờ thi), thời lượng, được dùng tài liệu; SV lớp khác không thấy; không hiện mã đề.
  2. [Từ R2] *Cho* bài giấy hoặc vấn đáp đã xếp phòng (US158) *khi* SV mở lịch *thì* thấy thêm phòng + SBD (giấy) hoặc phòng + giờ dự kiến (vấn đáp).
  3. *Cho* lịch đã công bố *khi* GV đổi giờ thi từ 08:00 sang 09:30 *thì* SV nhận thông báo trong ứng dụng (và email nếu bật) trong ≤ 5 phút, lịch hiện nhãn "Đã đổi từ 08:00".
  4. *Cho* bài ở trạng thái "Nháp" hoặc chưa công bố *khi* SV mở lịch *thì* không thấy bài đó.
  5. *Cho* bài đã công bố *khi* còn 24 giờ và 1 giờ trước giờ mở/giờ thi *thì* SV nhận nhắc lịch; SV đã nộp bài hoặc bị đánh vắng không nhận nhắc.
- **Ghi chú:** Có thể xuất lịch .ics (Could, R3). Danh sách bài online kèm trạng thái lượt làm ở US070.

#### US106 — Cảnh báo đánh giá trực tuyến theo TT 56/2026
- **User story:** Là giảng viên, tôi muốn được cảnh báo khi tổng trọng số đánh giá trực tuyến của học phần vượt ngưỡng hoặc bài trực tuyến chưa có biện pháp xác thực danh tính để tuân thủ TT 56/2026.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 2 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** TT56/2026 (đánh giá trực tuyến ≤ 50% trọng số, phải xác thực danh tính); ĐX
- **Phụ thuộc:** US044; US064; US021; US009
- **Tiêu chí chấp nhận:**
  1. *Cho* HP áp dụng TT 56/2026 (theo khóa, E02), ngưỡng 50%, thành phần Chuyên cần 10%, Giữa kỳ 30%, Cuối kỳ 60% *khi* GV đặt bài Giữa kỳ và Cuối kỳ kênh online "Làm từ xa" *thì* hiện cảnh báo "Đánh giá trực tuyến 90% > 50%" kèm bảng chi tiết từng thành phần; mức Cảnh báo/Chặn theo cấu hình QT.
  2. *Cho* QT cấu hình "Bài online tại phòng máy có giám sát trực tiếp không tính là trực tuyến" *khi* bài Cuối kỳ chọn hình thức tổ chức "Tại phòng máy" *thì* tổng trực tuyến = 30% và không cảnh báo.
  3. *Cho* khóa tuyển áp dụng TT 08/2021 *khi* tạo bài online *thì* không kiểm tra ngưỡng này.
  4. *Cho* bài online "Làm từ xa" không có mật khẩu phát tại chỗ, dải IP hay SEB *khi* kiểm tra sẵn sàng *thì* mục "Xác thực danh tính (TT 56/2026)" báo Cảnh báo.
- **Ghi chú:** E02 kiểm tra quy tắc ở mức đề cương; US này áp dụng ở mức bài kiểm tra thực tế (kênh được chọn). Ngưỡng và định nghĩa "trực tuyến" là cấu hình, không viết cứng — cần đối chiếu nguyên văn TT 56/2026.

#### US157 — Thời gian riêng cho sinh viên cụ thể
- **User story:** Là giảng viên, tôi muốn đặt thời lượng, khung giờ hoặc số lần làm riêng cho một số sinh viên (sinh viên khuyết tật, thi bù) để bảo đảm công bằng và hỗ trợ người học có nhu cầu đặc biệt.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** BM:Moodle (user overrides); L91/2025 (dữ liệu sức khỏe là dữ liệu nhạy cảm); ĐX
- **Phụ thuộc:** US045
- **Tiêu chí chấp nhận:**
  1. *Cho* bài 60 phút *khi* GV đặt cho SV A "+50% thời lượng" với lý do "Hỗ trợ SV khuyết tật" *thì* hạn nộp của SV A = giờ bắt đầu + 90 phút; SV khác vẫn 60 phút; bảng theo dõi hiện biểu tượng "có điều chỉnh" ở SV A.
  2. *Cho* bài đã đóng lúc 10:00 ngày 14/10 *khi* GV đặt cho SV B khung riêng 08:00–10:00 ngày 21/10 (thi bù) *thì* chỉ SV B vào được trong khung đó.
  3. *Cho* lý do thuộc nhóm "Sức khỏe/khuyết tật" *khi* SV B hoặc GV không phụ trách bài xem *thì* không thấy lý do (chỉ GV phụ trách bài thấy).
  4. *Cho* điều chỉnh "+30 phút" làm hạn nộp vượt giờ đóng chung *khi* lưu *thì* hệ thống hỏi "Lùi giờ đóng riêng cho SV này?" và chỉ lưu khi GV xác nhận.
- **Ghi chú:** Đây là điều chỉnh đặt TRƯỚC giờ làm bài; gia hạn phát sinh trong giờ làm bài ở US107.

#### US158 — Xếp phòng, ca và số báo danh
- **User story:** Là giảng viên, tôi muốn chia sinh viên vào phòng/ca, cấp số báo danh và chỗ ngồi cho bài thi giấy hoặc lịch vấn đáp để in danh sách phòng thi và tổ chức buổi kiểm tra đúng sức chứa.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** TN2.0 (lịch thi, vắng thi); caira (FR-D phòng thi, FR-P-002 số máy); ĐX
- **Phụ thuộc:** US044; US013; US098 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* 152 SV và phòng A (60 chỗ), B (60), C (40) *khi* GV xếp theo "Tên – họ đệm (ABC tiếng Việt)" *thì* A 60, B 60, C 32 SV; SBD duy nhất trong bài; không phòng nào vượt sức chứa; *cho* tổng sức chứa 140 *thì* báo "Thiếu 12 chỗ".
  2. *Cho* vấn đáp 30 SV, 2 phòng song song, ca bắt đầu 07:30, 15 phút/SV *khi* xếp lịch *thì* mỗi phòng 15 SV, mỗi SV có giờ dự kiến (SV đầu 07:30, SV cuối 11:00), xuất lịch Excel/PDF được.
  3. *Cho* đã cấp SBD và có 2 SV mới được thêm vào lớp *khi* GV bấm "Xếp bổ sung" *thì* 2 SV được xếp vào chỗ trống, SBD đã cấp của SV khác không đổi.
  4. *Cho* sau buổi thi giấy/vấn đáp *khi* GV đánh dấu "Vắng" cho SV theo phòng *thì* trạng thái "Vắng" chuyển sang bảng điểm (US085, US089), khác với 0 điểm; GV hủy vắng được kèm lý do.
- **Ghi chú:** Phòng có thể khai báo sơ đồ hàng × cột (dùng cho US159). Thứ tự xếp: ABC tiếng Việt, mã SV hoặc ngẫu nhiên. Số phách (chấm ẩn danh bài giấy) thuộc E12 (US196). Xếp Must R2 vì kênh giấy (phân mã đề US159, phiếu OMR US160) cần danh sách phòng/SBD.

#### US159 — Phân mã đề xen kẽ và in đề theo phòng
- **User story:** Là giảng viên, tôi muốn hệ thống phân mã đề xen kẽ theo chỗ ngồi và in đề theo từng mã, từng phòng để hai sinh viên ngồi cạnh nhau không cùng mã đề và túi đề mỗi phòng đủ số lượng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 20
- **Nguồn:** QĐ180 Đ5 (≥ 2 mã đề — dùng làm chuẩn tham chiếu; nhân bản đề thi KTHP là việc của P. KT&ĐBCL); BM:Azota (trộn đề, xuất Word); ĐX
- **Phụ thuộc:** US158; US055; US059
- **Tiêu chí chấp nhận:**
  1. *Cho* phòng 6 hàng × 8 cột, 48 SV và 4 mã đề *khi* phân mã *thì* không có hai chỗ kề ngang hoặc dọc cùng mã (kiểm tra tự động báo "0 vi phạm"), mỗi mã 12 SV.
  2. *Cho* phòng không khai báo sơ đồ *khi* phân mã *thì* mã được xoay vòng theo SBD (SBD 1 → mã 1, SBD 2 → mã 2 …) và hiện cảnh báo "Không có sơ đồ chỗ ngồi, phân theo thứ tự".
  3. *Cho* phòng A 60 SV (mỗi mã 15) và bản in dư 5% *khi* in *thì* tệp PDF phòng A gồm trang bìa túi đề (phòng, giờ, số bản từng mã) và 16 bản mỗi mã (15 + 5% làm tròn lên), mỗi trang in mã đề; đề dự bị in thành tệp riêng.
  4. *Cho* bài TN giấy chỉ có 1 mã đề *khi* phân mã *thì* hiện Cảnh báo (ĐX) "Chỉ có 1 mã đề — không phân xen kẽ được" và mọi SV nhận mã đó; *cho* bài tự luận giấy (1 đề) *thì* bỏ qua bước xen kẽ.
  5. *Cho* bài thuộc thành phần có cờ Thi KTHP (US021) *khi* GV mở "Phân mã và in đề theo phòng" *thì* chức năng bị ẩn và hiện "QĐ 180 Đ5: P. KT&ĐBCL nhân bản và bảo mật đề thi KTHP — xuất bộ đề để bàn giao".
- **Ghi chú:** Chỉ dùng cho kiểm tra do GV tổ chức; thi KTHP do P. KT&ĐBCL nhân bản, bảo mật đề (QĐ 180 Đ5; phát triển sau ở US195). Mã đề không hiển thị cho SV trước buổi thi (US069). Xếp Must R2 vì kênh giấy và chấm OMR cần phân mã đề cho từng SV.

#### US160 — In phiếu OMR cá nhân hóa và danh sách nộp bài
- **User story:** Là giảng viên, tôi muốn in phiếu trả lời trắc nghiệm cá nhân hóa (họ tên, mã SV, mã đề, mã QR) và danh sách ký nộp bài theo phòng để việc chấm OMR đối chiếu tự động đúng sinh viên, đúng mã đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 21
- **Nguồn:** BM:OMRChecker (template, dấu định vị); BM:Azota (phiếu mẫu Bộ GD&ĐT 2025); TN2.0 (chấm thi giấy); ĐX
- **Phụ thuộc:** US158; US159; US124; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* phòng A 60 SV đã có SBD và mã đề *khi* in phiếu *thì* PDF A4 có 60 phiếu xếp theo SBD, mỗi phiếu in họ tên, mã SV, SBD, phòng, mã đề, 4 dấu định vị và mã QR; quét QR trả đúng chuỗi "mã bài; mã SV; mã đề; phiên bản phân công; mã kiểm".
  2. *Cho* SV X đổi mã đề sau khi đã in *khi* GV in lại phiếu cho SV X *thì* phiếu mới có phiên bản phân công tăng 1 và bước nhận dạng (US126) báo "Phiếu hết hiệu lực" nếu quét phiếu cũ.
  3. *Cho* tùy chọn phiếu trắng in dư 5% *khi* in *thì* phòng A có thêm 3 phiếu không cá nhân hóa (SV tự tô mã SV, mã đề).
  4. *Cho* phòng A đã xếp SBD và mã đề, *khi* GV in danh sách ký nộp bài theo mẫu trong thư viện mẫu xuất (US204) *thì* mỗi dòng có STT, SBD, họ tên, mã đề, số tờ, chữ ký SV, ghi chú; cuối trang có tổng số dự/vắng và chỗ ký của 2 người coi thi.
- **Ghi chú:** Phiếu chỉ in chữ + QR; vùng tô mã SV/mã đề để trống cho SV tô (đối chiếu chéo khi nhận dạng). Mẫu phiếu lấy từ US124; phiếu trắng theo đề (không cá nhân hóa) xuất ở US124. Mẫu biên bản phòng thi cần theo mẫu Trường (VĐM15). Xếp Must R2.

#### US161 — Bốc phiếu vấn đáp ngẫu nhiên
- **User story:** Là giảng viên, tôi muốn hệ thống bốc phiếu vấn đáp ngẫu nhiên cho từng sinh viên trong phòng, ghi nhận phiếu đã bốc và cho bốc lại có lý do để buổi vấn đáp khách quan và có hồ sơ đối chiếu.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** QĐ180 Đ3.2c; QĐ180 Đ5 (số phiếu ≥ 50% số SV trong phòng); VKU (phiếu chấm vấn đáp); ĐX
- **Phụ thuộc:** US158; US117; US167 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* phòng 20 SV và bộ 12 phiếu *khi* bốc lần lượt *thì* 12 SV đầu nhận 12 phiếu khác nhau; SV thứ 13 nhận thông báo "Đã dùng hết 12 phiếu – bắt đầu vòng 2" và trong vòng 2 không phiếu nào lặp lại.
  2. *Cho* chế độ "Không lặp tuyệt đối" và số phiếu (12) < số SV phòng (20) *khi* kiểm tra sẵn sàng *thì* báo Chặn "Cần ≥ 20 phiếu".
  3. *Cho* SV Y đã bốc phiếu 07 *khi* GV bấm "Bốc lại" với lý do "Phiếu in lỗi" *thì* SV Y nhận phiếu khác, phiếu 07 ghi "Đã hủy – bốc lại" và không quay lại vòng hiện tại; *khi* bốc lại lần 2 cho SV Y *thì* bị chặn "Đã hết lượt bốc lại (tối đa 1)".
  4. *Cho* buổi vấn đáp kết thúc *khi* GV xuất "Nhật ký bốc phiếu" *thì* tệp Excel gồm SV, phiếu, thời điểm (đến giây), lần bốc, lý do bốc lại, người thực hiện.
  5. *Cho* bộ 9 phiếu cho phòng 20 SV của bài vấn đáp thuộc thành phần có cờ Thi KTHP (US021) *khi* kiểm tra sẵn sàng *thì* báo Chặn "QĐ 180 Đ5: số phiếu phải ≥ 50% số SV trong phòng (cần ≥ 10)" (mức gán ở US027); *cho* bài không thuộc thi KTHP *thì* chỉ Cảnh báo (ĐX).
- **Ghi chú:** Bốc bằng bộ sinh số ngẫu nhiên an toàn; giao diện chiếu phiếu cỡ lớn cho SV đọc, có đếm giờ chuẩn bị tùy chọn (mặc định 10 phút). Số lượt bốc lại tối đa cấu hình được.

#### US183 — Sao chép bài kiểm tra sang kỳ sau
- **User story:** Là giảng viên, tôi muốn sao chép một bài kiểm tra (cấu hình) sang lớp học phần của học kỳ sau để không phải thiết lập lại từ đầu.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 2 · **Release:** R2 · **Sprint:** 30
- **Nguồn:** TN2.0 (sao chép bộ câu hỏi); KTest (sao chép đề thi); ĐX
- **Phụ thuộc:** US044; US132
- **Tiêu chí chấp nhận:**
  1. *Cho* bài "Giữa kỳ CSDL HK1/2026–2027" *khi* GV sao chép sang 2 lớp HP của HK2 *thì* bài mới ở "Nháp" giữ kênh, hình thức, thời lượng, số lần, cách lấy điểm, hiển thị, trộn, chính sách công bố, dải IP; không sao chép danh sách SV, lượt làm, thời điểm mở–đóng, mật khẩu (sinh mới), phòng/SBD, thời gian riêng, phân mã đề.
  2. *Cho* bài gốc dùng "Bộ mã đề" đã sử dụng *khi* sao chép *thì* nguồn đề để trống kèm cảnh báo "Mã đề cũ đã dùng – chọn/sinh đề mới"; *cho* bài gốc dùng "Sinh từ ma trận" (US152) *thì* giữ liên kết tới phiên bản ma trận hiện hành.
  3. *Cho* phiên bản đề cương mới không có thành phần đánh giá cùng mã *khi* sao chép *thì* GV phải chọn lại thành phần trước khi lưu.

#### US187 — Yêu cầu Safe Exam Browser
- **User story:** Là giảng viên, tôi muốn yêu cầu sinh viên làm bài bằng Safe Exam Browser (tùy chọn) để hạn chế mở ứng dụng, trang web khác trong bài kiểm tra quan trọng.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 5 · **Release:** R3 · **Sprint:** 31
- **Nguồn:** BM:Moodle (SEB); caira (FR-P-003); ĐX
- **Phụ thuộc:** US064
- **Tiêu chí chấp nhận:**
  1. *Cho* GV bật "Yêu cầu SEB" *khi* lưu *thì* hệ thống sinh tệp cấu hình .seb (URL bài, mật khẩu thoát, chặn phím tắt) cho tải về và hiển thị Config Key.
  2. *Cho* bài yêu cầu SEB *khi* SV vào bằng trình duyệt thường *thì* bị chặn với thông báo và liên kết tải tệp .seb; *khi* vào bằng SEB đúng cấu hình (khóa kiểm tra khớp) *thì* qua bước này.
  3. *Cho* GV đã đổi cấu hình SEB *khi* SV vào bằng tệp .seb cũ (Config Key không khớp) *thì* bị chặn "Cấu hình SEB không đúng phiên bản".
- **Ghi chú:** Cần P. CNTT cài SEB sẵn ở phòng máy (VĐM30).

### A.9. E09 — Làm bài trực tuyến và giám sát

#### US070 — Danh sách bài kiểm tra và trạng thái
- **User story:** Là sinh viên, tôi muốn xem danh sách bài kiểm tra online của mình cùng trạng thái và số lần còn lại để biết bài nào đang mở và vào làm đúng lúc.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 2 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** KTest (chọn đề thi); caira (AC-004); TN2.0 (chọn lịch thi); ĐX
- **Phụ thuộc:** US069; US086 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* SV có 3 bài online — A mở lúc 08:00 (hiện là 07:50), B đang mở chưa làm, C đã nộp — *khi* mở danh sách *thì* A "Sắp mở – còn 10:00" (nút Vào bị khóa), B "Đang mở – còn 1/1 lượt" (nút Vào), C "Đã nộp – chờ công bố", hoặc nút "Xem kết quả" khi đã có sự kiện công bố (US086).
  2. *Cho* đếm ngược tới giờ mở về 0 *khi* SV vẫn ở trang danh sách *thì* nút "Vào bài" tự bật trong ≤ 10 giây theo giờ server, không cần tải lại trang.
  3. *Cho* SV có lượt đang làm dở *khi* mở danh sách *thì* trạng thái "Đang làm – còn mm:ss" và nút "Tiếp tục"; *cho* bài đã đóng mà SV không làm *thì* "Đã đóng – không tham gia"; *cho* SV bị đánh vắng *thì* "Vắng".

#### US071 — Vào bài, đọc hướng dẫn và xác nhận
- **User story:** Là sinh viên, tôi muốn vào bài qua các bước kiểm tra (thời gian, mật khẩu, IP, số lần) và đọc hướng dẫn, xác nhận quy định trước khi bắt đầu để biết rõ luật làm bài và đồng hồ chỉ chạy khi tôi thật sự bắt đầu.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 11
- **Nguồn:** KTest (trang hướng dẫn, kiểm tra số lượt); caira (thông báo nghiệp vụ khi ngoài dải IP/hết lượt); TN2.0 (đăng nhập mã SV + mật khẩu + lớp HP); L91/2025 (thông báo xử lý dữ liệu); TT56/2026 (xác thực danh tính); ĐX
- **Phụ thuộc:** US045; US064; US065
- **Tiêu chí chấp nhận:**
  1. *Cho* bài có mật khẩu *khi* SV nhập sai 5 lần trong 10 phút *thì* ô mật khẩu bị khóa 5 phút ("Thử lại sau 04:59"), sự việc ghi nhật ký và hiện cờ cho GV; *khi* nhập đúng *thì* sang bước hướng dẫn.
  2. *Cho* SV đã dùng hết 1/1 lượt, hoặc ngoài giờ mở–đóng, hoặc IP ngoài dải, hoặc bị đánh vắng *khi* bấm "Vào bài" *thì* bị chặn với thông báo riêng cho từng lý do (vd "Bạn đã dùng hết 1/1 lượt làm") và không tạo lượt mới.
  3. *Cho* trang hướng dẫn hiển thị thời lượng, số câu, được dùng tài liệu, số lần, cách lấy điểm và các hành vi được ghi nhận (rời tab, dán nội dung, đổi IP…) *khi* SV chưa tích "Tôi đã đọc và cam kết tuân thủ" *thì* nút "Bắt đầu" bị vô hiệu; *khi* tích và bấm "Bắt đầu" *thì* lượt được tạo với giờ bắt đầu = giờ server lúc bấm.
  4. *Cho* bài đóng lúc 10:00, thời lượng 60 phút, "Cắt theo giờ đóng" bật *khi* SV bắt đầu lúc 09:23 *thì* trang hướng dẫn cảnh báo "Bạn chỉ còn 37 phút" trước khi bắt đầu và hạn nộp là 10:00.
- **Ghi chú:** SV luôn đăng nhập bằng tài khoản cá nhân có mật khẩu (E01), không đăng nhập chỉ bằng SBD (hạn chế của KTest). Mặc định 5 lần sai/10 phút, khóa 5 phút — cấu hình được.

#### US072 — Làm câu trắc nghiệm, hiển thị công thức và ảnh
- **User story:** Là sinh viên, tôi muốn trả lời các dạng câu trắc nghiệm (một đáp án, nhiều đáp án, đúng/sai nhiều ý, trả lời ngắn, câu chùm) với công thức, hình ảnh hiển thị rõ trên máy tính và điện thoại để làm bài chính xác, không bị lỗi hiển thị.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 12
- **Nguồn:** caira (10 dạng câu, KaTeX); KTest; TN2.0 (màn hình thi); ĐX
- **Phụ thuộc:** US065; US030; US031; US026; US136 (tùy chọn); US137 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* câu một đáp án *khi* SV chọn B rồi đổi sang D *thì* chỉ D được chọn; *khi* bấm "Xóa lựa chọn" *thì* câu trở về "chưa làm".
  2. *Cho* câu đúng/sai 4 ý *khi* SV chọn Đ/S cho 3 ý *thì* câu hiện "đã làm 3/4 ý" và bảng điều hướng tô màu "làm một phần".
  3. [Từ R2] *Cho* câu trả lời ngắn dạng số (US136) *khi* SV nhập "3,5" hoặc "3.5" *thì* được chuẩn hóa thành 3,5; *khi* nhập "3,5a" *thì* báo "Chỉ nhập số"; *cho* dạng chuỗi *khi* vượt 200 ký tự *thì* bị chặn.
  4. *Cho* bộ 20 công thức LaTeX mẫu (có `\frac{a}{b}`) và ảnh 1600×900 *khi* hiển thị ở màn hình rộng 1366 px và điện thoại rộng 360 px *thì* ảnh chụp màn hình khớp ảnh chụp chuẩn của bộ mẫu (kiểm thử hồi quy giao diện), ảnh co vừa màn hình và chạm để phóng to, không có thanh cuộn ngang; *cho* công thức lỗi cú pháp *thì* hiển thị nguyên văn LaTeX, không để trống.
  5. [Từ R2] *Cho* câu chùm (US137) *khi* SV chuyển giữa các câu con *thì* dữ kiện chung luôn hiển thị (cột trái trên màn hình rộng, thu gọn được trên điện thoại).
- **Ghi chú:** Vùng bấm ≥ 44 px; 3 mức cỡ chữ; điều khiển được bằng bàn phím. Câu nhiều đáp án không hiện số đáp án đúng trừ khi câu cấu hình "hiện số đáp án".

#### US073 — Bảng điều hướng và đánh dấu xem lại
- **User story:** Là sinh viên, tôi muốn có bảng điều hướng câu hỏi, đánh dấu câu cần xem lại và lọc câu chưa làm để quản lý thời gian và không bỏ sót câu.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 12
- **Nguồn:** TN2.0 (lọc câu chưa/đã trả lời, phím mũi tên); KTest (đánh dấu câu chưa chắc); caira; BM:Moodle; ĐX
- **Phụ thuộc:** US065
- **Tiêu chí chấp nhận:**
  1. *Cho* bài 40 câu, SV làm 25 câu và đánh dấu 3 câu *khi* xem bảng điều hướng *thì* phân biệt màu: đã làm (25), chưa làm (15), đánh dấu (3, có biểu tượng cờ), câu đang xem; bộ lọc "Chưa làm" hiện đúng 15 câu.
  2. *Cho* bài cho quay lại *khi* SV nhấn phím → / ← hoặc bấm số câu trên bảng *thì* chuyển tới câu tương ứng.
  3. *Cho* bài "Không cho quay lại" *khi* SV bấm "Câu tiếp" *thì* hiện xác nhận "Bạn sẽ không quay lại được câu này"; bảng điều hướng chỉ hiện tiến độ, không bấm nhảy về câu đã qua.
  4. *Cho* câu có đáp án chưa được server xác nhận *khi* SV xem bảng điều hướng *thì* ô câu đó có dấu "chưa lưu" cho tới khi server xác nhận.

#### US074 — Tự lưu từng câu và lưu cục bộ khi mất mạng
- **User story:** Là sinh viên, tôi muốn mọi đáp án được tự lưu ngay lên máy chủ và lưu dự phòng trên máy, tự gửi lại khi mạng chập chờn, kèm trạng thái lưu rõ ràng để yên tâm không mất bài.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 8 · **Release:** R1 · **Sprint:** 12
- **Nguồn:** KTest v1.1.0 (lưu ghi-xuyên từng câu + localStorage + hàng đợi gửi lại 2 s); caira (IndexedDB, gộp khi khôi phục); HT (tự lưu có số thứ tự, bản sao mã hóa ở máy SV); ĐX
- **Phụ thuộc:** US072
- **Tiêu chí chấp nhận:**
  1. *Cho* mạng bình thường *khi* SV chọn đáp án câu trắc nghiệm *thì* bản cục bộ được ghi trong ≤ 200 ms, yêu cầu lưu gửi ngay và chỉ báo "Đã lưu lúc hh:mm:ss" xuất hiện trong ≤ 2 giây (thời gian xử lý lưu phía server p95 ≤ 300 ms ở 1.000 SV đồng thời).
  2. *Cho* SV ngắt mạng 5 phút và trả lời thêm 10 câu *khi* đang mất mạng *thì* thanh trạng thái hiện "Mất kết nối – 10 câu chưa gửi, bài vẫn được giữ trên máy" và SV vẫn làm bình thường; *khi* có mạng lại *thì* cả 10 câu có trên server trong ≤ 10 giây (hàng đợi thử lại mỗi 2 giây) và chỉ báo trở về "Đã lưu".
  3. *Cho* SV đổi đáp án câu 5 từ A → C → B trong 1 giây và các yêu cầu tới server không theo thứ tự *khi* server xử lý *thì* kết quả cuối là B nhờ số thứ tự lần lưu (seq) tăng dần; yêu cầu mang seq cũ hơn bị bỏ qua (không dựa vào đồng hồ máy SV).
  4. *Cho* SV đóng trình duyệt khi còn 3 câu chưa gửi *khi* mở lại bài trên cùng máy *thì* 3 câu được đọc từ bản cục bộ, gộp theo seq và gửi lên server; bản cục bộ bị xóa sau khi nộp thành công.
  5. *Cho* lượt đã nộp/đã thu *khi* máy SV gửi đáp án tới *thì* server từ chối (409), không thay đổi bài và ghi nhật ký "đáp án đến sau thu bài: n câu" để GV xem (US107).
- **Ghi chú:** Bản cục bộ lưu trong IndexedDB (dự phòng localStorage), mã hóa bằng khóa theo lượt do server cấp, không chứa đáp án đúng. Khác caira (đồng bộ 30 giây, ưu tiên timestamp máy khách): đề xuất gửi ngay + seq để không phụ thuộc đồng hồ máy SV.

#### US075 — Đồng hồ theo server và cảnh báo sắp hết giờ
- **User story:** Là sinh viên, tôi muốn thấy thời gian còn lại tính theo máy chủ và được cảnh báo khi còn 5 phút, 1 phút để phân bổ thời gian và không bị thiệt do đồng hồ máy tính sai.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 12
- **Nguồn:** KTest (timeLeft tính tuyệt đối từ started, phía server); caira (remainingSeconds); HT (đồng hồ phía server); ĐX
- **Phụ thuộc:** US045; US157 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* đồng hồ máy SV chạy nhanh 10 phút *khi* làm bài *thì* thời gian còn lại vẫn tính theo hạn nộp của server, lệch ≤ 2 giây; đồng hồ đồng bộ lại mỗi 60 giây và mỗi khi tab được hiển thị lại.
  2. *Cho* SV đang làm bài *khi* thời gian còn lại chạm 5:00 và 1:00 *thì* hiện thông báo nổi không chặn thao tác (mốc 1 phút đổi màu đỏ, có âm báo nếu bật), tự ẩn sau 10 giây.
  3. *Cho* GV gia hạn +10 phút (US107) *khi* SV đang làm *thì* đồng hồ của SV cập nhật trong ≤ 10 giây, kèm thông báo "Bạn được gia hạn 10 phút".
  4. *Cho* SV mất mạng 3 phút *khi* kết nối lại *thì* đồng hồ đã trừ đủ 3 phút (thời gian không dừng khi mất kết nối) và hạn nộp không đổi trừ khi GV gia hạn.

#### US076 — Tự nộp khi hết giờ với thời gian ân hạn
- **User story:** Là sinh viên, tôi muốn bài được tự nộp khi hết giờ, kể cả khi máy tôi mất mạng hoặc tắt, với các đáp án tới trong thời gian ân hạn vẫn được nhận để không bị mất bài vì sự cố kỹ thuật.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 12
- **Nguồn:** KTest (cron autoSubmit mỗi 60 s, chỉ chạy ở worker leader); caira (cron mỗi phút); BM:Moodle (grace period); HT (tự nộp + ân hạn); ĐX
- **Phụ thuộc:** US074; US075; US045
- **Tiêu chí chấp nhận:**
  1. *Cho* SV đang làm, mạng bình thường *khi* đồng hồ về 0 *thì* giao diện khóa chỉnh sửa ngay, gửi nốt hàng đợi, tự nộp và hiện biên nhận "Đã nộp tự động – hết giờ".
  2. *Cho* ân hạn 30 giây và SV mất mạng lúc hết giờ *khi* 3 câu cuối tới server ở giây thứ 20 sau hạn *thì* được nhận và gắn nhãn "nhận trong ân hạn"; *khi* tới ở giây thứ 45 *thì* bị từ chối (theo US074 AC5).
  3. *Cho* SV tắt máy giữa giờ và không quay lại *khi* quá hạn nộp + ân hạn *thì* tác vụ nền thu bài trong ≤ 30 giây với các đáp án đã có trên server, trạng thái "Tự nộp – hết giờ".
  4. *Cho* tác vụ thu bài chạy trên nhiều tiến trình máy chủ *khi* cùng quét một lượt *thì* lượt chỉ được thu đúng 1 lần (không trùng bản ghi nộp, không chấm 2 lần).
- **Ghi chú:** Đáp án tới trong ân hạn được nhận vì giao diện đã khóa chỉnh sửa đúng hạn nộp; số câu nhận trong ân hạn hiển thị cho GV. Mặc định ân hạn 30 giây (US045).

#### US077 — Nộp bài chủ động có xác nhận
- **User story:** Là sinh viên, tôi muốn nộp bài khi làm xong, được nhắc các câu chưa làm, đang đánh dấu và nhận biên nhận nộp bài để chắc chắn bài đã được ghi nhận đầy đủ.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 13
- **Nguồn:** caira (FR-J-001..003); TN2.0 (kết thúc bài thi, hiển thị điểm); KTest (không nộp lại lần 2); ĐX
- **Phụ thuộc:** US074; US066; US083
- **Tiêu chí chấp nhận:**
  1. *Cho* bài 40 câu, SV làm 37, đánh dấu 2 *khi* bấm "Nộp bài" *thì* hộp xác nhận hiện "Đã làm 37/40; chưa làm 3 (câu 8, 21, 33 – bấm để mở); đang đánh dấu 2" và yêu cầu bấm "Xác nhận nộp" lần hai.
  2. *Cho* còn 2 câu chưa đồng bộ *khi* xác nhận nộp *thì* hệ thống gửi nốt trước; *nếu* vẫn mất mạng *thì* chưa nộp và báo "Chưa gửi được 2 câu – giữ nguyên trang, hệ thống đang thử lại"; nếu hết giờ trong lúc đó *thì* áp dụng US076.
  3. *Cho* SV đã xác nhận nộp *khi* server ghi nhận thành công *thì* hiện biên nhận gồm mã biên nhận, thời điểm nộp (giờ server), số câu đã trả lời; SV xem lại biên nhận từ danh sách bài (US070); mọi lần lưu sau đó bị từ chối.
  4. *Cho* chế độ công bố "Tự động khi nộp" (US066) và bài chỉ có câu chấm tự động *khi* SV nộp *thì* biên nhận hiện thêm điểm thang 10 do US083 chấm và mức xem lại đã cấu hình; *cho* chế độ "Tự động khi đóng bài" hoặc "Thủ công" *thì* biên nhận chỉ hiện "Kết quả sẽ được công bố sau", không có điểm.
- **Ghi chú:** Sự kiện công bố ứng với chế độ "Tự động khi nộp" do US086 ghi; việc xem điểm/bài làm sau thời điểm nộp thuộc US087.

#### US078 — Bảng theo dõi thời gian thực
- **User story:** Là giảng viên, tôi muốn theo dõi thời gian thực trạng thái từng sinh viên (chưa vào, đang làm, mất kết nối, đã nộp), số câu đã làm và thời gian còn lại để phát hiện và xử lý sự cố kịp thời.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 13
- **Nguồn:** KTest (live-monitor: tiến độ, IP, auto-refresh, sắp xếp cột); caira (FR-I-001..007); TN2.0 (ExamSys Client); ĐX
- **Phụ thuộc:** US071; US074; US011
- **Tiêu chí chấp nhận:**
  1. *Cho* bài 150 SV *khi* GV mở bảng theo dõi *thì* thấy bộ đếm Chưa vào / Đang làm / Mất kết nối / Chờ chuyển máy / Đã nộp / Vắng và bảng từng SV: mã SV, họ tên, lớp, IP, trạng thái, số câu đã trả lời/tổng, thời gian còn lại, lần hoạt động cuối, số cờ; dữ liệu cập nhật ≤ 5 giây sau sự kiện.
  2. *Cho* SV đang làm không gửi heartbeat (15 giây/lần) hay lần lưu nào trong 45 giây *thì* trạng thái chuyển "Mất kết nối" (tô cam); *khi* có kết nối lại *thì* trở về "Đang làm".
  3. *Cho* GV lọc theo lớp/phòng hoặc trạng thái và sắp xếp theo cột *khi* dữ liệu tự cập nhật *thì* kết quả đúng và bộ lọc, thứ tự sắp xếp được giữ nguyên.
  4. *Cho* GV đồng giảng được chia sẻ học phần (US011) *khi* mở bảng theo dõi *thì* truy cập được; GV không thuộc bài *thì* nhận 403.
  5. *Cho* SV đang làm *khi* GV mở chi tiết SV *thì* chỉ thấy tiến độ và nhật ký sự kiện, không thấy nội dung đáp án cho tới khi lượt đã nộp.

#### US079 — Khóa lượt theo IP/phiên và mở khóa
- **User story:** Là giảng viên, tôi muốn hệ thống tự chặn đăng nhập vào lượt làm từ máy/phiên khác và cho tôi mở khóa khi sinh viên thật sự phải đổi máy để ngăn làm bài hộ mà vẫn xử lý được sự cố máy hỏng.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 13
- **Nguồn:** KTest (lượt gắn ip_address, IP khác → 403, unlock-ip); TN2.0 (reset đăng nhập); caira; ĐX
- **Phụ thuộc:** US064; US078
- **Tiêu chí chấp nhận:**
  1. *Cho* lượt của SV A gắn máy 10.10.5.21 (chế độ "Theo máy") *khi* có yêu cầu vào lượt đó từ 10.10.5.40 *thì* yêu cầu bị chặn (403), phiên ở máy 10.10.5.21 vẫn làm bình thường, bảng theo dõi hiện cờ "Đăng nhập nơi khác (10.10.5.40, Chrome/Windows)" trong ≤ 5 giây và SV A chuyển "Chờ chuyển máy".
  2. *Cho* chế độ "Theo phiên trình duyệt" *khi* SV mở bài ở trình duyệt thứ hai *thì* trình duyệt thứ hai bị chặn và ghi cờ "Nhiều phiên".
  3. *Cho* SV A đang ở trạng thái "Chờ chuyển máy" *khi* GV bấm "Mở khóa / chuyển máy" kèm lý do "Máy 21 hỏng" *thì* liên kết máy cũ bị xóa, lần vào tiếp theo từ máy mới được gắn làm máy của lượt; phiên máy cũ (nếu còn) nhận "Phiên đã chuyển sang máy khác" và không lưu được nữa; nhật ký ghi người, thời điểm, lý do.
  4. *Cho* sự cố cả dãy máy *khi* GV chọn 5 SV và bấm "Mở khóa hàng loạt" *thì* cả 5 được mở với cùng lý do.

#### US080 — Khôi phục bài khi rớt mạng hoặc đổi máy
- **User story:** Là sinh viên, tôi muốn tiếp tục đúng bài đang làm sau khi rớt mạng, tải lại trang hoặc phải đổi sang máy khác để không mất các câu đã lưu và không phải làm lại từ đầu.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 13
- **Nguồn:** KTest (resume lượt đang mở, snapshot user_questions); caira (FR-H-004/005, recovery); ĐX
- **Phụ thuộc:** US074; US079
- **Tiêu chí chấp nhận:**
  1. *Cho* SV đã làm 20/40 câu *khi* tải lại trang (F5) *thì* trong ≤ 5 giây SV thấy lại đúng đề (thứ tự câu và phương án như trước), 20 đáp án đã lưu, thời gian còn lại theo server; không tạo lượt mới, không tính thêm lần làm.
  2. *Cho* máy SV hỏng và chế độ khóa "Theo máy" *khi* SV đăng nhập ở máy khác *thì* bị chặn "Lượt làm đang mở ở máy khác – liên hệ GV để chuyển máy"; *khi* GV đã mở khóa (US079) *thì* SV vào lại và thấy mọi đáp án server đã nhận.
  3. *Cho* máy cũ còn 2 câu chưa gửi trước khi hỏng *khi* SV khôi phục ở máy mới *thì* bảng theo dõi của GV hiện "Máy cũ báo 2 câu chưa đồng bộ lúc hh:mm:ss" (theo heartbeat cuối) để GV xử lý.
  4. *Cho* lượt đã hết giờ trong lúc SV mất kết nối *khi* SV vào lại *thì* thấy biên nhận "Tự nộp – hết giờ" và không làm tiếp được.

#### US081 — Che đáp án trong dữ liệu gửi SV
- **User story:** Là giảng viên, tôi muốn dữ liệu đề gửi xuống trình duyệt sinh viên không chứa đáp án, giải thích hay thông tin nội bộ của câu hỏi để sinh viên không thể xem đáp án bằng công cụ của trình duyệt và ngân hàng câu hỏi không bị lộ.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 13
- **Nguồn:** caira (snapshot câu hỏi, che đáp án); KTest (xóa correct_choice trước khi gửi); HT; ĐX
- **Phụ thuộc:** US071
- **Tiêu chí chấp nhận:**
  1. *Cho* SV đang làm bài *khi* kiểm tra toàn bộ phản hồi mạng (DevTools) của các yêu cầu tải đề, lưu, khôi phục *thì* không có đáp án đúng, giải thích, điểm từng phương án, CLO, độ khó, mã câu gốc trong NHCH; mã câu và mã phương án là mã ngẫu nhiên theo lượt.
  2. *Cho* SV A đang làm *khi* gọi API lấy đề hoặc bài làm của lượt của SV B *thì* nhận 404 và sự việc ghi nhật ký bảo mật.
  3. *Cho* câu có ảnh *khi* tải ảnh *thì* ảnh được phục vụ qua đường dẫn có chữ ký, hết hạn khi lượt kết thúc; tên tệp không chứa mã câu gốc.
  4. *Cho* bài chưa công bố kết quả cho SV *khi* SV gọi API xem bài làm sau khi nộp *thì* nhận 403 "Kết quả chưa được công bố"; *cho* mức xem lại mặc định (US066) không gồm đáp án *thì* phản hồi sau công bố cũng không chứa đáp án.

#### US082 — Ép nộp, đánh dấu vắng và đóng bài
- **User story:** Là giảng viên, tôi muốn ép nộp bài của một hoặc nhiều sinh viên, đánh dấu vắng và đóng bài kiểm tra để kết thúc buổi kiểm tra đúng quy định và có số liệu dự/vắng chính xác.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** KTest (force-submit); TN2.0 (kết thúc thi, vắng thi, hủy vắng thi); caira (FR-E điểm danh, FR-C-006 đóng ca); ĐX
- **Phụ thuộc:** US076; US078
- **Tiêu chí chấp nhận:**
  1. *Cho* 3 SV đang làm được chọn *khi* GV bấm "Ép nộp" và chọn lý do (Vi phạm quy chế / Sự cố máy / Khác + mô tả) *thì* 3 lượt được thu với các đáp án server đã nhận, trạng thái "Ép nộp", máy SV hiện "Bài đã được giảng viên thu" trong ≤ 10 giây; *cho* lượt đã nộp *thì* báo "Lượt đã nộp".
  2. *Cho* SV chưa vào bài *khi* GV đánh dấu "Vắng" *thì* SV bị chặn vào bài ("Bạn đã được ghi nhận vắng – liên hệ GV"); *khi* GV "Hủy vắng" (SV đến trễ) kèm lý do *thì* SV vào được với thời gian theo cấu hình bài.
  3. *Cho* bài đang mở *khi* đến giờ đóng hoặc GV bấm "Đóng bài ngay" (xác nhận 2 bước, có lý do) *thì* không cho bắt đầu lượt mới, mọi lượt đang làm được thu theo US076 (có ân hạn), SV chưa vào tự chuyển "Vắng", bài chuyển "Đã đóng".
  4. *Cho* bài đã đóng *khi* GV xem báo cáo kết thúc *thì* thấy số SV dự, vắng, nộp chủ động, tự nộp, ép nộp, có cờ; xuất danh sách dự thi và danh sách vắng ra Excel.

#### US107 — Gia hạn, mở lại lượt làm và nộp hộ
- **User story:** Là giảng viên, tôi muốn gia hạn thời gian, mở lại lượt làm hoặc nộp hộ cho sinh viên gặp sự cố, với lý do bắt buộc và nhật ký đầy đủ để xử lý công bằng các tình huống mất điện, hỏng máy mà vẫn minh bạch khi bị hỏi lại.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** BM:Moodle (reopen attempt, submit on behalf, overrides); caira (FR-C-007 gia hạn); TN2.0 (reset đợt thi); ĐX
- **Phụ thuộc:** US078; US082; US083; US090
- **Tiêu chí chấp nhận:**
  1. *Cho* SV C đang làm còn 12 phút *khi* GV gia hạn +10 phút với lý do "Mất điện dãy B 10 phút" *thì* hạn nộp của SV C lùi 10 phút và đồng hồ SV cập nhật trong ≤ 10 giây; gia hạn cho "cả phòng/lớp" áp dụng cho mọi SV đang làm được chọn; mỗi lần gia hạn 1–120 phút.
  2. *Cho* lượt của SV D đã "Tự nộp – hết giờ" do sự cố *khi* GV "Mở lại lượt" với 15 phút và lý do *thì* lượt trở về "Đang làm" với các đáp án cũ, hạn mới = lúc SV vào lại + 15 phút, không tính thêm lần làm; *cho* bảng điểm đã khóa (US090) *thì* không cho mở lại.
  3. *Cho* lượt của SV E có 3 đáp án bị từ chối vì tới sau khi thu bài (US074 AC5) *khi* GV xem và chọn "Nhận đáp án đến muộn (nộp hộ)" kèm lý do *thì* 3 đáp án được đưa vào bài, phiên bản trước được lưu lại, bài gắn nhãn "Điều chỉnh bởi GV" để US083 chấm lại.
  4. *Cho* bất kỳ thao tác nào ở trên có lý do ngắn hơn 10 ký tự *khi* lưu *thì* bị chặn; mọi thao tác xuất hiện trong nhật ký với người, thời điểm, giá trị trước/sau.

#### US108 — Ghi cờ hành vi bất thường
- **User story:** Là giảng viên, tôi muốn hệ thống tự ghi nhận các hành vi bất thường (rời tab, thoát toàn màn hình, đổi IP, nhiều phiên, dán nội dung) thành cờ cảnh báo trên bảng theo dõi để tôi xem xét và tự quyết định, không để phần mềm tự xử lý sinh viên.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** caira (useExamSecurity: TAB_SWITCH, WINDOW_BLUR); KTest (phát hiện rời trang); HT (log append-only chỉ là cờ, người quyết định); L91/2025 (dữ liệu hành vi); ĐX
- **Phụ thuộc:** US065; US078
- **Tiêu chí chấp nhận:**
  1. *Cho* cờ "Rời tab" bật *khi* SV chuyển sang tab khác 25 giây rồi quay lại *thì* tạo 1 cờ "Rời tab – 25 giây" với thời điểm theo giờ server; lần đầu SV thấy nhắc "Việc rời màn hình làm bài đã được ghi nhận".
  2. *Cho* IP của lượt đổi từ 10.10.5.21 sang 10.10.5.88 giữa giờ *khi* SV lưu câu tiếp theo *thì* tạo cờ "Đổi IP (10.10.5.21 → 10.10.5.88)".
  3. [Từ R2] *Cho* SV dán 350 ký tự vào câu tự luận online (US162) *khi* dán *thì* tạo cờ "Dán nội dung – 350 ký tự".
  4. *Cho* SV có 5 cờ *khi* GV xem bảng theo dõi *thì* hệ thống KHÔNG tự khóa, tự nộp hay trừ điểm; hàng SV được tô nổi khi vượt ngưỡng (mặc định ≥ 3 cờ hoặc tổng rời tab ≥ 60 giây, cấu hình được).
  5. *Cho* máy SV mất mạng khi phát sinh sự kiện *khi* có mạng lại *thì* sự kiện được gửi kèm thời điểm xảy ra; không cờ nào bị mất.
  6. *Cho* bài yêu cầu toàn màn hình *khi* SV thoát toàn màn hình *thì* màn hình bài làm bị che bởi lời nhắc "Quay lại toàn màn hình để tiếp tục" và tạo cờ "Thoát toàn màn hình" (đồng hồ vẫn chạy).
- **Ghi chú:** Khác caira (AC-024 tự khóa bài khi rời tab): ở đây cờ chỉ là cảnh báo, GV quyết định (US163). Chặn chuột phải/F12 chỉ ghi nhận, không coi là vi phạm. Nhật ký hành vi lưu tách khỏi nhật ký hệ thống (US017), QT không xem; chỉ GV của bài truy cập (NFR13).

#### US162 — Làm câu tự luận online và nộp ảnh bài làm tay
- **User story:** Là sinh viên, tôi muốn soạn câu trả lời tự luận có định dạng, công thức và (nếu được phép) tải ảnh bài làm viết tay để trình bày lời giải đầy đủ như trên giấy.
- **Actor:** Sinh viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** caira (ESSAY, DOMPurify); BM:Inspera; QĐ180 Đ3.2a (tự luận chia ý); ĐX
- **Phụ thuộc:** US074; US032; US165 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* câu tự luận giới hạn 500 từ *khi* SV gõ *thì* hiện bộ đếm từ, vượt 500 hiện cảnh báo đỏ (chặn hay cho vượt theo cấu hình câu); văn bản lưu cục bộ ngay, gửi server sau 2 giây ngừng gõ và tối đa mỗi 10 giây khi gõ liên tục.
  2. *Cho* SV chèn công thức `x^2+1` qua nút "Công thức" *thì* xem trước hiển thị ngay; *cho* nội dung dán vào có thẻ `<script>` *khi* lưu *thì* thẻ bị loại bỏ (lọc XSS) trước khi tới màn hình chấm của GV.
  3. *Cho* câu cho phép tải ảnh (tối đa 5 ảnh, mỗi ảnh ≤ 10 MB, JPG/PNG/HEIC) *khi* SV chụp bằng camera điện thoại *thì* ảnh được nén còn ≤ 2 MB, có thanh tiến độ, xoay được; *khi* tải ảnh thứ 6 hoặc tệp PDF *thì* bị từ chối với thông báo.
  4. *Cho* cấu hình "thời gian nộp ảnh sau giờ làm bài" = 5 phút *khi* hết giờ làm bài *thì* SV không sửa văn bản được nhưng vẫn tải ảnh trong 5 phút; quá hạn *thì* không nhận.

#### US163 — Kết luận vi phạm và xuất nhật ký hành vi
- **User story:** Là giảng viên, tôi muốn xem dòng thời gian hành vi của sinh viên, kết luận có vi phạm hay không, lập biên bản đề nghị xử lý và xuất nhật ký để người có thẩm quyền xử lý theo quy chế với đủ căn cứ.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 26
- **Nguồn:** TN2.0 (vi phạm, hủy vi phạm); caira (FR-M-001..004, FR-N-003, FR-O); L91/2025; TT08/2025 (thời hạn lưu); ĐX
- **Phụ thuộc:** US108; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* SV có 4 cờ *khi* GV mở dòng thời gian *thì* thấy mọi sự kiện theo thứ tự (vào bài, IP, lưu câu, cờ, nộp, thao tác của GV) với thời điểm server đến giây.
  2. *Cho* GV kết luận "Có vi phạm" và chọn "Lập biên bản đề nghị xử lý" với hình thức đề nghị chọn từ danh mục quy chế (danh mục cấu hình, vd Nhắc nhở / Khiển trách / Cảnh cáo / Đình chỉ), mô tả và minh chứng (ảnh ≤ 5 MB) *khi* lưu *thì* hệ thống sinh "Biên bản đề nghị xử lý vi phạm" (Word/PDF theo mẫu trong thư viện US204) ghi rõ "Hình thức đề nghị — do người có thẩm quyền quyết định" và cờ chuyển "Đã lập biên bản"; *cho* kết luận "Không vi phạm" *thì* cờ chuyển "Đã xem – bỏ qua".
  3. *Cho* biên bản lập nhầm *khi* GV "Hủy biên bản" kèm lý do *thì* biên bản chuyển "Đã hủy", bản ghi gốc vẫn lưu (nhật ký chỉ thêm, không sửa/xóa).
  4. *Cho* bài 150 SV có ≤ 100.000 sự kiện *khi* GV xuất nhật ký hành vi *thì* tệp Excel/CSV gồm thời điểm, mã SV, sự kiện, IP, trình duyệt, chi tiết, người thực hiện, xuất xong trong ≤ 30 giây.
- **Ghi chú:** GV chỉ lập biên bản đề nghị; quyết định hình thức xử lý thuộc cán bộ coi thi/hội đồng có thẩm quyền (phát triển sau ở US196). Nhật ký hành vi lưu tách khỏi nhật ký hệ thống, chỉ GV của bài truy cập (NFR13); thời hạn lưu theo VĐM13.

#### US188 — Làm câu ghép cặp và sắp thứ tự
- **User story:** Là sinh viên, tôi muốn làm câu ghép cặp và sắp thứ tự bằng kéo–thả hoặc chọn từ danh sách để trả lời thuận tiện cả trên máy tính và điện thoại.
- **Actor:** Sinh viên · **Priority:** Could · **Points:** 3 · **Release:** R3 · **Sprint:** 31
- **Nguồn:** caira (MATCHING, ORDERING); BM:Moodle; ĐX
- **Phụ thuộc:** US072; US185
- **Tiêu chí chấp nhận:**
  1. *Cho* câu ghép cặp 4 vế trái, 5 vế phải cấu hình "một–một" *khi* SV ghép 3 cặp *thì* câu lưu 3 cặp (làm một phần) và mỗi vế phải chỉ được dùng 1 lần.
  2. *Cho* câu sắp thứ tự 5 mục trên điện thoại *khi* SV dùng nút ↑/↓ thay cho kéo–thả *thì* thứ tự được cập nhật và lưu như kéo–thả.
  3. *Cho* SV chưa di chuyển mục nào *khi* nộp bài *thì* câu được tính "chưa làm" (thứ tự trộn ban đầu không được coi là đáp án).

### A.10. E10 — Chấm và điểm

#### US083 — Chấm tự động câu chọn đáp án và đúng/sai
- **User story:** Là giảng viên, tôi muốn hệ thống tự chấm câu một đáp án, nhiều đáp án (đúng hết mới có điểm hoặc chấm từng phần) và đúng/sai nhiều ý (thang 0,1/0,25/0,5/1 cấu hình được) để có điểm ngay sau khi sinh viên nộp bài mà không phải chấm tay.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R1 · **Sprint:** 13
- **Nguồn:** QĐ180 Đ3.2b; TN2.0; KTest; caira (10 loại câu + chấm từng phần); BM:Moodle; BM:Azota (phiếu Bộ GD&ĐT 2025); ĐX (nhiều đáp án, đúng/sai)
- **Phụ thuộc:** US030; US031; US055; US076; US137 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* câu một đáp án tối đa 2 điểm, đáp án đúng là B, *khi* SV chọn B *thì* được 2 điểm; SV chọn C hoặc bỏ trống được 0 điểm; không trừ điểm câu sai trừ khi GV bật "trừ điểm câu sai" (hệ số cấu hình) và khi đó điểm cả bài không bao giờ âm.
  2. *Cho* câu nhiều đáp án 1 điểm, đáp án đúng {A, C} trong 5 phương án, *khi* luật là "đúng hết mới có điểm" *thì* SV chọn {A, C} được 1, chọn {A} hoặc {A, C, D} được 0; *khi* luật là "chấm từng phần" (mặc định: mỗi phương án đúng được chọn +1/2, mỗi phương án sai được chọn −1/3, sàn 0) *thì* chọn {A} được 0,5, chọn {A, D} được 0,17 (lưu 0,1667), chọn cả 5 phương án được 0.
  3. *Cho* câu đúng/sai 4 ý tối đa 1 điểm với bảng mặc định (đúng 1 ý 0,1; 2 ý 0,25; 3 ý 0,5; 4 ý 1), *khi* SV đúng 3 ý *thì* được 0,5; *khi* câu có điểm tối đa 2,5 (đề thang 100) *thì* đúng 3 ý được 50% × 2,5 = 1,25; *khi* GV đổi bảng thành 0/0,25/0,5/1 *thì* áp dụng cho lần chấm sau và chấm lại theo US109.
  4. [Từ R2] *Cho* bài có câu chùm 3 câu con (US137), *khi* chấm *thì* mỗi câu con chấm theo dạng của nó, điểm chùm = tổng câu con và dữ liệu lưu ở mức câu con.
  5. *Cho* bài đảo phương án theo mã đề, *khi* chấm *thì* so sánh theo phương án gốc; bài làm lưu: phương án chọn, điểm từng câu, luật chấm và phiên bản đáp án đã dùng.
  6. *Cho* 300 bài × 50 câu đã nộp, *khi* bài kiểm tra đóng (hoặc GV bấm "Chấm") *thì* toàn bộ được chấm trong ≤ 30 giây.
- **Ghi chú:** Luật chấm đặt mặc định ở cấp bài kiểm tra, ghi đè được từng câu. QĐ 180 chỉ quy định TN 1 đáp án đúng (≥4 phương án) → khi hồ sơ Trường tắt "dạng câu cho phép" cho thi KTHP, hệ thống cảnh báo/chặn ở khâu ra đề (US027, US054), bộ chấm vẫn hỗ trợ đủ dạng cho kiểm tra thường xuyên (VĐM06).

#### US084 — Quy đổi thang 100 sang thang 10 và làm tròn
- **User story:** Là giảng viên, tôi muốn điểm trắc nghiệm được chấm trên thang 100 rồi quy đổi sang thang 10 với quy tắc làm tròn cấu hình được để đúng QĐ 180 và khớp quy chế đào tạo.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** QĐ180 Đ3.2b (chấm thang 100, quy đổi thang 10); TN2.0 (quy định thang điểm từ câu–đến câu); ĐX (làm tròn cấu hình)
- **Phụ thuộc:** US083; US016
- **Tiêu chí chấp nhận:**
  1. *Cho* đề 40 câu điểm đều (2,5/100 mỗi câu), SV đúng 33 câu, *khi* chấm *thì* thang 100 = 82,5, thang 10 = 8,25; làm tròn bước 0,1 kiểu "gần nhất, nửa lên" → 8,3; bước 0,25 → 8,25; bước 0,5 → 8,5.
  2. *Cho* đề 30 câu (100/30 điểm mỗi câu), *khi* SV đúng 29 câu *thì* thang 100 lưu 96,6667 và thang 10 = 9,7 (bước 0,1); *khi* đúng 30/30 *thì* điểm đúng bằng 10,0 (không ra 9,9 do sai số làm tròn trung gian).
  3. *Cho* GV khai điểm theo khoảng câu (câu 1–30: 2 điểm; câu 31–40: 4 điểm), *khi* lưu *thì* hệ thống kiểm tổng = 100; tổng khác 100 → chặn với thông báo "Tổng điểm các câu là 96, phải bằng 100".
  4. *Cho* QT đặt mặc định Trường (bước 0,1, "gần nhất, nửa lên") và cờ "GV được đổi", *khi* cờ tắt *thì* GV không sửa được quy tắc làm tròn; bảng điểm bài kiểm tra hiển thị song song điểm thang 100 và thang 10.
- **Ghi chú:** Tùy chọn làm tròn: bước (0,01/0,1/0,25/0,5), kiểu (gần nhất nửa lên/lên/xuống). Áp dụng cho mọi hình thức, không chỉ TN (tự luận chấm thang 10 thì chỉ áp bước làm tròn).

#### US085 — Nhập điểm tự luận giấy theo câu/ý
- **User story:** Là giảng viên, tôi muốn nhập điểm bài tự luận làm trên giấy theo từng câu/ý (nhập tay hoặc Excel) để có điểm tổng chính xác và dữ liệu từng câu cho phân tích và đo CLO.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 7
- **Nguồn:** QĐ180 Đ3.2a; TN2.0 (chấm thi giấy, import điểm); ĐX
- **Phụ thuộc:** US057; US044
- **Tiêu chí chấp nhận:**
  1. *Cho* lưới nhập (dòng = SV, cột = ý của đề SV đã làm), *khi* GV gõ điểm và nhấn Tab/Enter *thì* con trỏ sang ô kế, tổng tự tính; ô vượt điểm tối đa ý có viền đỏ và không lưu được.
  2. *Cho* mẫu Excel sinh sẵn (Mã SV, Họ tên, Mã đề, 1a, 1b, 2a…), *khi* GV nhập tệp có dòng mã SV không thuộc lớp hoặc điểm sai bước *thì* hệ thống báo lỗi theo dòng/cột, không ghi phần lỗi, phần hợp lệ chỉ ghi sau khi GV xác nhận bản xem trước.
  3. *Cho* GV chọn "nhập theo câu" (không chia ý), *khi* lưu *thì* điểm gắn với câu và phân tích CLO dùng CLO của câu.
  4. *Cho* SV vắng, *khi* nhập "V" *thì* bài ghi "Vắng" (khác với 0 điểm) và hiển thị riêng trong bảng điểm.
- **Ghi chú:** Chấm hai vòng cho bài giấy (dựa vào chức năng R2) chuyển sang US215 TC4.

#### US086 — Công bố điểm bài kiểm tra
- **User story:** Là giảng viên, tôi muốn công bố điểm từng bài kiểm tra — thủ công hoặc tự động theo chế độ công bố đã đặt — với phạm vi hiển thị do tôi chọn (điểm, bài làm, đáp án, nhận xét) để sinh viên biết kết quả đúng lúc và đúng chính sách.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** caira (công bố/ẩn kết quả); BM:Moodle (review options); TN2.0; ĐX
- **Phụ thuộc:** US066; US083
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra đã chấm, *khi* GV mở "Công bố" *thì* chọn được phạm vi (điểm tổng / điểm từng câu / bài làm / đáp án đúng / giải thích / nhận xét), thời điểm (ngay hoặc hẹn giờ) và lớp HP (bài nhiều lớp công bố từng lớp); phạm vi mặc định lấy từ mức xem lại của bài (US066); đến thời điểm công bố, SV nhận thông báo trong hệ thống (và email nếu bật) trong ≤ 5 phút.
  2. *Cho* bài chế độ "Tự động khi đóng bài" (US066), *khi* bài đóng lúc 10:00 và mọi bài đã chấm, *thì* hệ thống tự tạo sự kiện công bố lúc 10:00 với phạm vi mặc định; SV nhận thông báo; hạn phúc khảo tính từ 10:00; GV thu hồi được như TC6. *Cho* lúc 10:00 còn bài "Đang chấm" *thì* sự kiện được tạo ngay khi bài cuối cùng chấm xong.
  3. *Cho* bài chế độ "Tự động khi nộp" chỉ gồm câu chấm tự động, *khi* SV nộp lúc 09:12 *thì* hệ thống tạo sự kiện công bố cho riêng SV đó lúc 09:12 với phạm vi mặc định và hạn phúc khảo của SV đó tính từ 09:12.
  4. *Cho* còn bài "Đang chấm", *khi* GV công bố thủ công *thì* bị chặn và liệt kê số bài còn đang chấm.
  5. [Từ R2] *Cho* còn mục OMR mức Chặn (US127) hoặc bài chấm hai vòng chưa thống nhất (US215), *khi* GV công bố *thì* bị chặn và liệt kê số lượng từng loại.
  6. *Cho* điểm đã công bố (thủ công hoặc tự động), *khi* GV thu hồi kèm lý do *thì* SV không còn xem được, nhật ký ghi lại và chế độ tự động không tạo lại sự kiện cho bài đó cho tới khi GV công bố thủ công.
- **Ghi chú:** Đây là nơi duy nhất ghi sự kiện công bố (thời điểm, phạm vi, lớp/SV, người công bố hoặc "tự động"). US066 chỉ lưu chế độ và mức xem lại mặc định; US077 (điểm trên biên nhận), US087 (SV xem kết quả) và US170 (hạn phúc khảo) đều đọc sự kiện này. Hạn phúc khảo luôn tính từ thời điểm của sự kiện công bố, không tính từ lúc nộp.

#### US087 — SV xem điểm, bài làm và nhận xét
- **User story:** Là sinh viên, tôi muốn xem điểm, bài làm, đáp án và nhận xét của các bài kiểm tra đã công bố (trong phạm vi giảng viên cho phép) để biết mình sai ở đâu.
- **Actor:** Sinh viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** caira (che đáp án khỏi dữ liệu gửi SV); BM:Moodle; TN2.0; L91/2025 (chỉ truy cập dữ liệu của mình); ĐX
- **Phụ thuộc:** US086
- **Tiêu chí chấp nhận:**
  1. *Cho* SV đăng nhập, *khi* mở "Kết quả" *thì* thấy các bài kiểm tra của mọi lớp HP mình học với điểm thang 10 nếu đã có sự kiện công bố (US086), "Chưa công bố" nếu chưa.
  2. *Cho* GV không cho xem đáp án, *khi* SV mở chi tiết *thì* giao diện không hiện đáp án và phản hồi API cũng không chứa đáp án (kiểm bằng công cụ mạng của trình duyệt).
  3. [Từ R2] *Cho* bài giấy chấm OMR (US126) và GV cho phép, *khi* SV mở chi tiết *thì* xem được ảnh phiếu đã chấm của chính mình.
  4. *Cho* SV A, *khi* truy cập đường dẫn bài làm của SV B *thì* nhận lỗi 403 và sự kiện được ghi nhật ký.
  5. *Cho* điểm đã thay đổi sau lần công bố đầu do chấm lại (US109), *khi* SV xem *thì* thấy lịch sử điểm kèm lý do ngắn.
  6. [Từ R2] *Cho* điểm đã điều chỉnh do sai đề (US128) hoặc phúc khảo (US171), *khi* SV xem *thì* thấy lịch sử điểm kèm lý do và số ngày còn lại của hạn phúc khảo.

#### US088 — Nhập điểm thành phần ngoài hệ thống
- **User story:** Là giảng viên, tôi muốn nhập điểm cho các thành phần đánh giá không làm trên hệ thống (nhập tay hoặc Excel) để bảng điểm học phần có đủ mọi thành phần.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** TN2.0 (import điểm theo lớp HP); TT56/2026 (HP có ≥ 3 điểm thành phần); ĐX
- **Phụ thuộc:** US021; US013
- **Tiêu chí chấp nhận:**
  1. *Cho* thành phần "Chuyên cần 10%" không gắn bài kiểm tra, *khi* GV nhập trong lưới *thì* điểm 0–10 theo bước cấu hình được lưu; giá trị ngoài khoảng bị chặn.
  2. *Cho* tệp Excel theo mẫu (Mã SV, Họ tên, Điểm, Ghi chú), *khi* nhập *thì* dòng lỗi (mã SV không thuộc lớp, điểm "11" hoặc "abc") được báo theo số dòng; dòng hợp lệ ghi sau xác nhận; SV trong lớp không có trong tệp được liệt kê "Chưa có điểm".
  3. *Cho* thành phần đã có điểm, *khi* nhập lại *thì* bản xem trước hiển thị cũ/mới và lịch sử điểm lưu bản cũ.
  4. *Cho* thành phần đã gắn bài kiểm tra trên hệ thống, *khi* GV cố nhập tay *thì* bị chặn (tránh 2 nguồn điểm) trừ khi GV tách liên kết có lý do.

#### US089 — Bảng điểm học phần theo trọng số
- **User story:** Là giảng viên, tôi muốn bảng điểm học phần tự tính theo trọng số thành phần của đề cương, làm tròn theo cấu hình, cảnh báo thiếu điểm và tách điểm theo phần/khối khi hồ sơ học phần yêu cầu để có điểm học phần chính xác.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** TT56/2026 (điểm HP = Σ điểm thành phần × trọng số); DBS201 §2 (#7), §13 bước 9 (tách điểm khối A và B1+B2); ĐX
- **Phụ thuộc:** US021; US084; US088; US028 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* các thành phần CC 10% = 9,0; GK 30% = 6,5; CK 60% = 7,25, *khi* tính *thì* điểm HP = 0,9 + 1,95 + 4,35 = 7,2 (làm tròn theo cấu hình, mặc định bước 0,1).
  2. *Cho* tổng trọng số các thành phần ≠ 100%, *khi* mở bảng điểm *thì* hệ thống không tính và hiện "Tổng trọng số 90% — kiểm tra đề cương (US021)".
  3. *Cho* thành phần gồm nhiều bài kiểm tra (vd 3 bài thường xuyên), *khi* tính *thì* cách gộp theo cấu hình: trung bình cộng / trung bình theo trọng số con / trung bình n bài cao nhất.
  4. *Cho* SV thiếu điểm một thành phần, *khi* xem *thì* ô trống tô vàng, dòng tóm tắt "5 SV thiếu điểm Giữa kỳ"; ô trống không tự coi là 0; "Vắng" hiển thị riêng (chỉ tính 0 khi GV chọn "tính 0 cho vắng không phép").
  5. *Cho* hồ sơ HP (US028) khai "tách điểm theo phần" cho một thành phần (vd DBS201 "Kiểm tra TN giữa kỳ (thành phần 4)": khối A /60 và khối B1+B2 /40), *khi* xem và xuất *thì* bảng điểm có cột con cho từng phần bên cạnh điểm thành phần.
  6. *Cho* bảng điểm chưa khóa, *khi* điểm bài kiểm tra thay đổi (chấm lại, sai đề, phúc khảo) *thì* bảng điểm HP cập nhật tự động.

#### US090 — Khóa và mở khóa bảng điểm
- **User story:** Là giảng viên, tôi muốn khóa bảng điểm và chỉ mở khóa khi ghi lý do để điểm đã chốt không bị sửa ngoài ý muốn và mọi thay đổi sau đó đều có vết.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** QĐ180 Đ5 (quyền thao tác trong khoảng thời gian xác định); ĐX
- **Phụ thuộc:** US089
- **Tiêu chí chấp nhận:**
  1. *Cho* bảng điểm HP, *khi* GV khóa (toàn bộ hoặc từng thành phần) *thì* mọi thao tác đổi điểm (chấm, nhập, chấm lại, sai đề, phúc khảo) bị chặn kèm thông báo và hệ thống lưu một phiên bản bảng điểm (mã phiên bản, thời điểm).
  2. *Cho* bảng điểm còn ô thiếu điểm, *khi* GV khóa *thì* hiện cảnh báo số ô thiếu và yêu cầu xác nhận lần hai.
  3. *Cho* bảng điểm đã khóa, *khi* GV mở khóa *thì* phải nhập lý do (≥ 20 ký tự), nhật ký ghi lại; khóa lại tạo phiên bản mới và GV so sánh được 2 phiên bản (ô thay đổi được tô).
  4. *Cho* QT đặt hạn nộp điểm học kỳ 15/01/2027, *khi* GV mở khóa bảng điểm sau hạn *thì* hệ thống hiện Cảnh báo "Đã quá hạn nộp điểm 15/01/2027 — thay đổi sau hạn cần báo P. Đào tạo", GV vẫn mở khóa được sau khi nhập lý do (≥ 20 ký tự) và nhật ký ghi lý do kèm cờ "Mở khóa sau hạn"; không có luồng chờ QT duyệt.

#### US091 — Xuất bảng điểm Excel theo mẫu
- **User story:** Là giảng viên, tôi muốn xuất bảng điểm ra Excel theo mẫu của Phòng Đào tạo để nộp mà không phải nhập lại.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** TN2.0; ĐX (mẫu Phòng Đào tạo)
- **Phụ thuộc:** US089; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* mẫu .xlsx "Bảng điểm P. Đào tạo" trong thư viện mẫu xuất (US204) (ánh xạ cột STT, Mã SV, Họ tên, Ngày sinh, Lớp, các điểm thành phần, Điểm HP, Ghi chú; phần đầu: HP, lớp HP, học kỳ, GV), *khi* GV xuất *thì* tệp mở được bằng Excel không báo lỗi và đúng thứ tự cột của mẫu.
  2. *Cho* bảng điểm chưa khóa, *khi* xuất *thì* tệp có dòng "BẢN NHÁP — chưa khóa"; đã khóa thì ghi mã phiên bản và thời điểm khóa.
  3. *Cho* GV chọn "Chi tiết", *khi* xuất *thì* nhận thêm bảng điểm từng câu/ý kèm mã đề của từng bài kiểm tra và bản PDF bảng điểm có chỗ ký.
  4. *Cho* thư viện chưa có mẫu bảng điểm, *khi* xuất *thì* dùng mẫu mặc định của hệ thống kèm cảnh báo "Đang dùng mẫu mặc định"; có mẫu thì chân trang ghi số phiên bản mẫu.

#### US109 — Chấm lại khi đổi luật chấm hoặc đáp án
- **User story:** Là giảng viên, tôi muốn chấm lại toàn bộ bài khi tôi đổi luật chấm hoặc đáp án, hoặc cho điểm tối đa mọi sinh viên ở một câu sai, có xem trước điểm cũ/mới, để sửa sai sót mà không phải chấm từng bài.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** QĐ180 Đ6c (sau thi phát hiện sai sót → điều chỉnh thang điểm cho hợp lý); caira; BM:Moodle (Regrade, dry run); TN2.0; ĐX
- **Phụ thuộc:** US083
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đã chấm, GV đổi luật câu nhiều đáp án từ "đúng hết" sang "từng phần", *khi* bấm "Xem trước chấm lại" *thì* hiện số bài thay đổi và bảng Mã SV – điểm cũ – điểm mới – chênh lệch; chưa có điểm nào bị ghi.
  2. *Cho* bản xem trước, *khi* GV xác nhận kèm lý do (≥ 10 ký tự) *thì* điểm mới được ghi, lịch sử điểm lưu bản cũ; nếu điểm đã công bố, SV có điểm thay đổi nhận thông báo.
  3. *Cho* bảng điểm đã khóa, *khi* GV mở chấm lại *thì* nút bị vô hiệu với thông báo "Bảng điểm đã khóa — cần mở khóa (US090)".
  4. *Cho* bài có cả câu tự động và câu tự luận chấm tay, *khi* chấm lại *thì* chỉ câu tự động được tính lại, điểm tự luận giữ nguyên.
  5. *Cho* đề 40 câu (2,5/100 mỗi câu) có câu gốc Q12 phát hiện sai sau khi chấm, *khi* GV chọn "Cho điểm tối đa tất cả SV ở câu Q12" kèm lý do (≥ 10 ký tự) *thì* bản xem trước cho thấy mọi SV (kể cả SV bỏ trống hoặc chọn sai Q12) nhận đủ 2,5 điểm ở Q12 trên mọi mã đề chứa Q12 — vd SV đúng 30 câu khác và sai Q12: 75,0 → 77,5 (thang 10: 7,5 → 7,8 với bước 0,1); sau xác nhận, lịch sử điểm ghi nguồn "Điều chỉnh sai đề — QĐ 180 Đ6c".
- **Ghi chú:** TC5 là cách (c) "cho điểm tối đa tất cả SV" của US128, có sẵn từ R1 để đáp ứng QĐ 180 Đ6c khi R1 đã tổ chức thi online; các cách còn lại (chấp nhận thêm đáp án, loại câu và chia lại điểm, điều chỉnh theo vị trí trong mã đề, câu tự luận) và biên bản điều chỉnh ở US128, US129 (R2). Xếp Must R1.

#### US110 — Nhập bài làm TN giấy từ tệp kết quả
- **User story:** Là giảng viên, tôi muốn nhập tệp phương án sinh viên đã chọn của bài trắc nghiệm giấy (xuất từ máy chấm khác) để hệ thống chấm theo đáp án mã đề và phân tích câu hỏi khi chưa dùng OMR tích hợp.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 14
- **Nguồn:** TN2.0 (chấm thi giấy); BM:Azota; ĐX
- **Phụ thuộc:** US083; US055
- **Tiêu chí chấp nhận:**
  1. *Cho* tệp Excel/CSV cột Mã SV, Mã đề, C1…Cn (giá trị A–E, rỗng, nhiều ký tự "AC" cho câu nhiều đáp án, chuỗi "ĐSĐĐ" cho câu đúng/sai), *khi* nhập *thì* hệ thống ánh xạ từng cột về câu gốc theo mã đề và chấm theo US083.
  2. *Cho* dòng có mã đề không tồn tại, số cột khác số câu của mã đề hoặc ký tự lạ, *khi* nhập *thì* dòng đó bị từ chối với thông báo theo số dòng; các dòng khác vẫn nhập được sau xác nhận.
  3. *Cho* nhập thành công 120 bài, *khi* mở phân tích câu (US093) *thì* mỗi câu gốc có N = 120 và đủ phương án đã chọn của từng SV (không chỉ tổng điểm); dữ liệu này cũng dùng cho phân tích nhiễu US174 từ R2.
- **Ghi chú:** Xếp Must R1 vì đây là đường duy nhất ở R1 để kênh giấy trắc nghiệm có dữ liệu từng câu (MT4); OMR tích hợp có từ R2 (US124 – US127).

#### US124 — Cấu hình mẫu phiếu trả lời OMR
- **User story:** Là giảng viên, tôi muốn chọn hoặc tạo mẫu phiếu trả lời OMR khớp cấu trúc đề (số câu, dạng câu, mã sinh viên, mã đề) và xuất phiếu trắng theo đề để phiếu in ra được máy nhận dạng chính xác.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 21
- **Nguồn:** BM:OMRChecker (template bố cục ô); BM:Azota (phiếu Bộ GD&ĐT 2025); ĐX
- **Phụ thuộc:** US055
- **Tiêu chí chấp nhận:**
  1. *Cho* thư viện mẫu, *khi* GV tạo bài kiểm tra giấy *thì* có sẵn ít nhất 2 mẫu: "DAU chuẩn" (tới 120 câu một đáp án, 4 hoặc 5 phương án) và "kiểu phiếu Bộ GD&ĐT 2025" (Phần I một đáp án, Phần II đúng/sai 4 ý, Phần III trả lời ngắn 4 ký tự gồm "−", ",", 0–9).
  2. *Cho* mẫu có 4 dấu định vị góc, vùng mã SV (số chữ số theo cấu hình QT), vùng mã đề 3 chữ số và mã QR (mã bài kiểm tra + số trang), *khi* đề có 45 câu mà mẫu chỉ có 40 ô *thì* chặn với thông báo "Mẫu phiếu không đủ ô cho 45 câu".
  3. *Cho* mẫu đã chọn, *khi* GV bấm "Xem trước" *thì* thấy PDF A4 có các vùng ô nằm đúng tọa độ của định nghĩa mẫu (sai lệch ≤ 1 mm khi in tỷ lệ 100%); định nghĩa mẫu xuất/nhập được dạng JSON để dùng lại.
  4. *Cho* đề 40 câu có 4 mã đề 101, 102, 103, 104 (US055), *khi* GV bấm "Xuất phiếu trắng theo đề" *thì* nhận PDF A4 phiếu không cá nhân hóa có đúng 40 ô câu, vùng tô mã SV, vùng tô mã đề và dòng in "Mã đề hợp lệ: 101, 102, 103, 104"; danh sách mã đề hợp lệ được lưu cùng phiếu để bước nhận dạng đối chiếu.
- **Ghi chú:** Phiếu trắng theo đề dùng được mà không cần xếp phòng; in phiếu cá nhân hóa theo SV (in sẵn họ tên, mã SV, QR) thuộc US160 và dùng mẫu của US này. Priority Must đồng bộ với overrides.json (chuỗi OMR của R2).

#### US125 — Tải ảnh phiếu hàng loạt và căn chỉnh
- **User story:** Là giảng viên, tôi muốn tải hàng loạt ảnh quét/chụp phiếu trả lời (PDF, JPG, PNG, ZIP) để hệ thống tự căn chỉnh và lưu ảnh gốc, giúp chấm nhanh lớp đông và có minh chứng khi phúc khảo.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 21
- **Nguồn:** BM:OMRChecker (CropOnMarkers, căn chỉnh); BM:Azota (chụp bằng điện thoại); TT08/2025 (lưu minh chứng); ĐX
- **Phụ thuộc:** US124
- **Tiêu chí chấp nhận:**
  1. *Cho* GV tải PDF nhiều trang, ảnh JPG/PNG hoặc ZIP (tối đa 1.000 trang hoặc 500 MB mỗi lô), *khi* tải xong *thì* hệ thống tách trang, xử lý nền và hiển thị tiến độ ("Đã xử lý 230/412").
  2. *Cho* mỗi trang, *khi* xử lý *thì* hệ thống tìm 4 dấu định vị, nắn phối cảnh, xoay 90°/180° nếu cần và đọc QR; trang thuộc bài kiểm tra khác bị loại khỏi lô với thông báo "Phiếu không thuộc bài kiểm tra này".
  3. *Cho* trang không tìm đủ dấu định vị hoặc ảnh quá mờ/tối (điểm chất lượng dưới ngưỡng), *khi* xử lý *thì* trang vào hàng đợi soát với lý do "Không căn chỉnh được" và GV có thể tải ảnh thay thế cho đúng trang đó.
  4. *Cho* ảnh gốc, *khi* lưu *thì* giữ nguyên chất lượng, gắn mã lô, người tải, thời điểm, mã băm SHA-256; không ai xóa được trước hạn lưu trữ (US172); tệp trùng mã băm bị bỏ qua với cảnh báo.

#### US126 — Nhận dạng phiếu và chấm theo mã đề
- **User story:** Là giảng viên, tôi muốn hệ thống nhận dạng mã sinh viên, mã đề và phương án tô trên phiếu rồi chấm theo đáp án của mã đề để có điểm và dữ liệu từng câu của bài thi giấy.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R2 · **Sprint:** 21
- **Nguồn:** BM:OMRChecker (ngưỡng độ đậm toàn cục/cục bộ); TN2.0 (chấm thi giấy); QĐ180 Đ5 (đáp án theo mã đề); ĐX
- **Phụ thuộc:** US125; US083; US055
- **Tiêu chí chấp nhận:**
  1. *Cho* trang đã căn chỉnh, *khi* nhận dạng *thì* mỗi ô được phân loại "tô / không tô / mờ" theo ngưỡng độ đậm tự tính từ biểu đồ độ sáng của phiếu (GV chỉnh được); hệ thống đọc mã SV, mã đề và phương án từng câu.
  2. *Cho* mã SV khớp DS của bài kiểm tra và mã đề tồn tại, *khi* nhận dạng xong *thì* phiếu được chấm theo đáp án mã đề đó bằng luật US083, ánh xạ về câu gốc, tạo bài làm có phương án đã chọn từng câu.
  3. *Cho* bộ kiểm thử 100 phiếu quét 300 dpi có đáp án chuẩn, *khi* chạy nhận dạng *thì* tỷ lệ ô đọc đúng ≥ 99,5% (không tính ô đã đẩy vào hàng đợi); với phiếu chụp điện thoại đúng hướng dẫn ≥ 98%.
  4. *Cho* phiếu đã chấm, *khi* GV mở *thì* thấy ảnh "đã chấm" (ô đúng xanh, ô sai đỏ, đáp án đúng khoanh) cạnh ảnh gốc.
  5. *Cho* lô đã xử lý xong, *khi* xem báo cáo lô *thì* thấy số phiếu chấm xong, số phiếu vào hàng đợi và danh sách SV có trong DS nhưng không có phiếu.
  6. *Cho* lô 1.000 trang quét 300 dpi, *khi* GV bấm "Xử lý lô" *thì* thông lượng căn chỉnh + nhận dạng + chấm ≥ 60 trang/phút mỗi tiến trình xử lý và cả lô xong trong ≤ 20 phút (NFR04); tiến độ và thời gian còn lại ước tính hiển thị trong lúc chạy.
- **Ghi chú:** Máy không tự quyết ô "mờ" — luôn đẩy sang hàng đợi soát (US127). Dịch vụ nhận dạng dự kiến viết Python (OpenCV, tham khảo OMRChecker – MIT).

#### US127 — Hàng đợi soát tay phiếu OMR
- **User story:** Là giảng viên, tôi muốn một hàng đợi soát tay các phiếu có ô mờ, tô kép, bỏ trống, mã sinh viên sai hoặc trùng bài, sửa có ghi nhật ký, để không có điểm sai do máy đọc nhầm.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R2 · **Sprint:** 21
- **Nguồn:** BM:OMRChecker (tệp MultiMarked/Error cần xử lý tay); ĐX
- **Phụ thuộc:** US126
- **Tiêu chí chấp nhận:**
  1. *Cho* lô đã nhận dạng, *khi* mở hàng đợi *thì* mục được phân loại theo lý do: ô mờ; tô kép ở câu một đáp án; mã SV không đọc được / không có trong lớp; hai phiếu cùng mã SV (trùng bài); mã đề không đọc được / không tồn tại; không căn chỉnh được (mức **Chặn**); bỏ trống (mức **Thông tin**, không bắt soát). Lọc được theo lý do.
  2. *Cho* một mục, *khi* GV mở *thì* thấy vùng ảnh liên quan phóng to kèm giá trị máy đọc; GV chọn giá trị đúng (vd câu 17 = "B" hoặc "Không hợp lệ") và lưu → phiếu được chấm lại ngay; nhật ký ghi người sửa, thời điểm, giá trị cũ → mới.
  3. *Cho* hai phiếu cùng mã SV, *khi* GV chọn phiếu giữ lại *thì* phiếu còn lại chuyển "Bỏ" (ảnh vẫn được lưu).
  4. *Cho* còn ≥ 1 mục mức Chặn, *khi* GV công bố điểm *thì* bị chặn với thông báo "Còn 3 phiếu chưa soát".
  5. *Cho* mỗi lô, *khi* xem báo cáo *thì* thấy tỷ lệ phiếu vào hàng đợi, tỷ lệ ô GV phải sửa, phân theo lý do; so sánh được giữa các lô (quét và chụp).

#### US128 — Đánh dấu câu sai đề và tính lại điểm
- **User story:** Là giảng viên, tôi muốn đánh dấu câu sai đề và chọn cách xử lý (đổi đáp án, chấp nhận nhiều đáp án, cho điểm tất cả, loại câu và chia lại điểm) để hệ thống tính lại điểm đúng QĐ 180 Điều 6.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 8 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** QĐ180 Đ6c (sau thi phát hiện sai sót → điều chỉnh thang điểm cho hợp lý); TN2.0 (cập nhật điểm sai đề); BM:Moodle (regrade); ĐX (4 cách xử lý)
- **Phụ thuộc:** US083; US109; US055
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra đã chấm, *khi* GV đánh dấu câu sai theo câu gốc *thì* điều chỉnh áp cho mọi mã đề chứa câu đó; *khi* đánh dấu theo vị trí trong một mã đề (lỗi trộn đề) *thì* chỉ áp cho mã đề đó.
  2. *Cho* 4 cách xử lý: (a) đổi đáp án; (b) chấp nhận thêm đáp án; (c) cho điểm tối đa tất cả SV (mặc định cả SV bỏ trống, tùy chọn); (d) loại câu và chia lại điểm — *khi* chọn (d) cho đề 40 câu (2,5/100 mỗi câu) *thì* mỗi câu còn lại = 100/39 ≈ 2,5641; SV đúng 30/39 câu còn lại = 76,92 → 7,7 (bước 0,1).
  3. *Cho* câu tự luận, *khi* điều chỉnh *thì* hỗ trợ (c) cho điểm tối đa ý/câu và (d) loại ý và chia lại theo tỷ lệ để tổng đề vẫn là 10.
  4. *Cho* nhiều điều chỉnh trên cùng bài, *khi* áp *thì* điểm luôn tính lại từ bài làm gốc theo toàn bộ điều chỉnh đang hiệu lực; GV hoàn tác được một điều chỉnh (có lý do).
  5. *Cho* bảng điểm đã khóa, *khi* GV mở chức năng *thì* yêu cầu mở khóa có lý do trước (US090).
  6. *Cho* điều chỉnh đã áp, *khi* lưu *thì* câu gốc được gắn cờ "Phát hiện sai trong <học kỳ>" và hệ thống đề xuất chuyển câu sang "Tạm khóa" trong NHCH (GV xác nhận — US035).
- **Ghi chú:** Cách (c) cho câu trắc nghiệm đã có từ R1 ở US109 TC5; US này bổ sung (a), (b), (d), điều chỉnh theo vị trí trong mã đề và câu tự luận.

#### US129 — Bảng điểm cũ/mới và hồ sơ sai đề
- **User story:** Là giảng viên, tôi muốn xem bảng điểm cũ/mới, ghi lý do kèm minh chứng và xuất biên bản khi điều chỉnh sai đề để có hồ sơ giải trình đầy đủ.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 3 · **Release:** R2 · **Sprint:** 22
- **Nguồn:** TN2.0 (cột điểm cũ/mới); QĐ180 Đ6c; ĐX
- **Phụ thuộc:** US128; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* một điều chỉnh chưa áp, *khi* GV xem trước *thì* thấy bảng Mã SV – Họ tên – Mã đề – Điểm cũ – Điểm mới – Chênh lệch và tóm tắt (vd "56/120 SV thay đổi; TB 6,4 → 6,6"), lọc được SV thay đổi.
  2. *Cho* màn hình xác nhận, *khi* thiếu lý do (≥ 20 ký tự) hoặc thiếu ít nhất 1 tệp minh chứng (PDF/ảnh) *thì* nút "Áp dụng" bị vô hiệu.
  3. *Cho* điều chỉnh đã áp, *khi* GV bấm "Xuất biên bản" *thì* nhận Word/PDF "Biên bản điều chỉnh điểm do sai sót đề" theo mẫu trong thư viện mẫu xuất (US204) gồm câu, mã đề, cách xử lý, lý do, bảng cũ/mới, chỗ ký.
  4. *Cho* điểm đã công bố, *khi* áp *thì* SV có điểm đổi nhận thông báo (vd "Điểm bài Giữa kỳ được điều chỉnh do sai sót đề: 6,2 → 6,5") và lịch sử điểm của SV liên kết tới hồ sơ điều chỉnh.

#### US164 — Chấm trả lời ngắn và điền số
- **User story:** Là giảng viên, tôi muốn hệ thống chấm câu trả lời ngắn/điền khuyết bằng so khớp chuỗi đã chuẩn hóa và câu điền số theo dung sai để không phải chấm tay các câu có đáp án xác định.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 27
- **Nguồn:** caira (điền khuyết, điền số); BM:Moodle (Short answer, Numerical); BM:Azota (Phần III phiếu 2025); ĐX
- **Phụ thuộc:** US083; US136
- **Tiêu chí chấp nhận:**
  1. *Cho* câu có các đáp án chấp nhận "khóa chính" (100%) và "primary key" (100%), tùy chọn "không phân biệt hoa/thường" bật, *khi* SV nhập "  Khóa  Chính " *thì* sau chuẩn hóa (bỏ khoảng trắng thừa, Unicode NFC) được tính đúng; *khi* tùy chọn "bỏ dấu tiếng Việt" tắt (mặc định) *thì* "khoa chinh" bị tính sai.
  2. *Cho* câu số có đáp án 3,14 và dung sai tuyệt đối ±0,01, *khi* SV nhập "3.15" hoặc "3,15" *thì* đúng, nhập "3,16" thì sai; *cho* đáp án 250 với dung sai tương đối 1%, *thì* mọi giá trị trong [247,5; 252,5] được tính đúng; nhập chữ ("ba") được 0 và gắn nhãn "không hợp lệ".
  3. *Cho* bài đã chấm, *khi* GV mở "Câu trả lời chưa khớp" *thì* thấy các câu trả lời gom theo giá trị (vd "PK" – 12 SV); *khi* GV chấp nhận "PK" với 100% *thì* 12 bài được chấm lại và ghi lịch sử điểm.
  4. *Cho* câu điền khuyết 3 chỗ trống, *khi* chấm *thì* mỗi chỗ trống chấm riêng theo tỷ lệ điểm khai báo, điểm câu = tổng.

#### US165 — Chấm tự luận online theo ý
- **User story:** Là giảng viên, tôi muốn chấm bài tự luận làm online trên máy theo từng ý (bước 0,1, không vượt điểm tối đa ý, có nhận xét, chấm ẩn danh tùy chọn) để chấm nhanh, nhất quán và có dữ liệu từng ý cho phân tích CLO.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 27
- **Nguồn:** QĐ180 Đ3.2a (ý nhỏ nhất 0,1 điểm); VKU (số phách – chấm ẩn danh); BM:Moodle (manual grading theo câu); BM:Inspera; caira; ĐX (chấm ẩn danh trên máy, chấm theo câu)
- **Phụ thuộc:** US032; US057; US162; US084
- **Tiêu chí chấp nhận:**
  1. *Cho* câu 3 gồm ý 3a (tối đa 1,0) và 3b (1,5), *khi* GV mở màn hình chấm *thì* bài SV hiển thị bên trái, đáp án–biểu điểm từng ý bên phải; nhập 3a = 0,7 được lưu; nhập 1,2 bị chặn "Vượt điểm tối đa của ý (1,0)"; nhập 0,75 khi bước 0,1 bị chặn "Điểm phải là bội số của 0,1".
  2. *Cho* chế độ "chấm theo câu", *khi* GV chấm câu 3 *thì* hệ thống chuyển lần lượt qua câu 3 của mọi SV và hiện tiến độ "Câu 3: 45/60 bài".
  3. *Cho* GV bật "chấm ẩn danh", *khi* chấm *thì* tên/mã SV được thay bằng mã phách ngẫu nhiên (vd P-0371), thứ tự bài bị xáo trộn; danh tính chỉ hiện sau khi GV bấm "Hoàn tất chấm" cho cả bài kiểm tra.
  4. *Cho* GV nhập nhận xét cho ý/câu/bài (≤ 2.000 ký tự), *khi* rời ô *thì* tự lưu; *khi* mất mạng *thì* lưu cục bộ và gửi lại khi có mạng, không mất điểm đã nhập.
  5. *Cho* bài còn ý chưa có điểm, *khi* xem danh sách *thì* bài ở trạng thái "Đang chấm" và không được công bố; bài đủ điểm mọi ý chuyển "Đã chấm".
- **Ghi chú:** Bước điểm cấu hình (0,1/0,25/0,5), mặc định 0,1 theo QĐ 180. Thư viện nhận xét dùng lại được. Mã phách ở đây chỉ dùng khi chấm trên máy; số phách bài giấy thuộc US196.

#### US166 — Phân công đồng chấm
- **User story:** Là giảng viên, tôi muốn phân công bài hoặc câu cho giảng viên cộng tác cùng chấm và theo dõi tiến độ từng người để chấm xong đúng hạn các bài kiểm tra đông sinh viên.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 27
- **Nguồn:** VKU (2 cán bộ chấm); BM:Inspera (phân câu cho người chấm); ĐX
- **Phụ thuộc:** US165; US011; US085 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* GV chủ mời 2 GV cộng tác của học phần (US011), *khi* phân công theo SV (chia đều hoặc theo danh sách) hoặc theo câu (GV A chấm câu 1–2, GV B chấm câu 3) *thì* mỗi GV chỉ thấy bài/câu được phân và tiến độ của mình; GV không được phân mở bài *thì* nhận 403.
  2. *Cho* 120 bài chia đều cho GV A và GV B, *khi* GV chủ mở bảng tiến độ *thì* thấy "GV A: 45/60 — GV B: 60/60" và tổng "105/120 bài đã chấm"; bài kiểm tra chỉ chuyển "Đã chấm" khi đủ 120 bài.
  3. *Cho* GV B được rút khỏi phân công khi còn 15 bài chưa chấm, *khi* GV chủ bấm "Phân lại" cho GV C *thì* 15 bài chuyển sang GV C, các điểm GV B đã nhập giữ nguyên và lịch sử điểm ghi đúng người chấm.
- **Ghi chú:** Áp cho bài tự luận chấm online (US165) và bài giấy nhập điểm theo ý (US085). Chấm hai vòng độc lập và xử lý chênh lệch tách sang US215.

#### US167 — Chấm vấn đáp trên thiết bị di động
- **User story:** Là giảng viên, tôi muốn chấm vấn đáp từng câu trên điện thoại/máy tính bảng (1–2 giảng viên) để ghi điểm ngay tại phòng thi thay cho phiếu giấy.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 27
- **Nguồn:** QĐ180 Đ3.2c, Đ5 (phiếu vấn đáp); VKU (phiếu chấm vấn đáp: từng câu, điểm tối đa, điểm); ĐX
- **Phụ thuộc:** US117; US161; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* màn hình rộng ≥ 360 px, *khi* GV chọn SV theo lịch *thì* thấy phiếu SV đã bốc (≥ 2 câu), mỗi câu có gợi ý đáp án–biểu điểm, ô điểm (bước cấu hình, không vượt điểm tối đa câu) và ô nhận xét; tổng tự tính.
  2. *Cho* 2 GV cùng chấm, *khi* mỗi GV nhập trên thiết bị riêng *thì* không thấy điểm của nhau cho đến khi cả hai bấm "Xác nhận"; điểm cuối = trung bình 2 GV, hoặc điểm thống nhất nếu chênh lệch > ngưỡng (mặc định 1,0) — cấu hình.
  3. *Cho* mất mạng khi đang chấm, *khi* GV tiếp tục nhập và tải lại trang *thì* điểm vẫn còn (lưu cục bộ) và được gửi lên khi có mạng.
  4. *Cho* phiếu đã xác nhận, *khi* GV muốn sửa *thì* phải nhập lý do (ghi lịch sử điểm); *khi* kết thúc buổi *thì* xuất được PDF phiếu chấm cả buổi có chỗ ký theo mẫu trong thư viện mẫu xuất (US204).
  5. *Cho* SV vắng, *khi* GV đánh dấu *thì* ghi "Vắng" (khác 0 điểm).

#### US168 — Chấm theo rubric từng tiêu chí
- **User story:** Là giảng viên, tôi muốn chấm đồ án/tiểu luận/thực hành/thuyết trình theo từng tiêu chí rubric (chọn mức, điểm trong khoảng, nhận xét) trong khi xem sản phẩm sinh viên đã nộp để điểm minh bạch và đo được CLO theo tiêu chí.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 27
- **Nguồn:** QĐ180 Đ3.1a (không lập NHCH cho đồ án/tiểu luận/thực hành); VKU (rubric 4 mức, phiếu chấm rubric); BM:WISEflow; BM:Canvas (outcome ở mức rubric); ĐX
- **Phụ thuộc:** US119; US121; US123
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đã nộp, *khi* GV mở màn hình chấm *thì* bên trái xem trực tiếp sản phẩm (PDF/ảnh/video; tệp khác tải về; đường link mở tab mới) kèm thời điểm nộp và cờ "Nộp trễ"; bên phải là rubric với 4 mức và mô tả mỗi tiêu chí.
  2. *Cho* tiêu chí có mức Khá = 7,0–8,4, *khi* GV chọn mức Khá *thì* điểm gợi ý là cận dưới hoặc điểm giữa khoảng (cấu hình) và GV chỉnh trong khoảng; nhập 8,6 bị chặn "Ngoài khoảng mức Khá (7,0–8,4)".
  3. *Cho* rubric 2 tiêu chí trọng số 40% và 60% được chấm 8,0 và 6,5, *khi* lưu *thì* điểm bài = 0,4 × 8,0 + 0,6 × 6,5 = 7,1.
  4. *Cho* bài chấm bởi nhiều GV (hội đồng đồ án/thuyết trình), *khi* đủ số GV chấm *thì* điểm cuối = trung bình các GV (mặc định) và hiển thị độ lệch giữa các GV; chưa đủ GV → "Đang chấm".
  5. *Cho* tiêu chí gắn CLO/PI, *khi* lưu *thì* điểm được lưu theo tiêu chí để E11 đo CLO; nhận xét từng tiêu chí và nhận xét chung được lưu và hiển thị cho SV theo chính sách công bố.

#### US169 — Chấm nhóm và điều chỉnh điểm cá nhân
- **User story:** Là giảng viên, tôi muốn chấm bài nhóm một lần rồi điều chỉnh điểm cá nhân từng thành viên có lý do để phản ánh đúng mức đóng góp.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** VKU (rubric cho nhóm SV); BM:Canvas (group assignment); ĐX
- **Phụ thuộc:** US168; US133
- **Tiêu chí chấp nhận:**
  1. *Cho* bài nhóm, *khi* GV chấm rubric một lần cho nhóm *thì* điểm nhóm được gán cho mọi thành viên.
  2. *Cho* cách điều chỉnh cấu hình theo bài (± điểm, giới hạn mặc định ±2,0; hoặc hệ số đóng góp 0,0–1,2; hoặc chấm riêng các tiêu chí đánh dấu "cá nhân"), *khi* nhóm 8,0 và SV A hệ số 0,8 *thì* SV A = 6,4; SV B +1,0 → 9,0; nhập hệ số 1,3 bị chặn; điểm cuối luôn kẹp trong [0; 10].
  3. *Cho* GV điều chỉnh điểm cá nhân, *khi* lưu mà không nhập lý do *thì* bị chặn.
  4. *Cho* SV đổi nhóm sau khi đã chấm, *khi* mở bảng điểm *thì* hiện cảnh báo "SV X đổi nhóm sau khi chấm".

#### US170 — SV gửi yêu cầu phúc khảo
- **User story:** Là sinh viên, tôi muốn gửi yêu cầu phúc khảo trong hạn, chỉ rõ câu/ý và lý do, để được xem xét lại điểm khi thấy chưa hợp lý.
- **Actor:** Sinh viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** TN2.0 (phúc khảo trên máy); ĐX
- **Phụ thuộc:** US086; US087
- **Tiêu chí chấp nhận:**
  1. *Cho* bài đã công bố và còn trong hạn (mặc định 7 ngày kể từ thời điểm của sự kiện công bố ở US086, QT/GV cấu hình), *khi* SV chọn ≥ 1 câu/ý, nhập lý do (≥ 20 ký tự), đính kèm tùy chọn (≤ 5 MB) và gửi *thì* nhận mã yêu cầu và trạng thái "Đã gửi"; GV nhận thông báo.
  2. *Cho* đã quá hạn, *khi* SV mở bài *thì* nút "Phúc khảo" bị vô hiệu kèm dòng "Đã hết hạn phúc khảo ngày dd/mm/yyyy".
  3. *Cho* giới hạn 1 yêu cầu/bài (cấu hình), *khi* SV gửi yêu cầu thứ hai *thì* bị chặn; SV rút được yêu cầu khi GV chưa bắt đầu xử lý.
  4. *Cho* yêu cầu đã gửi, *khi* SV theo dõi *thì* thấy trạng thái Đã gửi / Đang xử lý / Đã có kết quả.

#### US171 — GV xử lý phúc khảo
- **User story:** Là giảng viên, tôi muốn xử lý yêu cầu phúc khảo (xem bài, chấm lại câu/ý, kết luận, thông báo sinh viên) với lịch sử điểm đầy đủ để giải quyết đúng hạn và minh bạch.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** TN2.0 (phúc khảo trên máy); ĐX
- **Phụ thuộc:** US170; US090
- **Tiêu chí chấp nhận:**
  1. *Cho* các yêu cầu, *khi* GV mở danh sách *thì* thấy SV, câu/ý, lý do, ngày gửi, hạn xử lý (mặc định 10 ngày); yêu cầu còn ≤ 2 ngày tô cam, quá hạn tô đỏ.
  2. *Cho* một yêu cầu, *khi* GV mở *thì* xem được bài làm/ảnh phiếu gốc/sản phẩm, điểm từng ý và nhận xét cũ; GV chấm lại câu/ý được yêu cầu và chọn kết luận "Giữ nguyên" hoặc "Thay đổi" kèm giải trình bắt buộc.
  3. *Cho* kết luận "Thay đổi", *khi* lưu *thì* điểm bài và bảng điểm HP cập nhật, lịch sử điểm ghi nguồn "Phúc khảo #mã"; nếu bảng điểm đã khóa thì phải mở khóa có lý do trước.
  4. *Cho* kết quả đã lưu, *khi* hoàn tất *thì* SV nhận thông báo gồm điểm cũ, điểm mới và giải trình; GV xuất được danh sách phúc khảo ra Excel.
- **Ghi chú:** Việc điểm phúc khảo có được thấp hơn điểm cũ hay không là cấu hình (mặc định cho phép và hiện cảnh báo khi giảm) — chờ quy chế DAU (VĐM12).

#### US172 — Lưu trữ bài làm theo thời hạn quy định
- **User story:** Là quản trị hệ thống, tôi muốn đặt thời hạn lưu trữ bài làm, ảnh phiếu, sản phẩm và bảng điểm theo TT 08/2025 và chặn xóa trước hạn để đáp ứng quy định lưu trữ và bảo vệ dữ liệu cá nhân.
- **Actor:** Quản trị hệ thống · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** TT08/2025 (bài thi hết HP lưu đến hết khóa học; bảng điểm lưu dài hạn); L91/2025 (thời hạn lưu, xóa khi hết mục đích); ĐX
- **Phụ thuộc:** US125; US013
- **Tiêu chí chấp nhận:**
  1. *Cho* màn hình cấu hình, *khi* QT đặt thời hạn theo loại dữ liệu (bài làm online, ảnh phiếu OMR, sản phẩm rubric, phiếu chấm, lịch sử điểm → "đến hết khóa học + n tháng"; bảng điểm → theo TT 08/2025) *thì* mọi bài kiểm tra mới áp dụng thời hạn đó.
  2. *Cho* dữ liệu chưa đến hạn, *khi* bất kỳ ai (kể cả GV chủ bài) thử xóa bài làm, ảnh gốc hoặc lịch sử điểm *thì* không có nút xóa và API trả 403.
  3. *Cho* dữ liệu đến hạn, *khi* chạy tác vụ hằng tháng *thì* hệ thống lập danh sách "Đến hạn hủy"; QT xác nhận → dữ liệu cá nhân bị xóa/ẩn danh và sinh biên bản hủy (danh sách, thời điểm, người thực hiện).
  4. *Cho* GV chọn một bài kiểm tra, *khi* bấm "Xuất gói hồ sơ" *thì* nhận ZIP gồm PDF bài làm/ảnh phiếu từng SV, bảng điểm, lịch sử điều chỉnh.
- **Ghi chú:** "Hết khóa học" xác định theo khóa tuyển của SV; thiếu thông tin khóa → dùng thời hạn mặc định QT đặt (VĐM13).

#### US189 — Chấm ghép cặp và sắp thứ tự
- **User story:** Là giảng viên, tôi muốn chọn luật chấm cho câu ghép cặp và sắp thứ tự (đúng hết hoặc từng phần theo cặp, vị trí, dãy con) để điểm phản ánh mức hiểu một phần của sinh viên.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 5 · **Release:** R3 · **Sprint:** 31
- **Nguồn:** caira (ghép cặp, sắp thứ tự); BM:Moodle (Ordering: all-or-nothing, relative to correct position, relative to next, longest ordered subset); ĐX
- **Phụ thuộc:** US083; US185
- **Tiêu chí chấp nhận:**
  1. *Cho* câu ghép 4 cặp tối đa 1 điểm, *khi* SV ghép đúng 3 cặp *thì* luật "theo cặp" cho 0,75, luật "đúng hết" cho 0.
  2. *Cho* thứ tự đúng A-B-C-D-E tối đa 1 điểm và SV nộp A-B-D-C-E, *khi* chấm *thì* luật "vị trí tuyệt đối" = 3/5 = 0,6; "cặp liền kề" = 1/4 = 0,25; "dãy con đúng thứ tự dài nhất" = 4/5 = 0,8; "đúng hết" = 0.
  3. *Cho* bài đã chấm, *khi* GV đổi luật *thì* dùng quy trình chấm lại có xem trước (US109).

#### US215 — Chấm hai vòng và thống nhất
- **User story:** Là giảng viên, tôi muốn bật chấm hai vòng độc lập cho bài tự luận và xử lý các bài có chênh lệch vượt ngưỡng (thống nhất điểm hoặc chấm vòng 3) để kết quả chấm khách quan và có vết.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 27
- **Nguồn:** VKU (2 cán bộ chấm); BM:Inspera (chấm kín 2 vòng); QĐ180 Đ1 (khách quan); ĐX (ngưỡng, cách chốt điểm)
- **Phụ thuộc:** US166; US165; US085 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* bật "chấm 2 vòng" và đã phân GV vòng 1, vòng 2 (US166), *khi* GV vòng 2 mở bài *thì* không thấy điểm và nhận xét vòng 1 cho đến khi cả hai đã nộp.
  2. *Cho* ngưỡng mặc định 0,5 điểm (thang 10) cho tổng bài và 0,25 cho từng câu, *khi* chênh lệch trong ngưỡng *thì* điểm cuối = trung bình 2 vòng (làm tròn theo cấu hình); *khi* vượt ngưỡng *thì* bài vào danh sách "Cần thống nhất" với điểm 2 vòng đặt cạnh nhau theo từng ý.
  3. *Cho* bài "Cần thống nhất", *khi* 2 GV nhập điểm thống nhất kèm ghi chú hoặc giao GV thứ ba chấm vòng 3 *thì* điểm thống nhất/vòng 3 là điểm cuối; còn bài chưa xử lý thì bài kiểm tra không công bố được (US086).
  4. *Cho* bài tự luận giấy bật chấm 2 vòng (US085), *khi* 2 GV nhập điểm *thì* mỗi GV chỉ nhập cột vòng của mình và chênh lệch được xử lý như TC2–TC3.
  5. *Cho* chấm 2 vòng xong, *khi* xem thống kê *thì* thấy số bài vượt ngưỡng, chênh lệch trung bình giữa 2 GV và tương quan điểm 2 vòng (chi tiết ở US175).
- **Ghi chú:** Tách từ US166. Ngưỡng và cách chốt điểm (TB / ưu tiên thống nhất / vòng 3) cấu hình được — cần xác nhận quy định DAU (VĐM12).

### A.11. E11 — Phân tích và báo cáo

#### US092 — Thống kê điểm của bài kiểm tra
- **User story:** Là giảng viên, tôi muốn xem phổ điểm, trung bình, trung vị, độ lệch chuẩn và tỷ lệ theo khoảng điểm của một bài kiểm tra để đánh giá tổng quát kết quả và độ phù hợp của đề.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** VKU (phân tích sau thi); BM:Moodle (Quiz statistics); HT; ĐX
- **Phụ thuộc:** US083; US085; US094
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra đã chấm (một hoặc nhiều lớp HP), *khi* mở "Thống kê" *thì* thấy N (bài có điểm, không tính vắng), TB, trung vị, SD, min, max, độ lệch phân phối, tỷ lệ đạt (≥ 5,0 — cấu hình).
  2. *Cho* bộ điểm kiểm thử {4, 5, 6, 6, 7, 7, 7, 8, 9, 10}, *khi* tính *thì* TB = 6,90; trung vị = 7,00; SD = 1,79 (sai số ≤ 0,01).
  3. *Cho* phổ điểm, *khi* hiển thị *thì* là biểu đồ cột thang 10 với độ rộng cột 0,5 (cấu hình 0,25/0,5/1) và bảng tần số theo khoảng xếp loại (< 4,0; 4,0–5,4; 5,5–6,9; 7,0–8,4; ≥ 8,5 — cấu hình).
  4. *Cho* bộ lọc lớp HP/mã đề, *khi* GV đổi bộ lọc *thì* mọi chỉ số tính lại; xuất được Excel và ảnh PNG.
  5. *Cho* N < N_min (US094), *khi* hiển thị *thì* có biểu tượng cảnh báo "Mẫu nhỏ (N = 18 < 30)".
- **Ghi chú — công thức:**
  - x̄ = Σxᵢ / N; trung vị = giá trị giữa sau khi sắp xếp.
  - SD mô tả (mẫu) s = √[ Σ(xᵢ − x̄)² / (N − 1) ].
  - Độ lệch (skewness) g₁ = N / [(N − 1)(N − 2)] · Σ[(xᵢ − x̄)/s]³.
  - Loại khỏi thống kê: vắng; tùy chọn loại bài bị đình chỉ/hủy do vi phạm.

#### US093 — Phân tích câu trắc nghiệm theo CTT
- **User story:** Là giảng viên, tôi muốn xem độ khó p, độ phân biệt D (27% nhóm trên/dưới), hệ số point-biserial và thời gian làm từng câu trắc nghiệm để nhận ra câu tốt và câu cần sửa.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** VKU (p, d theo 27%); DBS201 §5.3 (P_THUC_NGHIEM, D_PHAN_BIET); BM:Moodle (facility, discrimination index); BM:Canvas (point-biserial); HT (Kelley 27%); ĐX (p, D, r_pb — QĐ 180 không có)
- **Phụ thuộc:** US083; US073; US094
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra đã chấm, *khi* mở "Phân tích câu" *thì* mỗi câu gốc (gộp mọi mã đề) có: N, p, D, r_pb, nhãn p (thực nghiệm) và nhãn D theo ngưỡng (US094), mức độ khó danh nghĩa M1–M4 đã gán, số lần dùng; sắp xếp và lọc được (vd "D < 0,20").
  2. *Cho* N = 100 (nhóm trên/dưới mỗi nhóm 27 SV) và câu có 20/27 đúng ở nhóm trên, 8/27 ở nhóm dưới, *khi* tính *thì* D = (20 − 8)/27 = 0,44 → nhãn "Tốt".
  3. *Cho* câu có 64/80 SV đúng, *khi* tính *thì* p = 0,80 → nhãn "p: dễ (thực nghiệm)", hiển thị tách khỏi mức danh nghĩa M1–M4 của câu.
  4. *Cho* ma trận kiểm thử 6 SV × 4 câu của US173, *khi* tính r_pb câu 1 *thì* bản chưa hiệu chỉnh = 0,822 và bản hiệu chỉnh (câu – phần còn lại) = 0,625; câu có p = 0 hoặc 1 hiện "—" cho D và r_pb.
  5. *Cho* bài online hiển thị 1 câu/trang, *khi* xem thời gian *thì* mỗi câu có min/max/TB/trung vị thời gian SV dừng ở câu (loại giá trị < 2 giây và > phân vị 99) đặt cạnh THOI_GIAN dự kiến; bài giấy hoặc nhiều câu/trang hiện "Không có dữ liệu thời gian".
  6. *Cho* N < N_min, *khi* hiển thị *thì* đầu bảng có cảnh báo "Mẫu nhỏ (N = 18 < 30) — chỉ tham khảo".
- **Ghi chú — công thức:**
  - Độ khó: pᵢ = số SV đúng / Nᵢ (câu 0/1); câu có điểm từng phần: pᵢ = x̄ᵢ / Mᵢ (Mᵢ = điểm tối đa câu).
  - Độ phân biệt Kelley: sắp SV theo tổng điểm giảm dần; n_g = round(0,27·N); nhóm trên U = n_g SV đầu, nhóm dưới L = n_g SV cuối; hòa điểm ở ranh giới → xếp ngẫu nhiên với seed cố định (lưu seed để tái lập). Dᵢ = p_U − p_L = (đúng_U − đúng_L)/n_g; câu điểm từng phần: Dᵢ = (x̄_U − x̄_L)/Mᵢ.
  - Point-biserial: r_pb = [(M₁ − M₀)/σ_X] · √(p·q); M₁, M₀ = TB tổng điểm của nhóm làm đúng/sai; σ_X = SD tổng điểm (chia N). Bản hiệu chỉnh (mặc định hiển thị, như Moodle): thay tổng X bằng X − xᵢ (Pearson giữa điểm câu và phần còn lại) để câu không tự tương quan với chính nó.
  - Thời gian câu i của SV s = tổng các khoảng câu i đang hiển thị (sự kiện vào câu → rời câu/nộp).
  - Ngưỡng r_pb mặc định (ĐX): ≥ 0,30 tốt; 0,20–< 0,30 chấp nhận; 0–< 0,20 xem xét; < 0 loại.

#### US094 — Ngưỡng phân loại và cỡ mẫu tối thiểu
- **User story:** Là quản trị hệ thống, tôi muốn đặt ngưỡng phân loại p, D, r_pb, α và cỡ mẫu tối thiểu mặc định toàn trường (theo VKU) để mọi báo cáo dùng chung chuẩn và cảnh báo khi mẫu nhỏ.
- **Actor:** Quản trị hệ thống · **Priority:** Must · **Points:** 3 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** VKU (ngưỡng p, d, α); DBS201 §6.2 (P mong đợi theo mức); HT; ĐX (N_min, p mong đợi mặc định cho 4 mức QĐ 180)
- **Phụ thuộc:** US016
- **Tiêu chí chấp nhận:**
  1. *Cho* hệ thống mới cài, *khi* QT mở cấu hình *thì* có sẵn: nhãn p (thực nghiệm) (≥ 0,8 dễ; 0,6–< 0,8 trung bình; 0,4–< 0,6 tương đối khó; 0,2–< 0,4 khó; < 0,2 rất khó); D (≥ 0,7 rất tốt; 0,4–< 0,7 tốt; 0,2–< 0,4 đủ; 0–< 0,2 yếu; < 0 nên loại); α (≥ 0,85 rất cao; 0,80–< 0,85 cao; 0,70–< 0,80 đủ; 0,60–< 0,70 yếu; < 0,60 không đủ); nhiễu hoạt động ≥ 5%; N_min = 30; p mong đợi theo mức danh nghĩa M1 0,75–0,90, M2 0,55–0,75, M3 0,35–0,55, M4 0,15–0,35.
  2. *Cho* QT nhập hai khoảng 0,6–0,8 và 0,7–0,9 cho cùng chỉ số, *khi* lưu *thì* bị chặn "Khoảng chồng lấn"; khoảng hở cũng bị chặn.
  3. *Cho* ngưỡng thay đổi, *khi* mở lại báo cáo *thì* nhãn được tính lại; báo cáo đã xuất ghi phiên bản ngưỡng đã dùng.
  4. *Cho* N < N_min, *khi* hiển thị bất kỳ chỉ số câu nào *thì* có cảnh báo; *cho* n_g < 3 (N < 10), *thì* không tính D, r_pb ("Không đủ dữ liệu"); ghi số liệu vào câu và đề xuất khóa câu chỉ dùng kết quả có N ≥ N_min.
- **Ghi chú:** Nhãn theo p luôn ghi "(thực nghiệm)" để không nhầm với mức độ khó danh nghĩa M1–M4 (TN: tương đối dễ / trung bình / tương đối khó / khó — VĐM05). Việc GV siết ngưỡng hoặc khai p mong đợi riêng ở hồ sơ học phần (vd DBS201: D 0,75–0,90; TB 0,55–0,75; K 0,35–0,55; RK 0,15–0,35) chuyển sang US028 để US này chỉ còn một actor. Ngưỡng, N_min và p mong đợi mặc định là ĐX — cần HĐ KH&ĐT xác nhận (VĐM14).

#### US095 — Mức đạt CLO của từng sinh viên
- **User story:** Là giảng viên, tôi muốn xem mức đạt từng CLO của mỗi sinh viên, gộp từ các câu/ý/tiêu chí gắn CLO của nhiều thành phần theo trọng số, để biết sinh viên nào chưa đạt chuẩn đầu ra nào.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** HT (mức đạt CLO = Σ điểm đạt / Σ điểm tối đa của các câu/tiêu chí gắn CLO); VKU (bảng đề đáp ứng CLO); BM:Canvas (outcome ở mức câu/rubric); BM:ExamSoft; TT04/2025 (TC 4.5); DBS201 §2 (CLO theo khối); ĐX (cách tính, CLO gắn từng câu)
- **Phụ thuộc:** US019; US021; US029; US032; US089; US119 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* lớp HP có điểm, *khi* mở "Mức đạt CLO" *thì* thấy bảng SV × CLO với A (%) theo từng thành phần và gộp HP; bấm vào ô thấy danh sách câu/ý/tiêu chí đóng góp (điểm đạt/tối đa).
  2. *Cho* một thành phần mà các câu gắn CLO2 có tổng tối đa 8 điểm và SV đạt 6, *khi* tính *thì* A = 75%.
  3. *Cho* CLO2 được đo ở GK (W = 30%, câu CLO2 chiếm 40% điểm GK, SV đạt 60% các câu đó) và CK (W = 50%, CLO2 chiếm 50% điểm CK, SV đạt 80%), *khi* gộp *thì* trọng số hiệu dụng là 12 và 25 và A = (12×60 + 25×80)/37 = 73,5%.
  4. *Cho* câu gắn 2 CLO, *khi* tính *thì* điểm chia theo tỷ lệ khai báo (mặc định chia đều); câu bị loại do sai đề không tính; luôn dùng điểm cuối (sau sai đề, phúc khảo).
  5. *Cho* SV chưa có điểm/vắng có phép ở một thành phần, *khi* tính *thì* thành phần đó bị loại khỏi cả tử và mẫu, ô gắn cờ "Thiếu dữ liệu"; vắng không phép (0 điểm) thì tính 0 (cấu hình).
  6. *Cho* thang phân loại của HP (mặc định Đạt khi A ≥ 50%; tùy chọn 4 mức VKU hoặc 5 mức kiểu DBS201 ≤30/31–54/55–69/70–84/85–100%), *khi* hiển thị *thì* mỗi ô có nhãn mức tương ứng.
  7. [Từ R2] *Cho* thành phần đồ án chấm theo rubric có tiêu chí "Thiết kế CSDL" gắn CLO2 (US119) và SV đạt 7,5/10 ở tiêu chí đó, *khi* tính *thì* A_CLO2 của thành phần đó = 75% và được gộp với các thành phần khác như TC3.
- **Ghi chú — công thức:**
  - Trong thành phần k: A_{s,c,k} = Σ_{i∈I(c,k)} x_{s,i} / Σ_{i∈I(c,k)} M_i (I(c,k) = câu/ý/tiêu chí gắn CLO c trong thành phần k; câu gắn nhiều CLO nhân hệ số chia).
  - Gộp HP (mặc định "trọng số hiệu dụng"): w_{c,k} = W_k · M_{c,k}/T_k, với W_k = trọng số thành phần, M_{c,k} = Σ điểm tối đa câu gắn c trong k, T_k = điểm tối đa của k. A_{s,c} = Σ_k w_{c,k} · A_{s,c,k} / Σ_k w_{c,k}. Tùy chọn khác: trung bình đều các thành phần.
  - Tiêu chí rubric: A = điểm tiêu chí / điểm tối đa tiêu chí (thang 10 → chia 10).

#### US096 — Mức đạt CLO của lớp so với chỉ tiêu
- **User story:** Là giảng viên, tôi muốn xem tỷ lệ sinh viên đạt ngưỡng của từng CLO so với chỉ tiêu và cảnh báo CLO chưa được đo đủ để kết luận lớp đạt CLO hay không.
- **Actor:** Giảng viên · **Priority:** Must · **Points:** 5 · **Release:** R1 · **Sprint:** 15
- **Nguồn:** HT (CLO đạt ở mức lớp khi tỷ lệ SV vượt ngưỡng ≥ chỉ tiêu); VKU; TT04/2025 (TC 1.6, 4.5); ĐX (giá trị mặc định)
- **Phụ thuộc:** US095
- **Tiêu chí chấp nhận:**
  1. *Cho* mỗi CLO, *khi* xem mức lớp *thì* thấy N_c, Ā_c, tỷ lệ đạt R_c, chỉ tiêu τ, kết luận "Đạt/Không đạt" và biểu đồ cột có đường chỉ tiêu; mặc định θ = 50%, τ = 70% (cấu hình theo HP/CLO).
  2. *Cho* 60 SV có dữ liệu CLO3, trong đó 39 SV có A ≥ 50%, *khi* tính *thì* R = 65% < 70% → "CLO3: Không đạt chỉ tiêu".
  3. *Cho* CLO không có câu/ý/tiêu chí nào trong các thành phần đã chấm, *khi* xem *thì* cảnh báo "CLO4 chưa được đo".
  4. *Cho* CLO có tổng điểm tối đa gắn < 10% điểm HP hoặc < 3 câu/ý (cấu hình), *khi* xem *thì* cảnh báo "CLO đo chưa đủ tin cậy"; *cho* đề cương khai thành phần X đo CLO c mà đề thực tế không có câu gắn c, *thì* cảnh báo "Lệch đề cương".
  5. *Cho* bộ lọc lớp HP/nhóm lớp, *khi* đổi *thì* chỉ số tính lại; xuất được Excel.
- **Ghi chú — công thức:** R_c = #{s : A_{s,c} ≥ θ_c} / N_c (N_c = số SV có dữ liệu CLO c); CLO c đạt ở mức lớp ⇔ R_c ≥ τ_c. Hiển thị kèm Ā_c = Σ_s A_{s,c} / N_c. Ngưỡng riêng của đề cương (vd DBS201 mục 7.5) ghi đè mặc định.

#### US111 — Ghi số liệu thực nghiệm vào câu hỏi
- **User story:** Là giảng viên, tôi muốn ghi độ khó thực nghiệm, độ phân biệt và cỡ mẫu vào từng câu hỏi sau khi tôi xác nhận để ngân hàng tích lũy số liệu qua các kỳ.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R1 · **Sprint:** 17
- **Nguồn:** DBS201 §5.3 (P_THUC_NGHIEM, D_PHAN_BIET), §11 (số liệu sau thi đồng bộ ngược vào ngân hàng); BM:Moodle; ĐX
- **Phụ thuộc:** US093; US062; US034
- **Tiêu chí chấp nhận:**
  1. *Cho* phân tích đã xem, *khi* GV bấm "Chốt số liệu vào ngân hàng" *thì* thấy bản xem trước mỗi câu gốc: p, D, r_pb, N, loại dữ liệu (thi thử/thi thật), học kỳ; GV bỏ chọn được từng câu rồi xác nhận.
  2. *Cho* xác nhận, *khi* lưu *thì* mỗi câu (đúng phiên bản đã dùng) nhận một bản ghi lịch sử thống kê; trường P_THUC_NGHIEM/D_PHAN_BIET hiển thị giá trị lần gần nhất (mặc định) hoặc TB có trọng số N các lần (cấu hình).
  3. *Cho* câu đã bị điều chỉnh sai đề theo cách (c) hoặc (d), *khi* chốt *thì* câu đó không được ghi và hiện lý do.
  4. *Cho* N < N_min, *khi* chốt *thì* số liệu vẫn ghi nhưng gắn cờ "Mẫu nhỏ" và không được dùng cho đề xuất US176.
  5. *Cho* bài kiểm tra đã chốt, *khi* GV chốt lại lần hai *thì* bản ghi cũ của đúng bài đó bị thay (không nhân đôi); GV hủy chốt được kèm lý do.
- **Ghi chú:** KY_DA_DUNG/lần dùng do US062 ghi khi đề được dùng; US này chỉ gắn số liệu thống kê vào lần dùng đó. Nhiều lớp cùng bài kiểm tra → gộp để tăng N.

#### US173 — Độ tin cậy và so sánh mã đề
- **User story:** Là giảng viên, tôi muốn xem độ tin cậy của đề (Cronbach α/KR-20, SEM) và so sánh các mã đề để biết đề có đo ổn định không và có mã đề nào khó hơn đáng kể.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** VKU (Cronbach α, ngưỡng α); BM:Canvas (KR-20); BM:Moodle (CIC, error ratio, SE); HT; ĐX (α, SEM — QĐ 180 không có)
- **Phụ thuộc:** US092
- **Tiêu chí chấp nhận:**
  1. *Cho* đề chỉ gồm câu chấm 0/1, *khi* xem độ tin cậy *thì* hiện KR-20; đề có câu điểm từng phần/tự luận thì hiện α; kèm SEM (thang 10), khoảng ±1,96·SEM và nhãn theo ngưỡng (vd α = 0,78 → "Đủ").
  2. *Cho* ma trận kiểm thử 6 SV × 4 câu (1111, 1110, 1100, 1010, 0100, 0000), *khi* tính *thì* KR-20 = 0,667 và SEM (điểm thô) = 0,745 (sai số ≤ 0,001).
  3. *Cho* các mã đề chỉ khác thứ tự câu/phương án, *khi* tính *thì* dùng câu gốc gộp mọi mã đề; *cho* các đề gốc khác nhau (tập câu khác nhau), *thì* tính riêng từng đề gốc, đề gốc có N < N_min hiện "Không đủ mẫu".
  4. *Cho* ≥ 2 mã đề, mỗi mã N ≥ 20, *khi* so sánh *thì* bảng Mã đề – N – TB – SD – p trung bình; kiểm định Welch (2 mã) hoặc Welch ANOVA (≥ 3 mã); mã đề gắn cờ "Khó hơn đáng kể" khi p-value < 0,05 **và** chênh TB ≥ 0,5 điểm thang 10 (cả hai ngưỡng cấu hình).
  5. *Cho* bài "mỗi SV một đề" (US152), *khi* xem độ tin cậy *thì* hiện "Không áp dụng α toàn bài — đề khác nhau cho mỗi SV" và chuyển sang so sánh p trung bình theo ô ma trận.
- **Ghi chú — công thức:**
  - KR-20 = [k / (k − 1)] · [1 − Σ pᵢqᵢ / σ²_X] (chỉ khi mọi câu 0/1; qᵢ = 1 − pᵢ).
  - Cronbach α = [k / (k − 1)] · [1 − Σ σ²ᵢ / σ²_X]; k = số câu/ý, σ²ᵢ phương sai điểm câu i, σ²_X phương sai tổng điểm. Dùng **cùng một mẫu số** (chia N) cho σ²ᵢ và σ²_X.
  - SEM = σ_X · √(1 − α) (hoặc KR-20); quy về thang 10 bằng × 10/điểm tối đa thô.
  - So sánh 2 mã: t_Welch = (x̄₁ − x̄₂) / √(s₁²/n₁ + s₂²/n₂); cỡ hiệu ứng Cohen d = (x̄₁ − x̄₂)/s_p, s_p = √{[(n₁−1)s₁² + (n₂−1)s₂²]/(n₁+n₂−2)}.
  - Diễn giải chỉ hợp lệ khi mã đề phát ngẫu nhiên cho SV; α có thể bị thổi phồng khi đề có câu chùm (DBS201 §14.6) — hiện chú thích.

#### US174 — Phân tích phương án nhiễu
- **User story:** Là giảng viên, tôi muốn xem tỷ lệ chọn từng phương án ở nhóm điểm cao và thấp kèm cờ nhiễu không hoạt động, nhiễu hút nhóm giỏi và nghi sai đáp án để sửa phương án nhiễu đúng chỗ.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** HT (distractor analysis: nhiễu hoạt động ≥ 5%, r_pb nhiễu âm); DBS201 §5.2 (PT_NHIEU – lỗi nhận thức mỗi nhiễu); BM:Moodle; BM:Canvas; ĐX
- **Phụ thuộc:** US093
- **Tiêu chí chấp nhận:**
  1. *Cho* câu chọn đáp án, *khi* mở chi tiết *thì* bảng mỗi phương án (theo nhãn gốc) gồm: % chọn toàn bộ, % nhóm trên 27%, % nhóm dưới 27%, r_pb của phương án, lỗi nhận thức khai trong PT_NHIEU; "Bỏ trống" là một dòng riêng.
  2. *Cho* nhiễu có 2/120 SV chọn, *khi* phân tích *thì* nhiễu gắn cờ "Không hoạt động" (1,7% < 5%, ngưỡng cấu hình).
  3. *Cho* nhiễu có 30% nhóm trên chọn và 10% nhóm dưới chọn, *khi* phân tích *thì* gắn cờ "Hút nhóm giỏi" (cũng gắn khi r_pb nhiễu > 0).
  4. *Cho* một nhiễu được nhóm trên chọn nhiều hơn đáp án, hoặc r_pb của đáp án ≤ 0, *khi* phân tích *thì* câu gắn cờ "Nghi sai đáp án" với nút "Kiểm tra sai đề" mở US128 đã chọn sẵn câu.
  5. *Cho* câu bị đảo phương án theo mã đề (A ở mã 101 là C ở mã 102), *khi* cộng tỷ lệ *thì* số liệu gộp theo phương án gốc, không theo chữ cái in trên đề.
- **Ghi chú — công thức:** P_j = n_j/N; P_j^U, P_j^L tính trong nhóm trên/dưới 27% như US093; r_pb(j) = point-biserial giữa biến "chọn j" (0/1) và tổng điểm. Với đáp án: kỳ vọng P^U > P^L và r_pb > 0; với nhiễu: kỳ vọng P^U < P^L và r_pb < 0.

#### US175 — Phân tích câu tự luận, ý và tiêu chí rubric
- **User story:** Là giảng viên, tôi muốn xem độ khó và độ phân biệt của từng câu/ý tự luận, câu vấn đáp và tiêu chí rubric để cải tiến câu hỏi và biểu điểm không phải trắc nghiệm.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 28
- **Nguồn:** VKU (p = x̄/M; d = (x̄_t − x̄_d)/M); HT; ĐX
- **Phụ thuộc:** US165; US085; US167 (tùy chọn); US168 (tùy chọn); US215 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* bài tự luận đã chấm, *khi* mở phân tích *thì* mỗi câu/ý (và tiêu chí rubric, câu vấn đáp) có N, x̄, M, p, D, r câu–phần còn lại, phân bố điểm (số SV 0 điểm / một phần / tối đa).
  2. *Cho* ý 2b có M = 1,5, x̄ = 0,9, x̄_U = 1,3, x̄_L = 0,4, *khi* tính *thì* p = 0,60 và D = 0,60.
  3. *Cho* bài chấm 2 vòng (US215), *khi* xem *thì* mỗi câu có chênh lệch TB giữa 2 GV, hệ số tương quan điểm 2 vòng và % bài vượt ngưỡng; câu có tương quan < 0,70 (cấu hình) gắn cờ "Biểu điểm chưa rõ".
  4. *Cho* tiêu chí rubric, *khi* xem *thì* thấy phân bố SV theo 4 mức (Giỏi/Khá/TB/Yếu).
- **Ghi chú — công thức:** pᵢ = x̄ᵢ / Mᵢ; Dᵢ = (x̄_U − x̄_L) / Mᵢ (nhóm 27% theo tổng điểm bài; với rubric theo điểm bài rubric); r câu–phần còn lại = Pearson(xᵢ, X − xᵢ). Nhất quán 2 vòng: Pearson(điểm vòng 1, điểm vòng 2) và |x̄₁ − x̄₂|.

#### US176 — Đề xuất xử lý câu sau phân tích
- **User story:** Là giảng viên, tôi muốn hệ thống đề xuất tạm khóa (D < 0,20), loại bỏ (D < 0) và hiệu chỉnh độ khó (p lệch khoảng mong đợi 2 kỳ liên tiếp) để tôi xác nhận và giữ ngân hàng sạch.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** DBS201 §5.3 (D < 0,20 → Tạm khóa; D < 0 → Loại bỏ), §6.2 (hiệu chỉnh độ khó sau 2 kỳ), §10 (R17); VKU (d < 0 nên loại); ĐX
- **Phụ thuộc:** US111; US035; US094; US028 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* số liệu đã chốt với N ≥ N_min, *khi* câu có D < 0 *thì* đề xuất "Loại bỏ"; 0 ≤ D < 0,20 → đề xuất "Tạm khóa (sửa)".
  2. *Cho* câu gán mức M2 (khoảng p mong đợi 0,55–0,75) có p = 0,42 và 0,38 ở hai kỳ liên tiếp (mỗi kỳ N ≥ N_min), *khi* phân tích *thì* đề xuất "Đổi mức độ khó M2 → M3" (TB hai kỳ 0,40 thuộc khoảng M3 0,35–0,55); chỉ lệch một kỳ thì không đề xuất.
  3. *Cho* câu có nhiễu "Không hoạt động" hoặc "Hút nhóm giỏi", *khi* phân tích *thì* đề xuất "Sửa phương án" mức Cảnh báo.
  4. *Cho* danh sách đề xuất, *khi* GV "Chấp nhận" *thì* trạng thái/DO_KHO của câu đổi trong NHCH và GHI_CHU ghi lý do kèm số liệu; *khi* "Bỏ qua" *thì* bắt buộc lý do; không thay đổi nào tự động khi chưa có xác nhận.
  5. *Cho* câu được đề xuất đang nằm trong đề của bài kiểm tra chưa diễn ra, *khi* hiển thị *thì* có cảnh báo và liên kết tới đề đó.
  6. *Cho* hồ sơ HP bật quy tắc R17 (DBS201), *khi* GV bỏ qua đề xuất cho câu D < 0,20 *thì* câu vẫn bị bộ soát chặn khi rút đề (US116, US054).

#### US177 — Bổ sung số liệu thực nghiệm vào PL10
- **User story:** Là giảng viên, tôi muốn bổ sung số liệu thực nghiệm (p, thời gian trả lời thật) từ bài thi thử do tôi tổ chức vào PL10 đang lập để Hội đồng khoa có số liệu thực tế khi nghiệm thu bộ câu trắc nghiệm.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** QĐ180 Đ4.1d (thi thử, phân tích kết quả — do P. KT&ĐBCL tổ chức), PL10; ĐX (dùng thi thử do GV tổ chức — VĐM09)
- **Phụ thuộc:** US209; US093
- **Tiêu chí chấp nhận:**
  1. *Cho* PL10 của HP DBS201 đang lập ở US209 (mục B ghi thời gian "dự kiến") và bài "Thi thử CSDL" loại Thi thử đã chấm với N = 58, *khi* GV chọn "Bổ sung số liệu thực nghiệm" và chọn bài đó *thì* mục B được thay bằng thời gian trả lời ngắn nhất/dài nhất/trung bình của 4 mức tính từ thời gian làm câu (US093), mỗi mức kèm p trung bình ghi "(thực nghiệm)", và nhãn nguồn thời gian đổi từ "dự kiến" sang "thực nghiệm".
  2. *Cho* PL10 đã bổ sung số liệu, *khi* xuất .docx *thì* ngay dưới bảng mục B có dòng "Nguồn số liệu: thi thử do GV tổ chức — Thi thử CSDL, 12/11/2026, N = 58" (VĐM09).
  3. *Cho* bài thi thử làm trên giấy hoặc hiển thị nhiều câu/trang (không có dữ liệu thời gian), *khi* bổ sung *thì* thời gian giữ "(dự kiến)", chỉ bổ sung p và hiện ghi chú "Không có dữ liệu thời gian thực nghiệm".
  4. *Cho* chương 3 có 12/50 câu (24%) có D < 0,20 hoặc p ngoài khoảng mong đợi của mức (US094), *khi* bổ sung số liệu *thì* mục "Đề nghị bổ sung theo phần nội dung" có thêm gợi ý "Chương 3: 12/50 câu cần sửa" vì đạt ngưỡng ≥ 20% số câu của chương; chương dưới 20% không được gợi ý; GV sửa văn bản trước khi xuất.
  5. *Cho* N < N_min (US094), *khi* bổ sung *thì* hiện cảnh báo "Mẫu nhỏ (N = 18 < 30)" và dòng nguồn số liệu ghi thêm "mẫu nhỏ — chỉ tham khảo".
- **Ghi chú:** Mẫu PL10, mục A, C, D (phương án đề điền sẵn từ ma trận đã chốt) và việc xuất do US209 làm; US này chỉ thay số liệu mục B bằng số liệu thực nghiệm, bổ sung p (thực nghiệm) và gợi ý ở mục "Đề nghị bổ sung". Theo QĐ 180 Đ4.1d, thi thử do P. KT&ĐBCL tổ chức; ở giai đoạn này dùng bài thi thử do GV tổ chức và ghi rõ nguồn (VĐM09).

#### US178 — Đóng góp vào PLO qua ma trận CLO–PLO
- **User story:** Là giảng viên, tôi muốn xem mức đóng góp của học phần vào từng PLO/PI qua ma trận CLO–PLO để cung cấp số liệu đo chuẩn đầu ra chương trình.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** HT (tổng hợp CLO → PLO qua ma trận); VKU (đánh dấu "lấy dữ liệu đo PLO", PI trong rubric); TT04/2025 (TC 1.6); ĐX
- **Phụ thuộc:** US095; US099
- **Tiêu chí chấp nhận:**
  1. *Cho* ma trận CLO–PLO có trọng số (hoặc mức I/R/M ánh xạ 1/2/3, cấu hình), *khi* xem *thì* mỗi SV có A_{s,p} và lớp có Ā_p cùng tỷ lệ SV đạt ngưỡng PLO.
  2. *Cho* PLO2 liên kết CLO1 (m = 1) và CLO3 (m = 3), SV có A_CLO1 = 80%, A_CLO3 = 60%, *khi* tính *thì* A_PLO2 = (1×80 + 3×60)/4 = 65%.
  3. *Cho* tùy chọn "chỉ dùng CLO mức M" hoặc "chỉ dùng câu/tiêu chí đánh dấu lấy dữ liệu đo PLO" (cột 7 bảng VKU), *khi* bật *thì* chỉ các CLO/câu đó được tính; tiêu chí rubric gắn PI cho ra mức đạt từng PI.
  4. *Cho* PLO không liên kết CLO nào của HP, *khi* xem *thì* không hiển thị PLO đó; xuất được Excel để CTĐT tổng hợp nhiều HP (tổng hợp toàn CTĐT thuộc E12).
- **Ghi chú — công thức:** A_{s,p} = Σ_c m_{c,p} · A_{s,c} / Σ_c m_{c,p} (m_{c,p} = trọng số liên kết CLO c – PLO p); mức lớp: Ā_p = TB các A_{s,p}; R_p = #{s : A_{s,p} ≥ θ_p}/N. PI: A_{s,pi} = Σ điểm tiêu chí gắn PI / Σ điểm tối đa.

#### US179 — Báo cáo 5 dấu hiệu bất thường
- **User story:** Là giảng viên, tôi muốn báo cáo tự phát hiện 5 dấu hiệu bất thường của đề và kết quả thi (theo VKU) để xử lý kịp thời trước khi chốt điểm.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** VKU (5 dấu hiệu bất thường); ĐX (ngưỡng định lượng)
- **Phụ thuộc:** US092; US093
- **Tiêu chí chấp nhận:**
  1. *Cho* bài kiểm tra đã chấm, *khi* mở báo cáo *thì* 5 dấu hiệu được kiểm với ngưỡng mặc định cấu hình được: (1) > 20% câu có p > 0,9 hoặc p < 0,2, hoặc > 20% câu D < 0,2; (2) tương quan điểm bài này với điểm quá trình r < 0,3 hoặc chênh TB > 2,0 điểm, liệt kê SV có |z_bài − z_quá trình| > 2; (3) ≥ 30% bài bị tự nộp do hết giờ, hoặc tỷ lệ bỏ trống ở 10% câu cuối ≥ 2 lần phần còn lại, hoặc GV ghi nhận phản hồi SV về độ dài/thời gian; (4) TB > 8,5 hoặc < 4,0, hoặc SD < 1,0; (5) có câu D < 0 với N ≥ N_min.
  2. *Cho* mỗi dấu hiệu, *khi* hiển thị *thì* có trạng thái Có / Không / Không đủ dữ liệu, số liệu minh họa, danh sách câu/SV liên quan và gợi ý hành động (vd "Kiểm tra sai đề", "Rà soát câu").
  3. *Cho* bài giấy không có dữ liệu thời gian, *khi* kiểm dấu hiệu 3 *thì* trạng thái "Không đủ dữ liệu" trừ khi GV nhập phản hồi SV.
  4. *Cho* dấu hiệu ở trạng thái "Có", *khi* GV nhập giải trình/biện pháp *thì* nội dung được lưu kèm dấu hiệu (người, thời điểm) và xuất cùng báo cáo; báo cáo cải tiến học kỳ (US184, R3) dùng lại nội dung này.
- **Ghi chú — công thức:** z = (x − x̄)/s trong từng cột điểm; tương quan Pearson r giữa điểm quá trình (TB các thành phần trước) và điểm bài này.

#### US180 — Bảng điều khiển giảng viên
- **User story:** Là giảng viên, tôi muốn một bảng điều khiển nâng cao hiển thị tiến độ ngân hàng, bài kiểm tra sắp tới, việc cần chấm, phúc khảo chờ và cảnh báo để không bỏ sót việc.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** BM:Moodle; BM:Canvas (dashboard, to-do); ĐX
- **Phụ thuộc:** US206; US042; US044; US127; US171
- **Tiêu chí chấp nhận:**
  1. *Cho* GV đăng nhập, *khi* mở trang chủ *thì* ngoài phần tối thiểu của US206 còn thấy 5 khối: tiến độ ngân hàng mỗi HP (% ô ma trận đủ câu cho n đề gốc không trùng câu, so định mức QĐ 180 — US042); bài kiểm tra 14 ngày tới (cảnh báo chưa có đề, bài thi KTHP chưa đủ ≥ 2 mã đề, đã qua mốc đóng băng 30 ngày); việc cần chấm (bài chưa chấm, bài 2 vòng chờ thống nhất, mục OMR chờ soát); phúc khảo chờ (tô cam khi còn ≤ 2 ngày); cảnh báo (câu được đề xuất khóa, CLO không đạt, bảng điểm chưa khóa).
  2. *Cho* mỗi mục, *khi* GV bấm *thì* mở đúng màn hình đã lọc sẵn (vd "Chấm bài — Giữa kỳ — lớp 23CT1 — chưa chấm").
  3. *Cho* GV dạy 10 HP, *khi* tải trang *thì* hoàn tất ≤ 2 giây và chỉ gồm dữ liệu HP/lớp của GV hoặc được chia sẻ.
  4. *Cho* GV ẩn hoặc sắp xếp lại khối, *khi* đăng nhập lần sau *thì* bố cục được giữ.
- **Ghi chú:** Trang chủ tối thiểu (danh sách HP, lớp, bài kiểm tra sắp tới và việc cần làm: chưa chấm, sắp đóng băng, chưa chọn đề) có từ R1 ở US206; US này là phần nâng cao ở R2.

#### US181 — Xuất số liệu minh chứng AUN-QA
- **User story:** Là giảng viên, tôi muốn xuất gói số liệu minh chứng (ma trận đánh giá–CLO, mức đạt CLO/PLO, rubric, phân tích đề, bài mẫu ẩn danh) để phục vụ kiểm định AUN-QA tiêu chí 4.5.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 3 · **Release:** R2 · **Sprint:** 29
- **Nguồn:** TT04/2025 (AUN-QA v4 TC 4.5, TC 1.6); VKU; L91/2025; ĐX
- **Phụ thuộc:** US096; US178; US056
- **Tiêu chí chấp nhận:**
  1. *Cho* HP + học kỳ, *khi* GV xuất *thì* nhận ZIP gồm: ma trận thành phần–CLO; bảng "đề đáp ứng CLO" từng bài; mức đạt CLO lớp và PLO; rubric đã dùng; báo cáo phân tích đề; báo cáo cải tiến (nếu có); 3 bài mẫu (Giỏi/TB/Yếu, GV chọn).
  2. *Cho* mặc định, *khi* xuất *thì* danh tính SV được thay bằng mã giả danh ổn định trong gói; GV muốn bỏ ẩn danh phải nhập lý do (ghi nhật ký).
  3. *Cho* gói đã xuất, *khi* mở *thì* có tệp mục lục ghi rõ mỗi tệp phục vụ tiêu chí AUN-QA nào.

#### US184 — Báo cáo cải tiến học kỳ
- **User story:** Là giảng viên, tôi muốn xuất báo cáo cải tiến học kỳ (Word) gồm kết quả, phân tích chất lượng đề, mức đạt CLO và kế hoạch cải tiến để khép kín chu trình cải tiến theo AUN-QA.
- **Actor:** Giảng viên · **Priority:** Should · **Points:** 5 · **Release:** R3 · **Sprint:** 31
- **Nguồn:** VKU (báo cáo + kế hoạch cải tiến mỗi học kỳ); TT04/2025; QĐ180 Đ4.2 (rà soát, sửa đổi hằng kỳ); ĐX
- **Phụ thuộc:** US092; US096; US179; US204
- **Tiêu chí chấp nhận:**
  1. *Cho* HP + học kỳ, *khi* GV tạo báo cáo *thì* hệ thống dựng sẵn các mục: thông tin HP/lớp; kết quả điểm; chất lượng đề (α, phân bố p/D, câu cần xử lý); mức đạt CLO/PLO (bảng + biểu đồ); 5 dấu hiệu bất thường kèm giải trình (US179); kết quả thực hiện kế hoạch kỳ trước; phân tích nguyên nhân và đề xuất cải tiến do GV nhập.
  2. *Cho* CLO2 không đạt chỉ tiêu (US096), *khi* dựng mục "Đề xuất cải tiến" *thì* gợi ý cho CLO2 gồm đúng hai danh sách: các câu gắn CLO2 có D < 0,20 và các chương có p trung bình < 0,40 (hai ngưỡng cấu hình được); CLO đạt chỉ tiêu không có gợi ý; GV sửa hoặc xóa gợi ý trước khi xuất.
  3. *Cho* báo cáo hoàn thiện, *khi* xuất *thì* nhận .docx theo mẫu "Báo cáo cải tiến" trong thư viện mẫu xuất (US204), chân trang ghi phiên bản mẫu; biểu đồ nhúng dạng ảnh, bảng là bảng Word sửa được.
  4. *Cho* kế hoạch cải tiến lưu thành các mục (việc, CLO liên quan, hạn), *khi* sang kỳ sau *thì* các mục hiện lại để GV đánh giá "Đã làm / Chưa làm / Hiệu quả".
- **Ghi chú:** So sánh chỉ số qua nhiều học kỳ tách sang US216 (Could, R3); khi có US216, báo cáo chèn được bảng so sánh.

#### US190 — SV xem mức đạt CLO của mình
- **User story:** Là sinh viên, tôi muốn xem mức đạt từng CLO của mình với điểm mạnh và điểm cần cải thiện để biết cần ôn tập phần nào.
- **Actor:** Sinh viên · **Priority:** Could · **Points:** 3 · **Release:** R3 · **Sprint:** 32
- **Nguồn:** BM:ExamSoft (Strengths & Opportunities); HT; L91/2025; ĐX
- **Phụ thuộc:** US095; US086
- **Tiêu chí chấp nhận:**
  1. *Cho* điểm đã công bố và GV bật "Cho SV xem mức đạt CLO", *khi* SV mở HP *thì* thấy mỗi CLO (mã, nội dung) với A %, đường ngưỡng và nhãn "Điểm mạnh" (≥ 70%, cấu hình) / "Đạt" / "Cần cải thiện" (< θ).
  2. *Cho* CLO "Cần cải thiện", *khi* SV mở *thì* thấy các chương/mục của đề cương gắn với CLO đó; không hiện nội dung câu hỏi vượt mức xem lại đã công bố (US086).
  3. *Cho* tùy chọn so với TB lớp, *khi* lớp < 10 SV *thì* không hiển thị so sánh; không bao giờ hiện dữ liệu của SV khác.
  4. *Cho* chưa công bố, *khi* SV mở *thì* thấy "Chưa có kết quả".

#### US191 — Phân tích Rasch/IRT khi đủ mẫu
- **User story:** Là giảng viên, tôi muốn phân tích câu hỏi theo mô hình Rasch/IRT khi đủ cỡ mẫu để có độ khó câu ít phụ thuộc vào nhóm thí sinh cụ thể.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 8 · **Release:** R3 · **Sprint:** 32
- **Nguồn:** HT (Rasch 1PL, 2PL; cần mẫu vài trăm SV/câu); ĐX
- **Phụ thuộc:** US093; US111
- **Tiêu chí chấp nhận:**
  1. *Cho* dữ liệu gộp có < 200 SV/câu (cấu hình), *khi* GV mở IRT *thì* nút bị vô hiệu kèm lý do "Cần ≥ 200 SV mỗi câu".
  2. *Cho* đủ mẫu, *khi* chạy Rasch *thì* thấy độ khó b (logit) và sai số từng câu, năng lực θ từng SV, chỉ số khớp infit/outfit MNSQ (chấp nhận 0,7–1,3, cấu hình) và bản đồ người–câu (Wright map); chọn 2PL thì có thêm độ phân biệt a.
  3. *Cho* bộ dữ liệu mô phỏng biết trước tham số (500 SV × 40 câu), *khi* chạy *thì* tương quan giữa b ước lượng và b thật ≥ 0,95.
  4. *Cho* kết quả, *khi* GV xác nhận *thì* b được ghi vào lịch sử thống kê câu như US111 (phục vụ CAT ở E12).
- **Ghi chú — công thức:** Rasch: P(X_si = 1) = exp(θ_s − b_i) / [1 + exp(θ_s − b_i)]; 2PL: P = 1 / [1 + exp(−a_i(θ_s − b_i))]. Chạy nền trên dịch vụ phân tích Python.

#### US216 — So sánh các kỳ
- **User story:** Là giảng viên, tôi muốn so sánh kết quả, chất lượng đề và mức đạt CLO của cùng học phần qua các học kỳ để thấy xu hướng và đánh giá hiệu quả các biện pháp cải tiến.
- **Actor:** Giảng viên · **Priority:** Could · **Points:** 3 · **Release:** R3 · **Sprint:** 32
- **Nguồn:** VKU (chu trình cải tiến mỗi học kỳ); TT04/2025; ĐX
- **Phụ thuộc:** US096; US010; US173 (tùy chọn); US184 (tùy chọn)
- **Tiêu chí chấp nhận:**
  1. *Cho* HP DBS201 có số liệu đã chốt của 3 học kỳ, *khi* GV mở "So sánh các kỳ" *thì* thấy bảng và biểu đồ đường của các chỉ số: điểm TB, tỷ lệ đạt, α (US173), % câu có D ≥ 0,20 và tỷ lệ đạt R_c của từng CLO; mỗi điểm dữ liệu ghi N của kỳ đó.
  2. *Cho* CLO3 đổi nội dung ở phiên bản đề cương 2026 (US010), *khi* so sánh *thì* CLO3 chỉ được so khi GV khai ánh xạ CLO cũ → mới; chưa khai *thì* hiện cảnh báo "CLO3 thay đổi ở đề cương 2026" và không nối đường của CLO3 qua mốc đổi.
  3. *Cho* một học kỳ có N < N_min (US094), *khi* hiển thị *thì* điểm dữ liệu của kỳ đó vẽ rỗng kèm nhãn "Mẫu nhỏ"; *cho* HP chỉ có 1 học kỳ có số liệu *thì* hiện "Cần ≥ 2 học kỳ có số liệu để so sánh".
  4. *Cho* báo cáo cải tiến học kỳ đang lập (US184), *khi* GV bấm "Chèn so sánh các kỳ" *thì* bảng và biểu đồ ở TC1 được chèn vào báo cáo.
- **Ghi chú:** Tách từ US184.

### A.12. E12 — Phát triển sau (Won't lần này)

#### US192 — Là trưởng bộ môn, tôi muốn duyệt câu hỏi, ma trận và đề của giảng viên trên phần mềm (duyệt/trả lại kèm nhận xét) để thay việc ký duyệt trên giấy.

- **Actor:** Trưởng BM · **Priority:** Won't · **Release:** Sau
- **Nguồn:** QĐ180 Đ4.1b, Đ4.1f; TN2.0

#### US193 — Là thành viên Hội đồng KH&ĐT khoa, tôi muốn nghiệm thu ngân hàng câu hỏi trực tuyến (phiếu PL7/PL9, xem PL10, biên bản điện tử) để rút ngắn thời gian nghiệm thu.

- **Actor:** HĐ KH&ĐT khoa · **Priority:** Won't · **Release:** Sau
- **Nguồn:** QĐ180 Đ4.1e, PL7, PL9, PL10

#### US194 — Là chuyên viên Phòng KT&ĐBCL, tôi muốn quản lý tập trung ngân hàng câu hỏi toàn trường, lập kế hoạch đầu học kỳ và tổ chức thi thử có phân tích để điều phối khảo thí thống nhất.

- **Actor:** P. KT&ĐBCL · **Priority:** Won't · **Release:** Sau
- **Nguồn:** QĐ180 Đ4.1a, Đ4.1d, Đ5

#### US195 — Là chuyên viên Phòng KT&ĐBCL, tôi muốn bốc thăm/tạo đề 3 tuần trước thi theo PL11 có Phòng Thanh tra–Pháp chế chứng kiến trên hệ thống và lập biên bản bàn giao PL12 để quy trình bảo mật đề có vết điện tử.

- **Actor:** P. KT&ĐBCL, TTPC · **Priority:** Won't · **Release:** Sau
- **Nguồn:** QĐ180 Đ4.1g, Đ5, PL11, PL12

#### US196 — Là cán bộ coi thi/chấm thi chuyên trách, tôi muốn điểm danh, xử lý vi phạm, làm phách/ghép phách và chấm bài được phân công để tổ chức thi tập trung tách khỏi giảng viên dạy lớp.

- **Actor:** CBCT, CBChT · **Priority:** Won't · **Release:** Sau
- **Nguồn:** VKU (số phách); TN2.0 (ExamSys Client)

#### US197 — Là thành viên Ban Giám hiệu, tôi muốn bảng điều khiển toàn trường (tiến độ NHCH theo khoa, chất lượng đề, mức đạt CLO/PLO các CTĐT) để ra quyết định quản lý chất lượng.

- **Actor:** BGH · **Priority:** Won't · **Release:** Sau
- **Nguồn:** TT04/2025; ĐX

#### US198 — Là quản trị hệ thống, tôi muốn tích hợp với hệ thống quản lý đào tạo (lấy danh sách lớp HP/SV tự động, đẩy bảng điểm đã khóa) để loại bỏ nhập liệu hai lần.

- **Actor:** QT · **Priority:** Won't · **Release:** Sau
- **Nguồn:** ĐX

#### US199 — Là quản trị hệ thống, tôi muốn đồng bộ với exam-core (KTest/caira-khaothi) để tổ chức thi tập trung quy mô lớn theo ca, phòng, máy.

- **Actor:** QT · **Priority:** Won't · **Release:** Sau
- **Nguồn:** KTest; caira

#### US200 — Là quản trị hệ thống, tôi muốn chuyển dữ liệu từ HTQLGD/Trắc nghiệm 2.0 (bộ câu hỏi, đề, lịch sử điểm) để giảng viên không phải nhập lại ngân hàng cũ.

- **Actor:** QT · **Priority:** Won't · **Release:** Sau
- **Nguồn:** QĐ180 Đ2; TN2.0

#### US201 — Là giảng viên/sinh viên, tôi muốn đăng nhập một lần bằng tài khoản Microsoft 365 của trường và dùng bài kiểm tra trong LMS qua LTI 1.3 để không phải nhớ thêm mật khẩu và làm việc ngay trên LMS.

- **Actor:** GV, SV · **Priority:** Won't · **Release:** Sau
- **Nguồn:** BM:Moodle; BM:Canvas; ĐX

#### US202 — Là giảng viên, tôi muốn tổ chức bài kiểm tra thích ứng (CAT) dựa trên tham số IRT đã hiệu chuẩn để đo năng lực chính xác hơn với ít câu hơn.

- **Actor:** GV · **Priority:** Won't · **Release:** Sau
- **Nguồn:** HT

#### US203 — Là giảng viên, tôi muốn AI gợi ý soạn câu hỏi/phương án nhiễu và gợi ý điểm tự luận (tôi luôn là người quyết định, có công khai việc dùng AI) để giảm thời gian soạn và chấm.

- **Actor:** GV · **Priority:** Won't · **Release:** Sau
- **Nguồn:** TT56/2026; ĐX


---

## Phụ lục B. Ma trận truy vết QĐ 180

Phụ lục này đối chiếu từng điều, khoản và từng biểu mẫu của QĐ 180/QĐ-ĐHKTĐN (ký ngày 19/4/2023) với các chức năng ở mục 2.2 và user story ở mục 2.4, Phụ lục A. Mức đáp ứng xét theo phạm vi giai đoạn này. Với các bước do Trưởng bộ môn, Hội đồng KH&ĐT khoa và Phòng KT&ĐBCL thực hiện, hệ thống giúp giảng viên chuẩn bị, xuất hồ sơ đúng mẫu, rồi ghi nhận lại kết quả duyệt làm ngoài hệ thống.

Quy ước cột **Mức đáp ứng**: **Đáp ứng** · **Hỗ trợ một phần** (GV chuẩn bị, bước duyệt làm ngoài hệ thống) · **Giai đoạn sau (E12)** · **Thủ tục giấy, ngoài phần mềm**.

### B.1. Truy vết theo điều, khoản

| Điều/khoản | Nội dung tóm tắt | FR | User story | Mức đáp ứng |
|:--|:--|:--|:--|:--|
| Đ1 | Phạm vi: ngân hàng câu hỏi thi KTHP dạng tự luận, trắc nghiệm, vấn đáp (và tự luận kết hợp trắc nghiệm, Đ3.1a); đối tượng áp dụng gồm GV và GV thỉnh giảng | FR-GV-10, FR-GV-11, FR-GV-23, FR-QT-01 | US025, US030, US032, US151, US015 | Đáp ứng |
| Đ1 | Mục đích: khách quan; giá trị, tin cậy; bao quát toàn bộ đề cương chi tiết; giảm sai sót khi ra đề | FR-GV-05, FR-GV-17, FR-GV-19, FR-GV-22, FR-GV-37 | US020, US042, US100, US037, US047, US054, US093, US173 | Đáp ứng |
| Đ2 | Công cụ tác nghiệp là phần mềm HTQLGD trên internet, phân quyền theo chức năng, nhiệm vụ | FR-GV-01, FR-GV-02, FR-QT-01 | US001, US007, US011, US135; US200 (E12) | Đáp ứng — phần phân quyền; việc hệ thống mới được công nhận thay hoặc bổ sung HTQLGD còn mở (VĐM26) |
| Đ3.1a | Không lập NHCH cho tiểu luận, thí nghiệm/thực hành, đồ án môn học, thực tập, ĐATN/KLTN — các hình thức này đánh giá bằng rubric | FR-GV-06, FR-GV-10, FR-GV-25, FR-GV-26 | US008, US021, US025, US118, US119, US120, US121, US168 | Đáp ứng |
| Đ3.1a | Trưởng BM đề xuất hình thức thi KTHP và xây dựng NHCH theo hình thức đó | FR-GV-03, FR-GV-06 | US008, US021 (GV khai hình thức); US192 (E12) | Hỗ trợ một phần |
| Đ3.1b | NHCH bao quát toàn bộ chương trình học phần | FR-GV-05, FR-GV-17 | US020, US130, US042, US100 | Đáp ứng |
| Đ3.1b | Cập nhật đầu mỗi học kỳ, trước khi giảng dạy | FR-GV-07, FR-GV-18 | US132, US147 | Đáp ứng (R2) |
| Đ3.1b | Dùng lâu dài cho nhiều khóa đào tạo | FR-GV-03, FR-GV-12 | US010, US033, US034, US144 | Đáp ứng |
| Đ3.1c | Mỗi đề thi, bộ câu hỏi thi phải có đáp án | FR-GV-11, FR-GV-22, FR-GV-23, FR-GV-28 | US030, US032, US054, US068, US150 | Đáp ứng |
| Đ3.1c | Đề, bộ câu hỏi được thống nhất trong bộ môn và Trưởng BM ký duyệt | FR-GV-18, FR-GV-24 | US043, US060 (ô ký), US146 (ghi nhận duyệt cho câu, đề, ma trận); US192 (E12) | Hỗ trợ một phần — ký duyệt làm ngoài hệ thống, hệ thống ghi nhận kèm biên bản |
| Đ3.1c | Đề, bộ câu hỏi và đáp án soạn theo mẫu thống nhất toàn Trường | FR-QT-03, FR-GV-18, FR-GV-24 | US027, US043, US059, US060 | Đáp ứng (cần bản .docx gốc — VĐM15) |
| Đ3.1d | Rõ ràng, chính xác, tin cậy, thực tế; ký hiệu, thuật ngữ thống nhất | FR-GV-11, FR-GV-13, FR-GV-17 | US026, US037, US115, US138 | Đáp ứng — soát tự động phần hình thức, phần chuyên môn qua phản biện |
| Đ3.1d | Bám sát nội dung đề cương chi tiết, chuẩn đầu ra học phần | FR-GV-04, FR-GV-12, FR-GV-19, FR-GV-22 | US019, US029, US041, US047, US056 | Đáp ứng |
| Đ3.1d | Phân loại được trình độ sinh viên | FR-GV-37, FR-GV-38 | US093, US174, US176 | Đáp ứng |
| Đ3.1d | Phù hợp thời gian thi; nội dung, thời gian làm bài, điểm hợp lý | FR-GV-12, FR-GV-20, FR-GV-23 | US029, US049, US057, US047 | Đáp ứng |
| Đ3.2a | Tự luận: câu hỏi phân nhóm theo phần/chương; độ khó 4 cấp độ (dễ, trung bình, tương đối khó, khó) | FR-GV-05, FR-GV-12, FR-GV-16 | US020, US025, US029, US112 | Đáp ứng |
| Đ3.2a | Mỗi đề do phần mềm chọn ngẫu nhiên theo tiêu chí bộ môn xác định | FR-GV-21, FR-GV-23 | US051, US052, US057 | Hỗ trợ một phần — GV khai tiêu chí, bộ môn duyệt ngoài hệ thống |
| Đ3.2a | Tối thiểu 05 đề/1 tín chỉ | FR-GV-17, FR-GV-23 | US150, US214, US042, US027 | Đáp ứng |
| Đ3.2a | Thang 10; mỗi đề ≥ 2 câu; mỗi câu nhiều ý; ý nhỏ nhất có điểm tối thiểu 0,1 | FR-GV-11, FR-GV-22, FR-GV-23, FR-GV-32 | US032, US057, US054, US165 | Đáp ứng |
| Đ3.2a | Thời gian làm bài: HP 2 TC 60 phút; HP ≥ 3 TC 90 phút | FR-QT-03, FR-GV-23, FR-GV-27 | US016, US045, US057 | Đáp ứng (HP 1 TC chưa có quy định — VĐM04) |
| Đ3.2b | Trắc nghiệm: ≥ 4 lựa chọn, chỉ 1 đáp án đúng | FR-GV-11, FR-GV-17, FR-GV-22 | US030, US027, US031, US054 | Đáp ứng |
| Đ3.2b | Biểu điểm thang 100, quy đổi sang thang 10 | FR-GV-31 | US084, US041 | Đáp ứng |
| Đ3.2b | Ngân hàng có ít nhất khoảng 100 câu/tín chỉ theo lộ trình bộ môn đề xuất | FR-GV-17 | US042, US027 | Đáp ứng |
| Đ3.2b | Câu hỏi của ngân hàng chia 4 cấp độ: ~25% tương đối dễ, ~35% trung bình, ~25% tương đối khó, ~15% khó | FR-GV-16, FR-GV-17, FR-GV-18 | US042, US027, US028, US043, US145 | Đáp ứng — tỷ lệ này là cơ cấu của ngân hàng, không áp cho từng đề |
| Đ3.2c | Vấn đáp: trên 50 câu hỏi cho mỗi học phần | FR-GV-11, FR-GV-17 | US032, US042, US027 | Đáp ứng |
| Đ4.1a | Đầu học kỳ P. KT&ĐBCL thông báo kế hoạch xây dựng NHCH | FR-QT-02 | US006, US147; US194 (E12) | Giai đoạn sau (E12) |
| Đ4.1b | Trưởng BM đăng ký học phần xây dựng NHCH (PL1), phân công GV ra đề, phản biện (PL2) | FR-GV-18 | US145; US192 (E12) | Hỗ trợ một phần |
| Đ4.1b | GV được phân công biên soạn câu hỏi thi và đáp án (PL3, PL4, PL5) | FR-GV-11, FR-GV-15, FR-GV-18 | US026, US030, US031, US032, US043, US150 | Đáp ứng |
| Đ4.1c | Trưởng BM tổ chức phản biện, sửa chữa, hoàn thiện NHCH (PL6, PL8) | FR-GV-13, FR-GV-18 | US135, US138, US139, US145, US146 | Hỗ trợ một phần |
| Đ4.1d | Trưởng BM tổ chức thẩm định NHCH và đáp án | FR-GV-18 | US146 | Hỗ trợ một phần |
| Đ4.1d | P. KT&ĐBCL tổ chức thi thử, phân tích kết quả, đánh giá NHCH trắc nghiệm | FR-GV-27, FR-GV-37, FR-GV-38 | US044, US093, US111, US177; US194 (E12) | Hỗ trợ một phần (thi thử do GV tự tổ chức — VĐM09) |
| Đ4.1e | Hội đồng KH&ĐT khoa nghiệm thu (PL7, PL9, PL10); GV chỉnh sửa theo đề nghị của Hội đồng | FR-GV-18, FR-GV-38 | US145, US177, US146, US139; US193 (E12) | Hỗ trợ một phần |
| Đ4.1f | GV nhập đề thi, câu hỏi thi vào phần mềm | FR-GV-11, FR-GV-15 | US038, US039, US142, US186 | Đáp ứng |
| Đ4.1f | Trưởng BM duyệt các câu hỏi đã nghiệm thu trên hệ thống | FR-GV-18 | US146; US192 (E12) | Hỗ trợ một phần |
| Đ4.1g | Trưởng BM nộp bản cứng nhận xét phản biện, biên bản nghiệm thu, văn bản liên quan cho P. KT&ĐBCL (bàn giao theo PL12) | FR-GV-15, FR-GV-18 | US213 (xuất PL12), US103, US043, US145, US146; US195 (E12) | Hỗ trợ một phần — hệ thống xuất PL12 điền sẵn; ký và nộp bản cứng ngoài hệ thống |
| Đ4.1h | Khi chưa dùng được phần mềm: GV tạo 2 đề (và đáp án) theo cấu trúc bộ môn, in khổ A4, ký tên; Trưởng BM ký duyệt; niêm phong 2 bì đề, 2 bì đáp án, nộp P. KT&ĐBCL | FR-GV-21, FR-GV-24 | US052, US059, US060, US061 | Hỗ trợ một phần — in, ký, niêm phong làm ngoài hệ thống |
| Đ4.2 | Theo chu kỳ 2 năm/lần tổng kiểm tra, rà soát, chỉnh sửa, bổ sung NHCH | FR-GV-18 | US147, US212 | Đáp ứng (R2) |
| Đ4.2 | Mỗi học kỳ xem xét chỉnh sửa, bổ sung theo quy trình Đ4.1; đầu học kỳ thông báo kế hoạch bằng văn bản cho P. KT&ĐBCL | FR-GV-12, FR-GV-18 | US034, US132, US147 | Hỗ trợ một phần |
| Đ4.2 | Bổ sung, chỉnh sửa NHCH hoàn thành trước khi thi KTHP ít nhất 30 ngày | FR-GV-18, FR-GV-28 | US205 (lịch thi KTHP), US046, US147, US068 | Đáp ứng |
| Đ5 | NHCH lưu trong cơ sở dữ liệu và được mã hóa | FR-QT-06 | US018 (NFR11) | Đáp ứng |
| Đ5 | Phân quyền: chỉ người được cho phép, trong khoảng thời gian xác định, mới dùng các chức năng nhập, duyệt, xem, cập nhật câu hỏi, lấy đề ngẫu nhiên, trộn đề | FR-GV-02, FR-GV-07, FR-GV-10, FR-QT-01 | US007, US011, US135, US015, US046; US016 (tham số cửa sổ sinh/xuất đề thi KTHP — VĐM33) | Đáp ứng — thời hạn chia sẻ, đóng băng và cửa sổ sinh/xuất đề thi KTHP |
| Đ5 | Tổ trưởng CNTT và Trưởng P. KT&ĐBCL quản lý, bảo mật CSDL NHCH | FR-QT-06 | US017, US018, US007 (NFR11, NFR12) | Đáp ứng |
| Đ5 | Ba tuần trước khi thi KTHP, P. KT&ĐBCL chọn/tạo đề thi (biên bản bốc thăm PL11) | FR-GV-23 | US205 (mốc 3 tuần), US058; US195 (E12) | Hỗ trợ một phần — GV xuất bộ đề để bàn giao, được nhắc và ghi nhận kết quả chọn đề bên ngoài |
| Đ5 | Tự luận: chọn ngẫu nhiên 1 đề chính thức và 1 đề dự bị cho mỗi lớp HP (hoặc các lớp cùng HP thi cùng giờ) | FR-GV-23, FR-GV-28 | US058, US067 | Đáp ứng — với bài GV tự tổ chức; thi KTHP chỉ ghi nhận |
| Đ5 | Trắc nghiệm: tạo đề theo cấu trúc do bộ môn quy định cho các lớp HP thi cùng giờ | FR-GV-19, FR-GV-21 | US041, US047, US051, US063 | Đáp ứng |
| Đ5 | Trắc nghiệm: mỗi đề 30–50 câu tùy số tín chỉ | FR-QT-03, FR-GV-19, FR-GV-22 | US016, US047, US054 | Đáp ứng (ánh xạ tín chỉ → số câu — VĐM04) |
| Đ5 | Tối thiểu 2 mã đề; phần mềm trộn thứ tự câu, thứ tự lựa chọn và sinh đáp án theo mã đề | FR-GV-22, FR-GV-24, FR-GV-27 | US055, US061, US063, US065 | Đáp ứng |
| Đ5 | Vấn đáp: tạo ngẫu nhiên đề với số đề ≥ 50% số SV trong phòng thi | FR-GV-23, FR-GV-29 | US117, US161, US068 | Đáp ứng (R2) |
| Đ5 | P. KT&ĐBCL nhân bản, bảo mật đề thi và mã đáp án đã chọn để tổ chức thi | FR-GV-24, FR-GV-29 | US060, US159, US017 (NFR11); US195 (E12) | Giai đoạn sau (E12) |
| Đ6a | Sai sót phát hiện trước khi thi: khoa/bộ môn chỉnh sửa và thông báo P. KT&ĐBCL | FR-GV-12, FR-GV-18, FR-GV-24 | US034, US046 (sinh "Thông báo chỉnh sửa" gửi P. KT&ĐBCL), US062, US105 | Đáp ứng |
| Đ6b | Sai sót phát hiện trong khi thi: CBCT báo P. KT&ĐBCL; P. KT&ĐBCL báo BGH | FR-GV-28, FR-GV-30 | US067; US196 (E12) | Hỗ trợ một phần |
| Đ6c | Sai sót phát hiện sau khi thi: khoa/bộ môn điều chỉnh thang điểm cho hợp lý, phối hợp P. KT&ĐBCL xử lý kết quả | FR-GV-31, FR-GV-35 | US109, US128, US129 | Đáp ứng (R1: US109 chấm lại, cho điểm tối đa câu sai; R2: US128, US129) |
| Đ6d | Đề thi bị lộ: P. KT&ĐBCL báo BGH; các đơn vị phối hợp xác minh nguyên nhân | FR-GV-12, FR-GV-28, FR-QT-06 | US067 (đề xuất tạm khóa câu của đề bị lộ, xuất nhật ký), US207, US035, US017 | Hỗ trợ một phần |
| Đ7 | Điều khoản thi hành: P. KT&ĐBCL lập kế hoạch xây dựng NHCH từng HP, kế hoạch và tập huấn sử dụng phần mềm, điều chỉnh định mức chi hỗ trợ; hiệu lực từ ngày ký | — | — (hướng dẫn trong ứng dụng — NFR22; phiên bản hồ sơ lớp Trường khi quy định thay đổi — US016) | Thủ tục giấy, ngoài phần mềm |

*Bảng 2.37. Truy vết QĐ 180 theo điều, khoản*

Sau khi rà soát, các điểm trước đây chưa được phủ đã được bổ sung user story: xuất PL12 và PL13 (US213); khai lịch thi KTHP để tính mốc 30 ngày (Đ4.2) và 3 tuần (Đ5) (US205); ghi nhận phản biện, nghiệm thu ở mức đề và ma trận (US146); ngân hàng đề tự luận lên Release 1 (US150).

### B.2. Truy vết theo biểu mẫu PL1–PL13

| Phụ lục | Tên biểu mẫu | Hệ thống xuất/ghi nhận | User story | Ghi chú |
|:--|:--|:--|:--|:--|
| PL1 | Danh sách các học phần đăng ký xây dựng ngân hàng đề thi, câu hỏi thi, đáp án (gửi P. KT&ĐBCL; Trưởng khoa, Trưởng BM ký) | Xuất dòng học phần của GV, gồm tên HP, mã HP, số TC, hình thức thi, tháng hoàn thành, để bộ môn tổng hợp và ký tay | US145 | Mẫu không có cột GV biên soạn/phản biện. Cột "Hoàn thành" chưa có trường dữ liệu tương ứng |
| PL2 | Bảng phân công biên soạn đề thi, câu hỏi thi, đáp án thi KTHP (Trưởng BM ký) | Xuất điền sẵn: GV, "từ đề/câu … đến đề/câu", số đề/số câu (suy từ người soạn) | US145 | Mẫu chỉ phân công biên soạn, không có phân công phản biện |
| PL3 | Đề thi kết thúc học phần — tự luận (theo "Đề số"; thời gian làm bài không kể thời gian chép/phát đề; được/không được dùng tài liệu; GV biên soạn và Trưởng BM ký) | Xuất theo từng đề trong ngân hàng đề tự luận | US043, US057, US059, US150 | Mẫu lập theo ĐỀ, không phải danh sách câu |
| PL4 | Đáp án đề thi kết thúc học phần — tự luận (theo "Đề số"; câu hỏi, đáp án từng ý, điểm; tổng 10 điểm) | Xuất theo từng đề | US043, US060, US150 | — |
| PL5 | Câu hỏi và đáp án thi KTHP — trắc nghiệm (4 nhóm: tương đối dễ, trung bình, tương đối khó, khó; mỗi nhóm có số câu, tỷ lệ %, thời gian trả lời phút/câu; phương án A–D; ý trả lời đúng) | Xuất từ ngân hàng; thang riêng quy về 4 mức theo ánh xạ | US043, US112 | Thời gian "phút/câu" ghi theo nhóm, cần quy tắc tổng hợp từ thời gian (giây) của từng câu |
| PL6 | Phản biện đề thi tự luận, trắc nghiệm và đáp án thi KTHP (theo "Đề số"; hình thức, 5 yêu cầu chuyên môn, đề xuất chỉnh sửa, kết luận; GV phản biện ký) | Xuất phiếu điền sẵn thông tin đề, GV ra đề, GV phản biện để ký tay | US145, US138 | Phản biện điện tử theo câu (PL8); mở rộng phản biện theo đề (PL6) cho đề tự luận |
| PL7 | Biên bản phản biện và nghiệm thu đề thi tự luận và đáp án (Hội đồng KH&ĐT khoa/bộ môn) | Ghi nhận: đính kèm bản scan, cập nhật kết quả | US146; US193 (E12) | Có thể xuất khung điền sẵn thông tin đề (Could) |
| PL8 | Phản biện câu hỏi thi và đáp án thi KTHP (mỗi câu: mức độ khó; 6 tiêu chí × nhận xét, đề nghị sửa; kết luận) | Xuất phiếu điền sẵn danh sách câu; phản biện điện tử trên hệ thống | US145, US138, US139 | Bố cục mẫu: mỗi câu một bảng 6 dòng tiêu chí |
| PL9 | Biên bản phản biện và nghiệm thu câu hỏi trắc nghiệm và đáp án (Hội đồng; mỗi câu: mức độ, GV biên soạn, GV phản biện, 6 tiêu chí × nhận xét, kết luận) | Ghi nhận: đính kèm scan và bảng kết luận từng câu | US146; US193 (E12) | Dữ liệu để điền sẵn đã có trong hệ thống (Could) |
| PL10 | Biên bản đánh giá bộ câu hỏi thi trắc nghiệm và đáp án thi cuối kỳ (Hội đồng; A. số lượng, tỷ lệ theo 4 loại; B. thời gian trả lời ngắn nhất, dài nhất, trung bình theo loại; C. đề nghị bổ sung theo phần nội dung; D. phương án đề 1–3) | Xuất điền sẵn phần A, B, C (gợi ý) và D để Hội đồng ký | US209, US177 | US209 lập PL10 (mục D điền từ ma trận đề); US177 bổ sung số liệu thực nghiệm |
| PL11 | Biên bản bốc thăm đề thi KTHP (P. KT&ĐBCL, P. TTPC; tự luận: ngày, ca, đề số; trắc nghiệm: phương án, số câu, số mã đề) | Ghi nhận kết quả chọn đề bên ngoài, kèm bản scan | US058; US195 (E12) | Bốc thăm trên phần mềm để giai đoạn sau |
| PL12 | Biên bản bàn giao (khoa/bộ môn → P. KT&ĐBCL; mỗi HP: đề/câu hỏi và đáp án gồm bản in, dữ liệu đã nhập hệ thống, hồ sơ phản biện và nghiệm thu; số đề thi) | Xuất dòng HP điền sẵn cùng danh mục hồ sơ đã có trên hệ thống để bộ môn ký | US213; US195 (E12) | Do khoa/bộ môn lập để bàn giao P. KT&ĐBCL |
| PL13 | Đề nghị phương án đề thi KTHP (theo học kỳ; lớp HP, hình thức thi, phương án đề thi, thời gian làm bài; Trưởng BM/khoa ký) | Xuất theo học kỳ: lớp HP, hình thức thi, phương án đề thi, thời gian làm bài | US213 | Phương án đề lấy từ PL10 mục D (US209) |

*Bảng 2.38. Truy vết QĐ 180 theo biểu mẫu PL1–PL13*

---

## Phụ lục C. Thuật ngữ và viết tắt

### C.1. Viết tắt

| Viết tắt | Diễn giải |
|:--|:--|
| AUN-QA | Mạng lưới đảm bảo chất lượng các trường đại học ASEAN (bộ tiêu chuẩn kiểm định) |
| BM | Bộ môn |
| CLO | Chuẩn đầu ra học phần (Course Learning Outcome) |
| CTĐT | Chương trình đào tạo |
| CTT | Lý thuyết khảo thí cổ điển (Classical Test Theory) |
| ĐX | Đề xuất mới — yêu cầu không có trong quy định hiện hành |
| GV | Giảng viên |
| HP | Học phần |
| HTQLGD | Phần mềm Hệ thống quản lý giáo dục của Trường (QĐ 180 Đ2) |
| IRT | Lý thuyết ứng đáp câu hỏi (Item Response Theory) |
| KT&ĐBCL | (Phòng) Khảo thí và Đảm bảo chất lượng |
| KTHP | Kết thúc học phần |
| MA_ND | Mã nội dung đo — đơn vị kiến thức được đo |
| MoSCoW | Thang ưu tiên Must / Should / Could / Won't |
| NFR | Yêu cầu phi chức năng |
| NHCH | Ngân hàng câu hỏi |
| OMR | Nhận dạng dấu quang học — chấm phiếu trả lời trắc nghiệm từ ảnh |
| PI | Chỉ số thực hiện (Performance Indicator) của PLO |
| PL1–PL13 | 13 phụ lục biểu mẫu ban hành kèm QĐ 180 |
| PLO | Chuẩn đầu ra chương trình đào tạo |
| QT | Quản trị hệ thống |
| SEB | Safe Exam Browser — trình duyệt khóa dùng khi thi |
| SV | Sinh viên |
| TC | Tín chỉ |
| TL / TN / VĐ | Tự luận / Trắc nghiệm / Vấn đáp |
| UC / US | Use case / User story |

### C.2. Thuật ngữ

| Thuật ngữ | Định nghĩa dùng trong tài liệu |
|:--|:--|
| **Ngân hàng câu hỏi (NHCH)** | Tập câu hỏi của một học phần, theo một hình thức (TN, TL hoặc VĐ), có đáp án/hướng dẫn chấm và siêu dữ liệu (CLO, chương, độ khó…), dùng để sinh đề |
| **Ngân hàng đề** | Tập đề hoàn chỉnh (kèm đáp án) của một học phần đã được lập sẵn — chủ yếu cho tự luận (QĐ 180: ≥ 05 đề/tín chỉ; PL3/PL4 lập theo từng "Đề số") |
| **Mục đích ngân hàng** | *Thi KTHP* / *Kiểm tra thành phần* / *Luyện tập*. Quy tắc QĐ 180 cấp ngân hàng (định mức, cơ cấu độ khó 25/35/25/15) chỉ áp cho ngân hàng mục đích *Thi KTHP*, mức Cảnh báo; ngân hàng mục đích *Thi KTHP* chỉ gắn được vào thành phần có cờ Thi KTHP |
| **Câu hỏi** | Đơn vị nhỏ nhất trong NHCH, có **mã câu bất biến** và nhiều **phiên bản** nội dung |
| **Phiên bản câu hỏi** | Một lần sửa nội dung câu hỏi tạo phiên bản mới; đề và bài làm đã dùng luôn giữ đúng phiên bản lúc dùng |
| **Câu chùm** | Một dữ kiện dùng chung (tình huống, bảng, hình) kèm 3–5 câu con; các câu con phải **độc lập cục bộ** — không cần kết quả của nhau |
| **Phương án nhiễu** | Phương án sai của câu trắc nghiệm; mỗi nhiễu nên bắt một lỗi nhận thức cụ thể |
| **Độ khó danh nghĩa** | Mức độ khó do GV gán khi soạn, lưu mã cố định **M1–M4**; nhãn hiển thị theo hình thức: trắc nghiệm "Tương đối dễ / Trung bình / Tương đối khó / Khó" (QĐ 180 Đ3.2b), tự luận "Dễ / Trung bình / Tương đối khó / Khó" (Đ3.2a). Hồ sơ học phần có thể khai thang riêng (vd D/TB/K/RK của DBS201) kèm ánh xạ về M1–M4. Ký hiệu [D]/[TB]/[K] của Trắc nghiệm 2.0 là mức nhận thức, khi nhập được ánh xạ mặc định sang M1/M2/M3 và GV xác nhận |
| **Độ khó thực nghiệm (p)** | Tỷ lệ SV trả lời đúng (TN) hoặc điểm trung bình ÷ điểm tối đa (TL) sau một lần kiểm tra; nhãn phân loại theo p luôn ghi kèm "(thực nghiệm)" để không lẫn với độ khó danh nghĩa |
| **Độ phân biệt (D)** | Hiệu tỷ lệ đúng (hoặc điểm TB chuẩn hóa) giữa nhóm 27% điểm cao và nhóm 27% điểm thấp |
| **Ma trận đề / bảng đặc tả** | Bảng phân bổ số câu và điểm của một đề theo các chiều (CLO, chương, độ khó, Bloom, thuộc tính mở rộng) |
| **Bảng "đề đáp ứng CLO"** | Bảng 7 cột kèm đề (CLO, nội dung CLO, hình thức, trọng số %, câu số, điểm tối đa, đánh dấu đo PLO) — chỉ có trong **bản giảng viên** |
| **Đề gốc** | Một tập câu hỏi đã chốt cho một đề. Khi cần "các đề không trùng câu" (nghĩa "mã đề" trong mẫu DBS201), tài liệu gọi là **n đề gốc không trùng câu** |
| **Mã đề** | Một hoán vị của đề gốc (thứ tự câu, thứ tự phương án — trừ câu *không đảo phương án*) kèm đáp án riêng (QĐ 180 Đ5: ≥ 2 mã đề cho thi KTHP trắc nghiệm) |
| **Phương án đề thi** | Cấu trúc đề dùng trong PL10, PL11, PL13: tổng thời gian làm bài và số câu theo 4 mức độ khó |
| **Đề chính thức / đề dự bị** | Đề dùng cho buổi kiểm tra / đề thay thế khi đề chính thức gặp sự cố (QĐ 180 Đ5). Với thi KTHP, việc chọn đề chính thức và dự bị do P. KT&ĐBCL thực hiện 3 tuần trước thi. Không dùng "dự bị" cho các nghĩa khác: *bản in dư*, *đề dư*, *đề giấy thay thế* (2 đề giấy khi chưa dùng được phần mềm — Đ4.1h) |
| **Phiếu vấn đáp** | Một tổ hợp câu hỏi vấn đáp để SV bốc thăm; ≥ 2 câu/phiếu (ĐX); số phiếu ≥ 50% số SV trong phòng (QĐ 180 Đ5) |
| **Thành phần đánh giá** | Một cột điểm của học phần theo đề cương (vd chuyên cần, giữa kỳ, đồ án, cuối kỳ) — có hình thức, trọng số %, các CLO được đo, và **cờ Thi KTHP** |
| **Thi KTHP** | Thi kết thúc học phần — bài kiểm tra thuộc thành phần đánh giá có cờ Thi KTHP. Mọi quy tắc QĐ 180 cấp đề và cấp bài (30–50 câu, ≥ 2 mã đề, 60/90 phút, đề chính thức + dự bị, đóng băng 30 ngày, cửa sổ sinh/xuất đề) chỉ kích hoạt theo thuộc tính này |
| **Lịch thi KTHP** | Ngày, ca, hình thức thi KTHP do P. KT&ĐBCL công bố, được GV khai cho lớp học phần để hệ thống tính mốc đóng băng 30 ngày và mốc 3 tuần |
| **Bài kiểm tra** | Một lần tổ chức đánh giá cụ thể cho một hoặc nhiều lớp HP, thuộc một thành phần đánh giá, theo kênh trực tuyến, giấy hoặc vấn đáp |
| **Lượt làm bài** | Một lần SV làm một bài kiểm tra trực tuyến, từ lúc bắt đầu đến khi nộp |
| **Rubric** | Bảng tiêu chí × mức chất lượng dùng chấm đồ án, tiểu luận, thực hành, thuyết trình; mỗi tiêu chí gắn CLO (và PI) và có trọng số |
| **Bài đánh giá theo rubric** | Một nhiệm vụ đồ án/BTL, tiểu luận, thực hành hoặc thuyết trình giao cho SV (cá nhân hoặc nhóm), có hạn nộp sản phẩm và được chấm theo rubric — khác với *bài kiểm tra* làm theo đề |
| **Hồ sơ cấu hình** | Tập tham số và quy tắc áp cho NHCH/đề: **lớp Trường** (mặc định theo QĐ 180, do QT đặt) và **lớp học phần** (GV siết thêm, vd hồ sơ DBS201) |
| **Thuộc tính mở rộng** | Trường dữ liệu do hồ sơ học phần khai thêm cho câu hỏi (vd KHOI, CAP_NHAM, LOAI_DU_KIEN của DBS201) |
| **Quy tắc soát** | Điều kiện kiểm tra tự động trên câu hỏi, ngân hàng hoặc mã đề; mức **Chặn** (không cho duyệt/xuất) hoặc **Cảnh báo** |
| **Quan hệ "không chung đề"** | Hai câu không được xuất hiện cùng một mã đề (trùng ý hoặc lộ đáp án của nhau); khai đối xứng |
| **Đóng băng ngân hàng** | Khoảng thời gian trước ngày thi KTHP (mặc định 30 ngày, QĐ 180 Đ4.2) không cho sửa câu hỏi của ngân hàng mục đích Thi KTHP; sửa sai sót trong thời gian này phải kèm lý do và sinh "Thông báo chỉnh sửa" gửi P. KT&ĐBCL (Đ6a) |
| **Không đảo phương án** | Cờ trên câu trắc nghiệm để giữ nguyên thứ tự phương án khi trộn mã đề |
| **Nhãn "[Từ R2]"** | Đánh dấu một tiêu chí chấp nhận của US thuộc Release 1 chỉ được kiểm thử khi chức năng liên quan của Release 2 đã có |
| **Mức đạt CLO** | Tỷ lệ điểm SV đạt được trên tổng điểm tối đa của các câu/ý/tiêu chí gắn CLO đó; CLO đạt ở mức lớp khi tỷ lệ SV vượt ngưỡng ≥ chỉ tiêu |
| **Hàng đợi soát tay (OMR)** | Danh sách phiếu/ô mà máy nhận dạng không chắc chắn (ô mờ, tô kép, mã SV lạ) để GV xác nhận |
| **Điều chỉnh sai đề** | Xử lý sau kiểm tra khi phát hiện câu sai (đổi đáp án, chấp nhận nhiều đáp án, cho điểm tất cả, loại câu) và tính lại điểm (QĐ 180 Đ6c) |

---

## Phụ lục D. Vấn đề mở và giả định cần xác nhận

Các điểm dưới đây chưa có trong quy định hoặc chưa được xác nhận. Tài liệu đã **giả định** một phương án (cột "Giả định hiện tại") và thiết kế thành **tham số cấu hình** để khi có quyết định chỉ cần đổi tham số, không phải sửa hệ thống.

### D.1. Quy định cần đối chiếu hoặc bổ sung

| Mã | Vấn đề | Giả định hiện tại | US ảnh hưởng | Cần xác nhận |
|:--:|:--|:--|:--|:--|
| VĐM01 | **TT 56/2026 chưa có nguyên văn**: số điểm thành phần tối thiểu, thi cuối kỳ ≥ 50%, "đánh giá từ xa" ≤ 50%, mức xác thực danh tính, yêu cầu khai báo dùng AI, điều khoản chuyển tiếp theo khóa tuyển | Bộ quy chế theo khóa là tham số; bài làm tại phòng máy có GV giám sát **không** tính là "từ xa" | US009, US101, US106 | P. Đào tạo, P. Thanh tra – Pháp chế |
| VĐM02 | **QĐ 180 căn cứ TT 08/2021** — cần sửa đổi theo TT 56/2026 và bổ sung những điểm còn trống (CLO cho từng câu, ma trận, p/D, tái dùng, lưu trữ) | Hệ thống áp QĐ 180 hiện hành làm hồ sơ lớp Trường | US016, US027 | P. KT&ĐBCL |
| VĐM03 | **Mức áp dụng định mức QĐ 180**: theo nguyên văn Đ3.2b, tỷ lệ 25/35/25/15 là **cơ cấu của ngân hàng**; cơ cấu của từng đề do bộ môn quy định (Đ5). Cần xác nhận: có áp định mức cho ngân hàng dùng cho kiểm tra thành phần không; mức Chặn hay Cảnh báo | Quy tắc cấp ngân hàng áp cho ngân hàng mục đích *Thi KTHP*, mức Cảnh báo (QĐ ghi "khoảng"; dung sai ±5 điểm % là ĐX). Ngân hàng kiểm tra thành phần (vd DBS201 dùng 40/30/20/10) không bị ràng buộc. Cơ cấu độ khó của đề: không ràng buộc mặc định; nếu hồ sơ HP khai cấu trúc đề của bộ môn thì lệch → Cảnh báo có lý do | US016, US027, US028, US042, US047 | P. KT&ĐBCL |
| VĐM04 | **Khoảng trống định lượng của QĐ 180**: ánh xạ số tín chỉ → số câu (30–50); thời lượng đề trắc nghiệm; thời lượng đề tự luận cho HP 1 TC và ≥ 4 TC; "ý nhỏ nhất 0,1 điểm" là điểm tối thiểu hay bước điểm | Chỉ kiểm khoảng 30–50 câu; 1 TC = 45 phút (tham số); 0,1 là điểm tối thiểu của ý | US016, US047, US057, US165 | P. KT&ĐBCL |
| VĐM05 | **Nhãn 4 mức độ khó** không thống nhất (Đ3.2a "dễ" — Đ3.2b "tương đối dễ"); ánh xạ ký hiệu [D]/[TB]/[K] của Trắc nghiệm 2.0 (3 mức, gần Bloom) | Nhãn chuẩn cấu hình được; ánh xạ [K] → "Tương đối khó" | US039, US112 | P. KT&ĐBCL |
| VĐM06 | **Dạng câu ngoài "một đáp án đúng"** (nhiều đáp án, đúng/sai nhiều ý, trả lời ngắn…) có được dùng cho thi KTHP không | Tắt cho thi KTHP; bật cho kiểm tra thường xuyên/giữa kỳ (nhãn ĐX) | US031, US136, US083 | P. KT&ĐBCL |
| VĐM07 | **Nghĩa của "mã đề"**: hoán vị của cùng một bộ câu (QĐ 180) hay các bộ câu khác nhau (mẫu DBS201) | Hỗ trợ cả hai; mặc định cho thi KTHP là hoán vị | US052, US055 | P. KT&ĐBCL |
| VĐM08 | **Phiếu vấn đáp**: "≥ 2 câu/phiếu" là đề xuất; QĐ 180 chỉ yêu cầu số phiếu ≥ 50% số SV/phòng (lặp phiếu vẫn hợp lệ) | Không lặp phiếu cho đến khi dùng hết một vòng; có chế độ "không lặp tuyệt đối" | US117, US161 | P. KT&ĐBCL |
| VĐM09 | **Thi thử do GV tự tổ chức** có được chấp nhận làm số liệu PL10 cho nghiệm thu (QĐ 180 Đ4.1d giao P. KT&ĐBCL) | Chấp nhận, ghi rõ nguồn số liệu trên PL10 | US177, US145 | P. KT&ĐBCL |
| VĐM10 | **Thời điểm tính "đã dùng"** của câu (thi thử, đề dự bị không kích hoạt) | Ghi khi bài kiểm tra chính thức kết thúc; thi thử và đề dự bị không kích hoạt không ghi | US062, US141 | P. KT&ĐBCL |
| VĐM11 | **Đóng băng 30 ngày** áp cho ngân hàng nào; xử lý khi ngày kiểm tra bị đổi vào trong cửa sổ đóng băng | Chỉ ngân hàng mục đích "Thi KTHP" gắn bài kiểm tra có ngày | US046 | P. KT&ĐBCL |
| VĐM12 | **Quy chế điểm của Trường**: bước làm tròn; hạn và quy trình phúc khảo (có được giảm điểm không); ngưỡng chênh lệch khi chấm hai vòng; hình thức xử lý vi phạm và mẫu biên bản | Làm tròn bước 0,1, nửa lên, chỉ ở điểm cuối; phúc khảo 7 ngày gửi, 10 ngày xử lý; chênh lệch 0,5 điểm | US084, US166, US170, US171, US163 | P. Đào tạo, P. KT&ĐBCL |
| VĐM13 | **Thời hạn lưu trữ TT 08/2025** (bài thi đến hết khóa học; bảng điểm; nhật ký hành vi) — chưa đối chiếu phụ lục gốc | Bài làm, ảnh phiếu, nhật ký hành vi lưu đến hết khóa học | US172 | P. Hành chính – lưu trữ |
| VĐM14 | **Ngưỡng thống kê và CLO**: N tối thiểu 30; ngưỡng r_pb; ngưỡng 5 dấu hiệu bất thường; ngưỡng đạt CLO θ = 50%, chỉ tiêu lớp τ = 70%; khoảng p mong đợi của 4 mức độ khó | Như giả định, cấu hình được; đề cương từng HP ghi đè được | US094, US095, US096, US179 | Hội đồng KH&ĐT khoa |

### D.2. Biểu mẫu, dữ liệu, hạ tầng

| Mã | Vấn đề | Giả định hiện tại | US ảnh hưởng | Cần xác nhận |
|:--:|:--|:--|:--|:--|
| VĐM15 | **Bản .docx gốc của PL1–PL13** (tệp QĐ 180 hiện có là bản scan); mẫu Word đề thi, bản GV, phiếu chấm rubric; mẫu Excel bảng điểm của P. Đào tạo | Mẫu là tệp .docx/.xlsx có trường giữ chỗ do QT tải lên, không viết cứng | US027, US043, US145, US059, US091 | P. KT&ĐBCL, P. Đào tạo |
| VĐM16 | **Phiếu OMR**: mẫu riêng của Trường hay mẫu phiếu Bộ GD&ĐT 2025; số chữ số mã SV; máy quét sẵn có tại khoa | Mẫu riêng cấu hình được; hỗ trợ cả ảnh quét và ảnh chụp | US124, US125, US126 | P. KT&ĐBCL, các khoa |
| VĐM17 | **Khóa theo IP** chỉ đúng khi mỗi máy phòng máy có IP riêng mà máy chủ nhìn thấy (không qua NAT/proxy); dải IP từng phòng | Chế độ khóa "theo IP" cho phòng máy, "theo phiên trình duyệt" cho bài làm từ xa | US098, US064, US079 | P. CNTT |
| VĐM18 | **Email do Trường cấp cho SV** (kích hoạt, quên mật khẩu, thông báo); máy chủ gửi thư | SV có email trường; nếu chưa có, R1 chỉ thông báo trong ứng dụng | US097, US014, US069 | P. CNTT |
| VĐM19 | **QT có được xem nội dung câu hỏi/đề** không (khi cần hỗ trợ kỹ thuật) | Mặc định không, chỉ xem siêu dữ liệu | US007, US017 | Ban Giám hiệu |
| VĐM20 | **Dữ liệu gốc** (SV, danh mục CTĐT – PLO – PI) khi chưa tích hợp hệ thống đào tạo; mô hình "một học phần một chủ" | GV nhập, QT xác nhận; mã HP duy nhất toàn hệ thống, GV khác tham gia qua chia sẻ | US099, US013, US011 | P. Đào tạo |
| VĐM21 | **Quy ước đề cương QĐ 346** (tối đa 5 CLO, CLO cốt lõi…) là quy định hay quy ước; số mức rubric (4 mức theo VKU hay 5 mức theo mẫu đề cương); mức Bloom dạng dải | Cảnh báo bật/tắt được; số mức rubric cấu hình 2–6; lưu dải Bloom + "mức chính" | US100, US102, US118 | P. Đào tạo |
| VĐM22 | **Căn cứ và đầu mối xử lý dữ liệu cá nhân** (thông báo hay đồng ý; kênh tiếp nhận yêu cầu của SV) | Thông báo + xác nhận; kênh liên hệ trong ứng dụng | US005, US004 | P. Thanh tra – Pháp chế |
| VĐM23 | **Dung lượng tệp đồ án kiến trúc** (bản vẽ A0/A1, .dwg, .rvt, video) và hạn mức lưu trữ | Hạn mức cấu hình; khuyến khích nộp đường link OneDrive trường cho tệp rất lớn | US123 | P. CNTT |
| VĐM24 | **Làm bài chính thức trên điện thoại** có được phép không | Có cấu hình "Cho phép thiết bị di động" theo bài, mặc định tắt với bài chính thức tại phòng máy | US072, US065 | P. KT&ĐBCL |
| VĐM25 | **Đề riêng cho từng SV** có dùng cho thi KTHP không (công bằng độ khó; α toàn bài không xác định) | Chỉ dùng cho kiểm tra thường xuyên; báo cáo chỉ số theo câu và theo ô ma trận | US152, US063, US173 | P. KT&ĐBCL |
| VĐM26 | **Quan hệ với exam-core và HTQLGD** (Trắc nghiệm 2.0): hệ nào giữ dữ liệu gốc; có chuyển ngân hàng cũ sang không | Để mở; thiết kế lớp tích hợp, mọi đối tượng gắn được mã ngoài | E12 | Ban Giám hiệu, P. KT&ĐBCL |
| VĐM27 | **Câu "Đã duyệt" vi phạm quy tắc Chặn mới thêm** (khi QT/GV bổ sung quy tắc) | Không tự hạ trạng thái; gắn cờ và mặc định loại khỏi nguồn rút đề, GV bật "cho phép" nếu cần | US037, US051 | P. KT&ĐBCL |
| VĐM28 | **Cập nhật hàng loạt nội dung câu qua Excel theo mã câu** (mẫu DBS201 coi Excel là bản xuất, không sửa ngược) | R1 chỉ nhập thêm mới; sửa hàng loạt để sau | US038, US103 | GV thí điểm |
| VĐM29 | **Mở rộng lược đồ JSON đề cương** (MA_ND, hình thức đánh giá, cờ trực tuyến, cờ Thi KTHP) và chức năng xuất đề cương ra JSON | Nhập phần lược đồ hiện có; phần thiếu GV khai trên hệ thống | US102 | P. Đào tạo |
| VĐM30 | **Safe Exam Browser**: cài đặt, duy trì ở phòng máy; khả năng dùng trên iOS/Android | Tùy chọn theo bài (R3); P. CNTT cài đặt | US187 | P. CNTT |
| VĐM31 | **Học phần tương đương dùng chung ngân hàng** (Trắc nghiệm 2.0 có "môn học tương đương") | Giai đoạn này chỉ sao chép câu giữa ngân hàng; liên kết dùng chung để sau | US144 | P. Đào tạo |
| VĐM32 | **Số liệu p/D nhập từ ngoài** (tệp .md/.xlsx kiểu DBS201) và số liệu hệ thống tính | Lưu tách nguồn, hiển thị cả hai, không trộn | US142, US111 | GV thí điểm |
| VĐM33 | **Cửa sổ thời gian sinh/xuất đề thi KTHP** (QĐ 180 Đ5: chỉ người được phân quyền "trong khoảng thời gian xác định" mới dùng chức năng) | Tham số lớp Trường, mặc định tắt; khi bật, sinh/xuất đề thi KTHP ngoài cửa sổ bị chặn | US016, US051, US059 | P. KT&ĐBCL |

*Bảng 2.39. Vấn đề mở cần xác nhận*
