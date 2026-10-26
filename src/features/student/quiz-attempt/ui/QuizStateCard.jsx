import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, Loader2, ShieldAlert } from 'lucide-react';

// Thẻ trạng thái loading/lỗi của trang làm bài — JSX move nguyên văn từ QuizPlayPage (ARCH-023).

export function QuizLoadingCard() {
    return (
        <main className="quiz-shell quiz-shell--center">
            <div className="quiz-state-card">
                <Loader2 className="quiz-spin" size={34} />
                <h2>Đang chuẩn bị bài làm</h2>
                <p>Hệ thống đang tải câu hỏi và khôi phục đáp án đã lưu.</p>
            </div>
        </main>
    );
}

export function QuizErrorCard({ message }) {
    const isRosterBlocked = message?.includes('danh sách sinh viên') || message?.includes('ROSTER_NOT_ENROLLED');
    const isNotStarted = message?.includes('chưa đến thời gian mở') || message?.includes('EXAM_NOT_STARTED');
    const isClosed = message?.includes('đã kết thúc') || message?.includes('đã đóng') || message?.includes('EXAM_CLOSED');

    return (
        <main className="quiz-shell quiz-shell--center">
            <div className="quiz-state-card" style={{ maxWidth: '520px', padding: '32px 24px', textAlign: 'center' }}>
                <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '16px',
                    margin: '0 auto 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isRosterBlocked ? '#fee2e2' : isNotStarted ? '#fef3c7' : '#f1f5f9',
                    color: isRosterBlocked ? '#dc2626' : isNotStarted ? '#d97706' : '#475569',
                }}>
                    {isRosterBlocked ? <ShieldAlert size={36} /> : isNotStarted ? <Clock size={36} /> : <AlertTriangle size={36} />}
                </div>

                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                    {isRosterBlocked ? 'Quyền truy cập bị từ chối (403)' : isNotStarted ? 'Ca thi chưa mở' : isClosed ? 'Ca thi đã kết thúc' : 'Không thể mở bài thi'}
                </h2>

                <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '20px' }}>
                    {message || 'Bài thi không khả dụng hoặc chưa có câu hỏi nào.'}
                </p>

                {isRosterBlocked && (
                    <div style={{
                        background: '#fff1f2',
                        border: '1px solid #fecdd3',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        fontSize: '0.82rem',
                        color: '#9f1239',
                        textAlign: 'left',
                        marginBottom: '20px',
                    }}>
                        <strong>💡 Lưu ý:</strong> Đề thi này yêu cầu sinh viên phải có trong Danh sách sinh viên chính quy (Roster) của Lớp học phần. Nếu bạn có theo học lớp này nhưng bị chặn, vui lòng liên hệ trực tiếp Giảng viên phụ trách để được cập nhật vào danh sách lớp.
                    </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                    <Link to="/dashboard?tab=quizzes" className="quiz-primary-link" style={{ padding: '10px 20px', borderRadius: '8px', textDecoration: 'none' }}>
                        Quay lại Danh sách bài thi
                    </Link>
                </div>
            </div>
        </main>
    );
}
