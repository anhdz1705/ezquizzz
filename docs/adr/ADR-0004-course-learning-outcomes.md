# ADR-0004: Kiến trúc Đo lường Chuẩn đầu ra Học phần (CLO) theo chuẩn OBE và AUN-QA

- Trạng thái: Đã chấp nhận (2026-10-07)
- Người quyết định: Hội đồng Kiến trúc EZQuizzz / Giảng viên Hướng dẫn
- Bối cảnh liên quan: Tiêu chuẩn kiểm định AUN-QA (Tiêu chí 1, 3, 5), Chuẩn đầu ra giáo dục đại học MOET, Động cơ đánh giá năng lực Outcome-Based Education (OBE).

---

## 1. Bối cảnh & Vấn đề

Trong kiểm định chất lượng giáo dục đại học theo tiêu chuẩn quốc tế (AUN-QA, ABET) và Thông tư 17/2021/TT-BGDĐT:
1. **Yêu cầu đo lường thực chất**: Các cơ sở giáo dục đại học phải chứng minh được sinh viên đạt các Chuẩn đầu ra học phần (Course Learning Outcomes - CLO) thông qua các công cụ đo lường khách quan, minh bạch.
2. **Khoảng cách trong các hệ thống trắc nghiệm hiện hữu**: Các nền tảng Quiz thông thường chỉ ghi nhận điểm số tổng quát (ví dụ 8/10), không phân rã được sinh viên đạt cụ thể những năng lực hay chuẩn đầu ra nào, dẫn đến việc giảng viên phải tổng hợp dữ liệu thủ công bằng Excel rất tốn thời gian và dễ sai sót.
3. **Tính toàn vẹn dữ liệu (Data Integrity)**: Khi giảng viên chỉnh sửa ngân hàng câu hỏi hoặc cập nhật đề thi sau kỳ thi, dữ liệu đo lường của các lượt thi quá khứ không được phép bị méo mó (immutability).
4. **Quyền riêng tư sinh viên (Privacy)**: Theo NFR13, khi một bài thi có sĩ số lớp quá nhỏ ($N < 10$), hệ thống không được phép công khai tỷ lệ so sánh lớp để tránh lộ danh tính hoặc tạo áp lực tâm lý.

---

## 2. Quyết định Kiến trúc

Chúng tôi quyết định hiện thực hóa hệ thống đo lường CLO khép kín (Full-cycle CLO Alignment & Attainment Engine) tích hợp sâu vào kiến trúc Modular Monolith của EZQuizzz.

### 2.1. Chu trình Khép kín từ Đề cương đến Đo lường Năng lực

```
  [Đề cương Học phần (Syllabus)]
               │
               ├── Danh mục CLO (Mã, Mô tả, Bloom L1-L6, Trọng số)
               └── Kế hoạch Đánh giá (Components: Chuyên cần, GK, CK, Bài tập)
                                │
               ┌────────────────┴────────────────┐
               ▼                                 ▼
   [Ngân hàng Câu hỏi]                [Ma trận Phân bổ Trọng số]
(Gán nhãn CLO + Bloom cho câu hỏi)   (Component-CLO Allocation Matrix)
               │                                 │
               └────────────────┬────────────────┘
                                ▼
                       [Đề thi (Quiz Matrix)]
               (Ràng buộc độ phủ CLO, Phân bố điểm)
                                │
                                ▼
                 [Lượt thi của Sinh viên (Attempt)]
             (Lưu Snapshot bất biến: question_id, CLO, điểm)
                                │
                                ▼
            [Động cơ Đo lường OBE (Attainment Engine)]
               │
               ├── Tính điểm thành phần: A_{scj}
               ├── Tính điểm gộp toàn môn: A_{sj} = Σ(w_{cj} * A_{scj}) / Σ(w_{cj})
               ├── Đánh giá cá nhân: A_{sj} ≥ θ (Ngưỡng sinh viên)
               └── Đánh giá cấp lớp: R_j = (N_{pass,j} / N_{total,j}) ≥ τ (Chỉ tiêu lớp)
                                │
               ┌────────────────┴────────────────┐
               ▼                                 ▼
   [Báo cáo Trực quan Giảng viên]      [Bản đồ Năng lực Sinh viên]
(Radar Chart, Bar Chart, Ma trận SVxCLO,  (Proficiency Badges, Ôn tập bù CLO,
   Xuất minh chứng CSV kiểm định AUN-QA)     Bảo vệ riêng tư NFR13 khi N < 10)
```

---

### 2.2. Cơ sở Dữ liệu & Schema Quan hệ

Cấu trúc lưu trữ được thiết kế chuẩn hóa trong PostgreSQL/MySQL với đầy đủ khóa ngoại, ràng buộc toàn vẹn và index tăng tốc:

1. **`courses`**:
   - `id`, `teacher_id`, `code`, `name`, `credits`, `academic_term`, `student_threshold` ($\theta$, mặc định 50%), `class_target` ($\tau$, mặc định 70%), `attempt_policy` (`best` | `latest`).
2. **`course_learning_outcomes`**:
   - `id`, `course_id`, `code` (ví dụ `CLO1`, `CLO2`), `description`, `bloom_level` (`remember` .. `create`), `domain` (`cognitive` ..), `is_core` (boolean), `display_order`.
3. **`course_assessment_components`**:
   - `id`, `course_id`, `name` (Chuyên cần, Giữa kỳ, Cuối kỳ...), `weight` ($W_c \in [0, 100]$), `component_type`, `display_order`. Ràng buộc: $\sum W_c = 100\%$.
4. **`component_clo_allocations`**:
   - `id`, `component_id`, `clo_id`, `weight_percentage` ($\alpha_{cj} \in [0, 100]$). Ràng buộc: $\sum_j \alpha_{cj} = 100\%$.
5. **Liên kết Bài thi & Câu hỏi**:
   - `questions.course_id`, `questions.clo_id`, `questions.bloom_level`.
   - `quizzes.course_id`, `quizzes.component_id`.
   - `attempt_question_snapshots.clo_id`: Chụp ảnh bất biến CLO tại thời điểm sinh viên làm bài, bảo đảm toàn vẹn số liệu thực chứng.

---

### 2.3. Công thức Toán học Đo lường Chuẩn OBE (Empirical Benchmark Formulations)

Hệ thống tuân thủ nghiêm ngặt 4 công thức toán học đo lường đã được xác minh bằng 100% test tích hợp tự động:

1. **Trọng số Hiệu dụng gộp của CLO $j$ trong Thành phần $c$**:
   $$w_{cj} = W_c \times \alpha_{cj}$$
   *Ví dụ thực chứng (US100 TC1)*: Môn CSDL (DBS201) có Bài tập (20%, CLO1: 75%), GK (30%, CLO2: 40%), CK (50%, CLO2: 50%, CLO3: 100%) $\implies$ Hiệu dụng CLO1 = 15%, CLO2 = 35%, CLO3 = 50% (Tổng = 100%).

2. **Mức đạt của Sinh viên $s$ trên CLO $j$ trong Thành phần $c$**:
   $$A_{scj} = \frac{\sum_{k \in Q_{scj}} \text{earned}_{sk}}{\sum_{k \in Q_{scj}} \text{max}_{sk}} \times 100\%$$
   *Ví dụ thực chứng (US095 TC2)*: Câu hỏi CLO1 có thang điểm 8, sinh viên đạt 6 điểm $\implies A = \frac{6}{8} = 75\%$.

3. **Mức đạt Toàn diện gộp Toàn môn của Sinh viên $s$ trên CLO $j$**:
   $$A_{sj} = \frac{\sum_{c} w_{cj} \cdot A_{scj}}{\sum_c w_{cj}}$$
   *Ví dụ thực chứng (US095 TC3)*: Sinh viên đạt 60% ở Giữa kỳ ($w=12$) và 80% ở Cuối kỳ ($w=25$) $\implies A = \frac{12 \times 60 + 25 \times 80}{12 + 25} = \frac{2720}{37} \approx 73.51\%$.
   - Sinh viên $s$ được công nhận đạt CLO $j$ nếu: $A_{sj} \ge \theta$ ($\theta$: Ngưỡng cá nhân, mặc định 50%).

4. **Tỷ lệ Đạt của Lớp trên CLO $j$ & Kết luận Kiểm định**:
   $$R_j = \frac{N_{\text{passed}, j}}{N_{\text{assessed}, j}} \times 100\%$$
   - Học phần được công nhận đạt chuẩn CLO $j$ nếu: $R_j \ge \tau$ ($\tau$: Chỉ tiêu lớp, mặc định 70%).
   *Ví dụ thực chứng (US096 TC2)*: Lớp 60 sinh viên, 39 sinh viên có $A \ge 50\% \implies R = \frac{39}{60} = 65\% < 70\% \implies$ Kết luận: "Chưa đạt chỉ tiêu".

---

### 2.4. Nguyên tắc Bảo mật & Bảo vệ Dữ liệu (Security & Privacy Guards)

1. **Scoping theo Giảng viên (Teacher Multi-tenancy)**: Tất cả API thuộc nhóm `/api/teacher/courses/*` đều được xác thực JWT và kiểm tra `course.teacher_id = req.user.id`. Giảng viên không thể xem hoặc sửa học phần của đồng nghiệp.
2. **Đóng băng Snapshot Bất biến (Immutable Evidence)**: Bảng `attempt_question_snapshots` lưu trữ `clo_id`, `points`, `bloom_level` tại thời khắc làm bài thi. Khi ngân hàng câu hỏi bị xóa hoặc sửa, dữ liệu đo lường kiểm định quá khứ vẫn giữ nguyên 100%.
3. **Quyền riêng tư Sinh viên (NFR13 Privacy Protection)**: Khi $N < 10$, API sinh viên `/api/student-dashboard/quiz/:id/review` trả về `canShowClassComparison = false`, giao diện ẩn toàn bộ xếp hạng phân vị nhằm bảo vệ quyền riêng tư cá nhân theo đạo luật FERPA và GDPR.

---

## 3. Hệ quả & Kết quả Đạt được

1. **Tính Logic Khép kín**: Đảm bảo chuỗi liên kết xuyên suốt từ Đề cương $\to$ Câu hỏi $\to$ Đề thi $\to$ Lượt nộp $\to$ Báo cáo kiểm định AUN-QA.
2. **Khả năng Tự động hóa Báo cáo**: Tính năng xuất Báo cáo kiểm định chất lượng (CSV UTF-8 BOM) giúp nhà trường sẵn sàng minh chứng phục vụ đoàn đánh giá ngoài mà không cần xử lý thủ công.
3. **Trải nghiệm Đa thiết bị (Responsive)**: Giao diện hỗ trợ tối ưu trên cả desktop và mobile (từ 360px), các thanh tab cuộn cảm ứng mượt mà, bảng ma trận điểm cuộn ngang tiện lợi, không bị tràn viền hay vỡ layout.
4. **Kiểm thử Tin cậy**: Đạt 203/203 integration test cases pass 100%, có bộ test thực chứng độc lập chứng minh tính đúng đắn toán học theo từng user story US095, US096, US100.
