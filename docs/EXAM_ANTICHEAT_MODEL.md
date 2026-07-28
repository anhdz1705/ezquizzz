# Mô hình chống gian lận của EZQuizzz

## Phạm vi bảo vệ

EZQuizzz chạy trong trình duyệt thông thường nên không thể kiểm soát tuyệt đối
thiết bị của học viên. DevTools, thiết bị thứ hai, camera ngoài hoặc người hỗ trợ
ngoài màn hình đều nằm ngoài quyền kiểm soát của ứng dụng web.

Mục tiêu của hệ thống là:

1. tăng chi phí thực hiện hành vi gian lận;
2. tạo bằng chứng có thời gian và không bị ghi đè;
3. thực thi đúng chế tài mà giảng viên đã công bố;
4. không khóa nhầm mặc định.

Mặc định của mọi đề là `warn`. `auto_submit` và `lock` chỉ có hiệu lực khi giảng
viên chủ động chọn.

## Tín hiệu và mức độ tin cậy

| Tín hiệu | Nguồn | Giới hạn |
|---|---|---|
| Rời tab, copy, chuột phải, thoát fullscreen | Sự kiện trình duyệt | Client có thể sửa hoặc chặn |
| Heartbeat 15 giây | Client phải chứng minh đang hiện diện | Chặn request tạo khoảng trống thay vì nhật ký sạch |
| `presence_gap` trên 60 giây | Server tính từ hai mốc heartbeat | Chỉ được chốt thành sự kiện khi client kết nối lại; báo cáo vẫn hiển thị gap đang diễn ra |
| `concurrent_session` | Token thiết bị do server cấp | Phát hiện dùng cùng lượt thi từ nơi không giữ token hiện hành |
| Deadline và grace period | Đồng hồ MySQL/server | Không tin đồng hồ trên máy học viên |

## Nhật ký và chế tài

Mỗi sự kiện được `INSERT` vào `exam_session_events`; không còn cơ chế cắt 80 phần
tử rồi ghi đè JSON. Bộ đếm trong `exam_sessions` dùng phép cộng nguyên tử và được
cập nhật trong cùng transaction với sự kiện.

Khi số lần rời tab chạm `max_tab_switches`:

- `log`: chỉ lưu bằng chứng;
- `warn`: lưu và cảnh báo;
- `auto_submit`: chấm các đáp án đã lưu, nộp với lý do
  `anticheat_auto_submit`;
- `lock`: chuyển lượt thi sang `invalidated` để giảng viên xem xét.

Lượt `invalidated` vẫn tiêu thụ hạn mức làm bài. Điều này ngăn việc vô hiệu hóa
một lượt vi phạm vô tình cấp thêm lượt thi.

Với xung đột `deviceToken`, cấu hình `lock` đồng thời là chế độ thiết bị nghiêm
ngặt và trả `409 ATTEMPT_ACTIVE_ELSEWHERE`. Các chế độ còn lại ghi
`concurrent_session`, cảnh báo khi phù hợp và cấp lại token hoạt động để không khóa
nhầm một lần refresh hợp lệ.

## Nguyên tắc diễn giải

Một sự kiện đơn lẻ không chứng minh chắc chắn hành vi gian lận. Mất mạng, trình
duyệt tiết kiệm pin hoặc thao tác nhầm có thể tạo tín hiệu tương tự. Giảng viên
nên đối chiếu timeline, số lần lặp, khoảng trống hiện diện và quy chế đã thông báo
trước khi đưa ra kết luận.
