import {
    BarChart3,
    Clock3,
    Gauge,
    LibraryBig,
    ListChecks,
    Loader2,
    Play,
    Star,
    UserRound,
    Users,
    X,
} from 'lucide-react';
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
    const versionLabel = feedback?.versionLabel || quiz.versionLabel || 'v1';
    const roundedRating = Math.round(rating);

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
                    <div className="student-practice-modal__title-row">
                        <h2 id="practice-detail-title">{quiz.title || 'Quiz ôn tập'}</h2>
                        <span className="student-practice-version">{versionLabel}</span>
                    </div>
                    <p>{quiz.description || 'Quiz công khai để luyện tập tự do, không cần mã tham gia.'}</p>
                </div>
                <div className="student-practice-modal__meta" aria-label="Thông tin bài quiz">
                    <div className="student-practice-modal__meta-row">
                        <div>
                            <Clock3 size={17} aria-hidden="true" />
                            <span><small>Thời gian</small><strong>{duration} phút</strong></span>
                        </div>
                        <div>
                            <ListChecks size={17} aria-hidden="true" />
                            <span><small>Câu hỏi</small><strong>{questions} câu</strong></span>
                        </div>
                        <div>
                            <Gauge size={17} aria-hidden="true" />
                            <span><small>Độ khó</small><strong>{difficultyLabel[quiz.difficulty] || 'Trung bình'}</strong></span>
                        </div>
                    </div>
                    <div className="student-practice-modal__meta-row">
                        <div>
                            <Users size={17} aria-hidden="true" />
                            <span><small>Lượt làm</small><strong>{attempts} lượt</strong></span>
                        </div>
                        <div>
                            <BarChart3 size={17} aria-hidden="true" />
                            <span><small>Điểm trung bình</small><strong>{averageScore === null ? '—' : `${averageScore}/100`}</strong></span>
                        </div>
                        <div>
                            <UserRound size={17} aria-hidden="true" />
                            <span><small>Nguồn</small><strong>{quiz.teacherName || 'Cộng đồng'}</strong></span>
                        </div>
                    </div>
                </div>
                <section className="student-practice-review-block">
                    <div className="student-practice-review-head">
                        <div className="student-practice-rating-summary">
                            <span
                                className="student-practice-rating-stars"
                                aria-label={reviewCount ? `Đánh giá ${rating.toFixed(1)} trên 5 sao` : 'Chưa có đánh giá sao'}
                            >
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                        className={reviewCount && star <= roundedRating ? 'is-filled' : ''}
                                        key={star}
                                        size={16}
                                        aria-hidden="true"
                                    />
                                ))}
                            </span>
                            <strong>{reviewCount ? rating.toFixed(1) : '—'}</strong>
                            <span>{reviewCount} đánh giá đã xác thực</span>
                        </div>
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
                <div className="student-confirm-actions student-practice-modal__actions">
                    <button type="button" className="student-practice-modal__dismiss" onClick={onClose}>Đóng</button>
                    <button type="button" className="is-primary" onClick={() => onStartQuiz(quiz)}>
                        <Play size={15} />
                        Làm quiz
                    </button>
                </div>
            </section>
        </div>
    );
}
