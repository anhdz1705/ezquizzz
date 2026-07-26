import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';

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
    return (
        <main className="quiz-shell quiz-shell--center">
            <div className="quiz-state-card">
                <AlertTriangle size={34} />
                <h2>Không thể mở bài thi</h2>
                <p>{message || 'Bài thi chưa có câu hỏi nào.'}</p>
                <Link to="/dashboard" className="quiz-primary-link">Quay lại dashboard</Link>
            </div>
        </main>
    );
}
