import { Eye, History } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';
import EmptyState from '@/features/student/shared/ui/EmptyState';

export default function HistoryPanel({ history, navigate }) {
    const historyItems = history?.data || [];
    const totalAttempts = safeNumber(history?.stats?.totalAttempts);
    const passedAttempts = safeNumber(history?.stats?.passedAttempts);
    const averageScore = safeNumber(history?.stats?.averageScore);
    const bestScore = safeNumber(history?.stats?.bestScore);
    const pendingFeedbackAttempts = safeNumber(history?.stats?.pendingFeedbackAttempts);
    const releasedAttempts = Math.max(totalAttempts - pendingFeedbackAttempts, 0);
    const hasReleasedAttempts = releasedAttempts > 0;
    const passRate = releasedAttempts > 0 ? Math.round((passedAttempts / releasedAttempts) * 100) : 0;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Lịch sử làm bài</h1>
                    <p>Kết quả các attempt đã nộp và đường dẫn review.</p>
                </div>
            </header>
            <div className="student-stat-strip">
                <div><span>Lượt làm</span><strong>{totalAttempts}</strong></div>
                <div><span>Tỷ lệ đạt</span><strong>{hasReleasedAttempts ? `${passRate}%` : '-'}</strong></div>
                <div><span>Điểm TB</span><strong>{hasReleasedAttempts ? `${averageScore}%` : '-'}</strong></div>
                <div><span>Cao nhất</span><strong>{hasReleasedAttempts ? `${bestScore}%` : '-'}</strong></div>
            </div>
            {historyItems.length ? (
                <div className="student-history-card">
                    <div className="student-history-head">
                        <span>Bài thi</span><span>Ngày</span><span>Điểm</span><span>Đúng</span><span>Thời gian</span><span>Trạng thái</span><span>Review</span>
                    </div>
                    {historyItems.map((item) => {
                        const canReview = item.canReviewAnswers !== false;
                        const passed = canReview && item.status === 'Đạt';
                        return (
                            <div className="student-history-row" key={`${item.attemptId}-${item.id}`}>
                                <div><strong>{item.title}</strong><small>ID #{item.id}</small></div>
                                <span>{item.date || 'Chưa có dữ liệu'}</span>
                                <span className={canReview ? (passed ? 'is-pass' : 'is-fail') : 'is-pending'}>{canReview ? `${safeNumber(item.score)}%` : '-'}</span>
                                <span>{canReview ? `${safeNumber(item.correct)}/${safeNumber(item.total)}` : '-'}</span>
                                <span>{item.duration || '00:00'}</span>
                                <span className={`student-status ${canReview ? (passed ? 'student-status--submitted' : 'student-status--failed') : 'student-status--pending'}`}>{item.status}</span>
                                <button
                                    type="button"
                                    className="student-history-eye-button"
                                    title={canReview ? 'Xem lại đáp án' : 'Xem trạng thái'}
                                    aria-label={canReview ? 'Xem lại đáp án' : 'Xem trạng thái'}
                                    onClick={() => navigate(
                                        canReview
                                            ? `/quiz/${item.id}/review`
                                            : `/quiz/${item.id}/result/${item.attemptId}`,
                                        canReview ? { state: { attemptId: item.attemptId } } : undefined
                                    )}
                                >
                                    <Eye size={17} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <EmptyState icon={History} title="Chưa có lịch sử làm bài" description="Sau khi nộp bài, điểm số và nút review sẽ hiển thị tại đây." />
            )}
        </div>
    );
}
