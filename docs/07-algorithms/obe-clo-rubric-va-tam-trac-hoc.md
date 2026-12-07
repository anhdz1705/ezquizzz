# Thuật toán Đo lường OBE (CLO & Rubric), Trắc nghiệm Cổ điển (CTT) & SM-2

> Tài liệu chuẩn hóa toàn bộ công thức đang được tính toán ở Backend (`server/src/modules/reports/`, `server/src/modules/outcomes/`) và hiển thị trên giao diện Báo cáo.

---

## 1. Đo lường Chuẩn đầu ra Học phần (CLO Attainment)

Mỗi học phần khai báo 2 tham số chính trong bảng `courses`:
- **Ngưỡng đạt của sinh viên ($\theta$, `student_threshold`)**: tỷ lệ tối thiểu để một sinh viên được tính là **đạt** một CLO (mặc định `50%`, có thể cấu hình riêng theo học phần, ví dụ `60%`).
- **Chỉ tiêu đạt học phần ($\tau$, `course_target`)**: tỷ lệ sinh viên tối thiểu đạt CLO để lớp/học phần được kết luận **Đạt chuẩn đầu ra** (mặc định `70%`).

### Công thức tính
Với mỗi sinh viên $i$ và mỗi chuẩn đầu ra $c$:
1. **Độ thành thạo cá nhân ($m_{i,c}$)**:
   $$m_{i,c} = \frac{\text{Số câu (hoặc điểm) trả lời đúng gắn với } c}{\text{Tổng số câu (hoặc điểm) gắn với } c \text{ trong đề}} \times 100\%$$
2. **Đánh giá cá nhân**: Sinh viên $i$ được tính là **Đạt $c$** khi $m_{i,c} \ge \theta$.
3. **Tỷ lệ đạt CLO của bài thi / lớp ($R_c$)**:
   $$R_c = \frac{\text{Số sinh viên có } m_{i,c} \ge \theta}{\text{Tổng số sinh viên có đánh giá } c} \times 100\%$$
4. **Kết luận CLO**: Đạt khi $R_c \ge \tau$, ngược lại là Chưa đạt (cần củng cố giảng dạy).

---

## 2. Thang Rubric 4 Mức đồng bộ Ngưỡng Học phần

Thang Rubric phân loại năng lực sinh viên trên thang điểm 10 thành 4 mức, trong đó **ranh giới giữa Mức 1 (Chưa đạt) và Mức 2 (Đạt yêu cầu) được đồng bộ trực tiếp theo ngưỡng đạt $\theta$ của học phần** (`passing_score = student_threshold`):

| Mức Rubric | Nhãn mặc định | Khoảng điểm ví dụ ($\theta = 50\%$) | Khoảng điểm ví dụ ($\theta = 60\%$) |
| --- | --- | :---: | :---: |
| **Mức 1** | Chưa đạt | $0{,}0 \le x < 5{,}0$ | $0{,}0 \le x < 6{,}0$ |
| **Mức 2** | Đạt yêu cầu | $5{,}0 \le x < 7{,}0$ | $6{,}0 \le x < 7{,}0$ |
| **Mức 3** | Khá / Đạt chuẩn | $7{,}0 \le x < 8{,}5$ | $7{,}0 \le x < 8{,}5$ |
| **Mức 4** | Giỏi / Xuất sắc | $8{,}5 \le x \le 10{,}0$ | $8{,}5 \le x \le 10{,}0$ |

Cách đồng bộ này đảm bảo tính nhất quán tuyệt đối giữa kết luận **Đạt / Chưa đạt CLO** với **Xếp loại Rubric** của từng sinh viên (tránh mâu thuẫn sinh viên ở Mức 2 nhưng vẫn bị tính Chưa đạt).

---

## 3. Phân tích Chất lượng Câu hỏi theo Lý thuyết Trắc nghiệm Cổ điển (CTT)

Hệ thống tự động tính 2 chỉ số cốt lõi cho từng câu hỏi trong bài thi (`GET /api/teacher/reports/:quizId/item-analysis`):

### 3.1. Chỉ số Độ khó thực tế ($p$)
$$p = \frac{N_{\text{đúng}}}{N_{\text{tổng}}}$$
- **$p > 0{,}75$ (> 75%)**: Câu hỏi **Dễ** (phần lớn sinh viên trả lời đúng).
- **$0{,}35 \le p \le 0{,}75$ (35%–75%)**: Câu hỏi **Trung bình** (vùng tối ưu để phân hóa).
- **$p < 0{,}35$ (< 35%)**: Câu hỏi **Khó** (cần rà soát lại độ rõ ràng của đề hoặc mức độ giảng dạy).

### 3.2. Chỉ số Độ phân biệt ($D$ — Upper–Lower 27%)
Sắp xếp sinh viên theo tổng điểm bài thi, lấy nhóm **27% điểm cao nhất ($U$)** và nhóm **27% điểm thấp nhất ($L$)**:
$$D = p_U - p_L$$
- **$D \ge 0{,}40$**: Phân biệt **Rất tốt** — câu hỏi phân tách rõ nhóm học tốt và nhóm yếu.
- **$0{,}20 \le D < 0{,}40$**: Phân biệt **Chấp nhận được**, có thể cải thiện phương án nhiễu.
- **$D < 0{,}20$**: Phân biệt **Kém** (nếu $D < 0$, nhóm điểm thấp làm đúng nhiều hơn nhóm điểm cao — dấu hiệu đề bị sai đáp án hoặc diễn đạt gây hiểu nhầm).

### 3.3. Tương quan Thời gian làm bài & Điểm số
Biểu đồ phân tán (Scatter Plot) kết hợp hệ số tương quan **Pearson ($r$)** giữa thời lượng làm bài thực tế và điểm đạt được, giúp giảng viên phát hiện nhanh các bất thường như:
- Thời gian làm cực ngắn nhưng điểm tối đa (nguy cơ lộ đề / gian lận).
- Thời gian làm hết giờ nhưng điểm thấp (đề quá dài hoặc thiếu thời gian).

---

## 4. Thuật toán Rút đề theo Ma trận (Blueprint Sampling)

Khi tạo đề thi theo ma trận (`quiz_blueprint_rules`), mỗi quy tắc quy định `(clo_id, difficulty, count)`:
1. Kiểm tra tồn kho khả dụng (`POST /api/teacher/quizzes/blueprint/availability`) để tránh thiếu câu hỏi trùng lặp giữa nhiều CLO.
2. Khi sinh viên bắt đầu làm bài, thuật toán rút ngẫu nhiên không hoàn lại (Fisher–Yates Shuffle) đúng số câu cho từng ô ma trận, trộn thứ tự câu hỏi và trộn thứ tự phương án, rồi đóng băng vào 3 bảng `attempt_*_snapshots`.

---

## 5. Mô hình Ôn tập Ngắt quãng (SM-2 — Mở rộng CSDL)

Hệ thống thiết kế sẵn bảng `smart_review_cards` theo mô hình SuperMemo-2 (lưu `ease_factor` mặc định $2{,}5$, tối thiểu $1{,}3$; `repetitions`; `interval_days`) để sẵn sàng mở rộng tính năng ôn luyện cá nhân hóa trong giai đoạn tiếp theo (giao diện Cổng Sinh viên phiên bản hiện tại đã tinh gọn về 4 tab học vụ tập trung cho kỳ thi đại học):
- Khi sinh viên tự đánh giá mức độ nhớ $q \in [0, 5]$:
  - Nếu $q < 3$: đặt lại `repetitions = 0`, `interval = 1` ngày.
  - Nếu $q \ge 3$: tăng khoảng lặp ($1 \rightarrow 6 \rightarrow \text{interval} \times \text{EF}$) và cập nhật:
    $$EF' = \max\!\left(1{,}3,\; EF + \bigl(0{,}1 - (5 - q)(0{,}08 + (5 - q)\times 0{,}02)\bigr)\right)$$
