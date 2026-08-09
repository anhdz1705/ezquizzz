import { LibraryBig, Loader2, Play, Star, X } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';
import { difficultyLabel } from '@/features/student/shared/lib/labels';

export default function PracticeDetailModal({ quiz, loading, onClose, onStartQuiz }) {
    if (!quiz) return null;

    const questions = safeNumber(quiz.totalQuestions ?? quiz.questions);
    const duration = safeNumber(quiz.durationMinutes ?? quiz.duration);
    const attempts = safeNumber(quiz.attemptCount ?? quiz.participants);
    const averageScore = quiz.averageScore === null || quiz.averageScore === undefined ? null : safeNumber(quiz.averageScore);
    const feedback = quiz.communityFeedback;
    const reviewSummary = feedback?.summary || {};
    const reviewCount = safeNumber(reviewSummary.reviewCount ?? quiz.reviewCount);
    const rating = safeNumber(reviewSummary.averageRating ?? quiz.rating);

    return (
        <div className="student-confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <section className="student-practice-modal" role="dialog" aria-modal="true" aria-labelledby="practice-detail-title">
                <button type="button" className="student-practice-modal__close" onClick={onClose} aria-label="Đóng">
                    <X size={18} />
                </button>
                <div className="student-practice-modal__head">
                    <span className="student-practice-chip">
                        <LibraryBig size={14} />
                        {quiz.categoryName || 'Ôn tập'}
                    </span>
                    <h2 id="practice-detail-title">{quiz.title || 'Quiz ôn tập'}</h2>
                    <p>{quiz.description || 'Quiz công khai để luyện tập tự do, không cần mã tham gia.'}</p>
                </div>
                <div className="student-practice-modal__stats">
                    <div><strong>{questions}</strong><span>Câu hỏi</span></div>
                    <div><strong>{duration}</strong><span>Phút</span></div>
                    <div><strong>{difficultyLabel[quiz.difficulty] || 'Trung bình'}</strong><span>Độ khó</span></div>
                    <div><strong>{attempts}</strong><span>Lượt làm</span></div>
                    <div><strong>{averageScore === null ? '-' : `${averageScore}%`}</strong><span>Điểm trung bình</span></div>
                    <div><strong>{quiz.teacherName || 'Cộng đồng'}</strong><span>Nguồn</span></div>
                </div>
                <section className="student-practice-review-block">
                    <div className="student-practice-review-head">
                        <div>
                            <Star size={18} fill={reviewCount ? 'currentColor' : 'none'} />
                            <strong>{reviewCount ? rating.toFixed(1) : '-'}</strong>
                            <span>{reviewCount} đánh giá đã xác thực</span>
                        </div>
                        <span>{feedback?.versionLabel || quiz.versionLabel || 'v1'}</span>
                    </div>
                    {feedback?.reviews?.length ? (
                        <div className="student-practice-review-list">
                            {feedback.reviews.map((review) => (
                                <div key={review.id}>
                                    <strong>{review.studentName}</strong>
                                    <span><Star size={12} fill="currentColor" /> {review.rating}/5</span>
                                    <p>{review.comment || 'Học viên chỉ để lại đánh giá sao.'}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="student-practice-review-empty">Chưa có nhận xét cho phiên bản này.</p>
                    )}
                </section>
                {loading && (
                    <div className="student-practice-modal__loading">
                        <Loader2 className="student-spin" size={16} />
                        Đang cập nhật thông tin
                    </div>
                )}
                <div className="student-confirm-actions">
                    <button type="button" onClick={onClose}>Đóng</button>
                    <button type="button" className="is-primary" onClick={() => onStartQuiz(quiz)}>
                        <Play size={15} />
                        Làm quiz
                    </button>
                </div>
            </section>
        </div>
    );
}
