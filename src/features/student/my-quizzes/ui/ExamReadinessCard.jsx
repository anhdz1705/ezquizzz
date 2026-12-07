import { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';

export default function ExamReadinessCard() {
    const [showRules, setShowRules] = useState(false);

    return (
        <section className="student-readiness-card student-readiness-card--compact" aria-label="Quy chế phòng thi trực tuyến">
            <div className="student-readiness-card__compact-bar">
                <div className="student-readiness-card__compact-title">
                    <ShieldCheck size={16} className="student-readiness-card__compact-icon" />
                    <span>Quy chế Phòng thi Trực tuyến &amp; Lưu ý Làm bài</span>
                </div>

                <button
                    type="button"
                    className="student-readiness-btn student-readiness-btn--rules"
                    onClick={() => setShowRules((prev) => !prev)}
                    aria-expanded={showRules}
                >
                    <span>{showRules ? 'Thu gọn quy chế' : 'Xem quy chế phòng thi'}</span>
                    {showRules ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
            </div>

            {showRules && (
                <div className="student-readiness-rules" aria-label="Nội dung quy chế phòng thi trực tuyến">
                    <ul className="student-readiness-rules__list">
                        <li>
                            <strong>1. Định danh học vụ chính quy:</strong> Sinh viên chỉ dự thi các ca thi thuộc lớp học phần đã đăng ký trong học kỳ. Kết quả ghi nhận trực tiếp theo Mã số sinh viên (MSSV).
                        </li>
                        <li>
                            <strong>2. Tự động lưu bài (Auto-save):</strong> Đáp án được đồng bộ liên tục lên máy chủ ngay khi chọn. Nếu mất kết nối mạng hoặc tải lại trang, thời gian và các câu đã làm vẫn được bảo toàn.
                        </li>
                        <li>
                            <strong>3. Giám sát phòng thi:</strong> Với ca thi có bật giám sát, việc thoát Toàn màn hình hoặc chuyển sang tab/cửa sổ khác sẽ bị ghi nhận vào nhật ký giám sát và tự động thu bài khi vượt ngưỡng.
                        </li>
                        <li>
                            <strong>4. Khóa phiên thiết bị &amp; Mã cứu hộ:</strong> Mỗi lượt thi chỉ hoạt động trên 1 thiết bị duy nhất. Nếu máy tính gặp sự cố cần đổi máy, báo ngay cho Giảng viên coi thi để được cấp Mã cứu hộ 1 lần.
                        </li>
                    </ul>
                </div>
            )}
        </section>
    );
}
