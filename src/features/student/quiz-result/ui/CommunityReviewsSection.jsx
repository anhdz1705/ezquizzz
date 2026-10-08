import { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Send, Star, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    deleteCommunityQuizReview,
    getCommunityQuizReviews,
    saveCommunityQuizReview,
} from '../api/reviewsApi';
import ConfirmModal from '@/shared/ui/ConfirmModal';

// Khối đánh giá quiz cộng đồng trên trang kết quả — JSX + handler move nguyên văn
// từ ResultPage (ARCH-023). Cha giữ state communityFeedback (nạp từ reviewAttempt),
// truyền setter xuống để giữ nguyên cả functional update của loadMoreReviews.

function formatReviewDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('vi-VN');
}

export default function CommunityReviewsSection({ quizId, communityFeedback, setCommunityFeedback }) {
    const [reviewRating, setReviewRating] = useState(0);
    const [reviewComment, setReviewComment] = useState('');
    const [savingCommunityReview, setSavingCommunityReview] = useState(false);
    const [deletingCommunityReview, setDeletingCommunityReview] = useState(false);
    const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null);

    const currentCommunityReview = communityFeedback?.myReview || null;

    useEffect(() => {
        setReviewRating(Number(currentCommunityReview?.rating || 0));
        setReviewComment(currentCommunityReview?.comment || '');
    }, [currentCommunityReview]);

    const saveReview = async (event) => {
        event.preventDefault();
        if (!reviewRating) {
            toast.error('Vui lòng chọn số sao trước khi gửi đánh giá.');
            return;
        }

        setSavingCommunityReview(true);
        try {
            const result = await saveCommunityQuizReview(quizId, {
                rating: reviewRating,
                comment: reviewComment,
            });
            setCommunityFeedback(result.data);
            toast.success(result.message || 'Đã lưu đánh giá của bạn.');
        } catch (error) {
            toast.error(error.message || 'Không thể lưu đánh giá.');
        } finally {
            setSavingCommunityReview(false);
        }
    };

    const deleteReview = () => {
        setConfirmAction({
            title: 'Xóa đánh giá của bạn',
            message: 'Bạn có chắc chắn muốn xóa đánh giá của mình khỏi phiên bản bài thi này?',
            confirmText: 'Xóa đánh giá',
            confirmVariant: 'danger',
            onConfirm: async () => {
                setConfirmAction(null);
                setDeletingCommunityReview(true);
                try {
                    const result = await deleteCommunityQuizReview(quizId);
                    const refreshed = await getCommunityQuizReviews(quizId, { page: 1, limit: 5 });
                    setCommunityFeedback(refreshed.data);
                    toast.success(result.message || 'Đã xóa đánh giá.');
                } catch (error) {
                    toast.error(error.message || 'Không thể xóa đánh giá.');
                } finally {
                    setDeletingCommunityReview(false);
                }
            },
        });
    };

    const loadMoreReviews = async () => {
        const currentPage = Number(communityFeedback?.pagination?.page || 1);
        setLoadingMoreReviews(true);
        try {
            const result = await getCommunityQuizReviews(quizId, { page: currentPage + 1, limit: 5 });
            setCommunityFeedback((current) => ({
                ...result.data,
                reviews: [...(current?.reviews || []), ...(result.data?.reviews || [])]
                    .filter((review, index, list) => list.findIndex((item) => item.id === review.id) === index),
            }));
        } catch (error) {
            toast.error(error.message || 'Không thể tải thêm nhận xét.');
        } finally {
            setLoadingMoreReviews(false);
        }
    };

    return (
        <section className="community-feedback-section">
            <div className="community-feedback-head">
                <div>
                    <span><MessageSquare size={16} /> Đánh giá cộng đồng</span>
                    <h2>Chia sẻ trải nghiệm về quiz</h2>
                    <p>Nhận xét được gắn với {communityFeedback.versionLabel} và một lượt làm đã hoàn thành.</p>
                </div>
                <div className="community-feedback-score">
                    <Star size={20} fill="currentColor" />
                    <strong>{Number(communityFeedback.summary?.averageRating || 0).toFixed(1)}</strong>
                    <span>{communityFeedback.summary?.reviewCount || 0} đánh giá</span>
                </div>
            </div>

            <div className="community-feedback-layout">
                <form className="community-review-form" onSubmit={saveReview}>
                    <div className="community-review-form__head">
                        <div>
                            <strong>{communityFeedback.myReview ? 'Đánh giá của bạn' : 'Bạn thấy quiz này thế nào?'}</strong>
                            <span>Đã xác thực lượt làm #{communityFeedback.verification?.verifiedAttemptId}</span>
                        </div>
                        {communityFeedback.myReview && (
                            <button
                                type="button"
                                className="community-review-delete"
                                onClick={deleteReview}
                                disabled={deletingCommunityReview}
                                title="Xóa đánh giá"
                                aria-label="Xóa đánh giá"
                            >
                                {deletingCommunityReview ? <Loader2 className="quiz-spin" size={16} /> : <Trash2 size={16} />}
                            </button>
                        )}
                    </div>
                    <div className="community-star-input" role="radiogroup" aria-label="Số sao đánh giá">
                        {[1, 2, 3, 4, 5].map((value) => (
                            <button
                                key={value}
                                type="button"
                                className={value <= reviewRating ? 'is-active' : ''}
                                onClick={() => setReviewRating(value)}
                                role="radio"
                                aria-checked={reviewRating === value}
                                aria-label={`${value} sao`}
                                title={`${value} sao`}
                            >
                                <Star size={24} fill={value <= reviewRating ? 'currentColor' : 'none'} />
                            </button>
                        ))}
                    </div>
                    <label htmlFor="community-review-comment">Nhận xét <span>(không bắt buộc)</span></label>
                    <textarea
                        id="community-review-comment"
                        value={reviewComment}
                        onChange={(event) => setReviewComment(event.target.value.slice(0, 1000))}
                        placeholder="Điểm thú vị, độ khó hoặc điều bạn muốn Giảng viên cải thiện..."
                        rows="4"
                    />
                    <div className="community-review-form__foot">
                        <small>{reviewComment.length}/1000</small>
                        <button type="submit" disabled={savingCommunityReview || !communityFeedback.canReview}>
                            {savingCommunityReview ? <Loader2 className="quiz-spin" size={15} /> : <Send size={15} />}
                            {communityFeedback.myReview ? 'Cập nhật' : 'Gửi đánh giá'}
                        </button>
                    </div>
                </form>

                <div className="community-review-feed">
                    <div className="community-review-feed__head">
                        <strong>Nhận xét gần đây</strong>
                        <span>
                            {communityFeedback.versionLabel}
                            {communityFeedback.versioning?.snapshotActive ? ' · Đã lưu phiên bản' : ''}
                        </span>
                    </div>
                    {communityFeedback.reviews?.length ? (
                        <div className="community-review-list">
                            {communityFeedback.reviews.map((review) => (
                                <article key={review.id}>
                                    <div>
                                        <strong>{review.studentName}</strong>
                                        <span>{formatReviewDate(review.updatedAt)}</span>
                                    </div>
                                    <div className="community-review-stars" aria-label={`${review.rating} trên 5 sao`}>
                                        {[1, 2, 3, 4, 5].map((value) => (
                                            <Star key={value} size={13} fill={value <= review.rating ? 'currentColor' : 'none'} />
                                        ))}
                                    </div>
                                    <p>{review.comment || 'Học viên chỉ để lại đánh giá sao.'}</p>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <p className="community-review-feed__empty">Chưa có nhận xét cho phiên bản này.</p>
                    )}
                    {communityFeedback.pagination?.page < communityFeedback.pagination?.totalPages && (
                        <button type="button" className="community-review-more" onClick={loadMoreReviews} disabled={loadingMoreReviews}>
                            {loadingMoreReviews && <Loader2 className="quiz-spin" size={14} />}
                            Xem thêm nhận xét
                        </button>
                    )}
                </div>
            </div>

            <ConfirmModal
                isOpen={!!confirmAction}
                title={confirmAction?.title}
                message={confirmAction?.message}
                confirmText={confirmAction?.confirmText}
                confirmVariant={confirmAction?.confirmVariant}
                loading={confirmAction?.loading}
                onConfirm={confirmAction?.onConfirm}
                onClose={() => setConfirmAction(null)}
            />
        </section>
    );
}
