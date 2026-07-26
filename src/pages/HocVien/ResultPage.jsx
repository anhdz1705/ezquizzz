import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    BarChart3,
    CheckCircle2,
    Clock3,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    Target,
    Trophy,
    XCircle,
    Search,
    Lightbulb,
    Loader2,
    MessageSquare,
    Send,
    Star,
    Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    deleteCommunityQuizReview,
    getCommunityQuizReviews,
    reviewAttempt,
    saveCommunityQuizReview,
} from '../../services/studentDashboardService';
import './StudentQuizExperience.css';

const filters = [
    { id: 'all', label: 'Tất cả' },
    { id: 'wrong', label: 'Câu sai' },
    { id: 'blank', label: 'Chưa trả lời' },
    { id: 'correct', label: 'Câu đúng' },
];

function getQuestionState(question) {
    if (question.selected_option_id == null) return 'blank';
    return question.studentIsCorrect ? 'correct' : 'wrong';
}

function getQuestionLabel(state) {
    if (state === 'correct') return 'Đúng';
    if (state === 'blank') return 'Chưa trả lời';
    return 'Sai';
}

const PENDING_FEEDBACK_MESSAGE = 'Bài làm đã được ghi nhận. Giảng viên đang giữ phần điểm và đáp án để rà soát, vui lòng quay lại sau.';

function formatDuration(seconds = 0) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remain = safeSeconds % 60;
    return `${minutes}p ${String(remain).padStart(2, '0')}s`;
}

function formatScorePercent(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '-';
    const rounded = Math.round(numeric * 100) / 100;
    return `${rounded}%`;
}

function formatReviewDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('vi-VN');
}

function buildFocusSuggestions(questions = []) {
    const wrongQuestions = questions.filter((question) => question.selected_option_id == null || !question.studentIsCorrect);
    const byDifficulty = wrongQuestions.reduce((acc, question) => {
        acc[question.difficulty || 'medium'] = (acc[question.difficulty || 'medium'] || 0) + 1;
        return acc;
    }, {});

    const difficultyLabel = Object.entries(byDifficulty).sort((a, b) => b[1] - a[1])[0]?.[0];
    const suggestions = [];

    if (wrongQuestions.length > 0) {
        suggestions.push(`Ôn lại ${wrongQuestions.length} câu sai/chưa trả lời trong phần xem đáp án.`);
    }
    if (difficultyLabel) {
        const label = { easy: 'dễ', medium: 'trung bình', hard: 'khó' }[difficultyLabel] || difficultyLabel;
        suggestions.push(`Tập thêm nhóm câu độ khó ${label}, đây là vùng đang mất điểm nhiều nhất.`);
    }
    wrongQuestions.slice(0, 2).forEach((question) => {
        suggestions.push(`Xem lại: ${question.content.slice(0, 92)}${question.content.length > 92 ? '...' : ''}`);
    });

    return suggestions;
}

function buildResultFeedback(score, passingScore, passed) {
    if (passed) {
        return {
            kicker: 'Kết quả bài làm',
            title: 'Bạn đã đạt yêu cầu',
            body: score >= Math.max(90, passingScore)
                ? 'Bài làm rất chắc. Bạn có thể xem lại các câu còn phân vân để giữ nhịp học ổn định.'
                : 'Bài làm đã vượt ngưỡng đạt. Hãy xem lại các câu sai để khóa chặt phần kiến thức còn hở.',
        };
    }

    const gap = Math.max(Number(passingScore || 0) - Number(score || 0), 0);
    return {
        kicker: 'Kết quả bài làm',
        title: 'Cần ôn thêm trước khi làm lại',
        body: gap <= 10
            ? `Bạn còn thiếu khoảng ${gap}% để đạt ngưỡng. Ưu tiên xem lại các câu sai rồi thử lại khi đã chắc hơn.`
            : 'Kết quả đang dưới ngưỡng đạt. Hãy bắt đầu từ các câu sai nhiều điểm mất nhất trước khi làm lại.',
    };
}

export default function ResultPage() {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const stateData = location.state;
    const attemptId = stateData?.attemptId;

    const [reviewData, setReviewData] = useState(null);
    const [leaderboard, setLeaderboard] = useState([]);
    const [communityFeedback, setCommunityFeedback] = useState(null);
    const [reviewRating, setReviewRating] = useState(0);
    const [reviewComment, setReviewComment] = useState('');
    const [savingCommunityReview, setSavingCommunityReview] = useState(false);
    const [deletingCommunityReview, setDeletingCommunityReview] = useState(false);
    const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
    const [loadingReview, setLoadingReview] = useState(!!attemptId);
    const [reviewError, setReviewError] = useState('');

    const [activeFilter, setActiveFilter] = useState('all');
    const [search, setSearch] = useState('');

    useEffect(() => {
        if (!attemptId) return;

        reviewAttempt(attemptId)
            .then((res) => {
                setReviewData(res);
                setLeaderboard(res.canReviewAnswers === false ? [] : (res.leaderboard || []));
                setCommunityFeedback(res.communityFeedback || null);
            })
            .catch((error) => setReviewError(error.message || 'Không thể tải kết quả bài làm.'))
            .finally(() => setLoadingReview(false));
    }, [attemptId]);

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
            const result = await saveCommunityQuizReview(id, {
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

    const deleteReview = async () => {
        if (!window.confirm('Xóa đánh giá của bạn khỏi phiên bản quiz này?')) return;
        setDeletingCommunityReview(true);
        try {
            const result = await deleteCommunityQuizReview(id);
            const refreshed = await getCommunityQuizReviews(id, { page: 1, limit: 5 });
            setCommunityFeedback(refreshed.data);
            toast.success(result.message || 'Đã xóa đánh giá.');
        } catch (error) {
            toast.error(error.message || 'Không thể xóa đánh giá.');
        } finally {
            setDeletingCommunityReview(false);
        }
    };

    const loadMoreReviews = async () => {
        const currentPage = Number(communityFeedback?.pagination?.page || 1);
        setLoadingMoreReviews(true);
        try {
            const result = await getCommunityQuizReviews(id, { page: currentPage + 1, limit: 5 });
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

    const attempt = reviewData?.attempt;
    const canReviewAnswers = reviewData?.canReviewAnswers ?? attempt?.canReviewAnswers ?? stateData?.canReviewAnswers;
    const waitingForFeedback = canReviewAnswers === false || reviewData?.feedbackStatus === 'pending_teacher_review' || stateData?.feedbackStatus === 'pending_teacher_review';
    const score = stateData?.score ?? attempt?.score ?? 0;
    const total = stateData?.totalQuestions ?? attempt?.totalQuestions ?? 0;
    const correctAnswers = stateData?.correctAnswers ?? attempt?.correctAnswers ?? 0;
    const wrong = Math.max(total - correctAnswers, 0);
    const timeTaken = stateData?.timeTakenSeconds ?? attempt?.timeTakenSeconds ?? 0;
    const passingScore = stateData?.passingScore ?? attempt?.passingScore ?? 60;
    const passed = (stateData?.result ?? attempt?.result) === 'passed';
    const feedback = buildResultFeedback(score, passingScore, passed);
    const suggestions = useMemo(() => buildFocusSuggestions(reviewData?.questions || []), [reviewData]);
    
    const visibleQuestions = useMemo(() => {
        const qList = reviewData?.questions || [];
        return qList.filter((question) => {
            const state = getQuestionState(question);
            const matchesFilter = activeFilter === 'all' || activeFilter === state;
            const matchesSearch = !search.trim() || question.content.toLowerCase().includes(search.trim().toLowerCase());
            return matchesFilter && matchesSearch;
        });
    }, [activeFilter, reviewData?.questions, search]);

    const goBack = () => {
        if (window.history.length > 1) {
            navigate(-1);
            return;
        }
        navigate('/dashboard?tab=history');
    };

    if (!stateData && !attemptId) {
        return (
            <main className="result-shell result-shell--center">
                <div className="result-state-card">
                    <BarChart3 size={36} />
                    <h2>Không có dữ liệu kết quả</h2>
                    <p>Hãy quay lại dashboard và mở bài thi từ lịch sử làm bài.</p>
                    <Link to="/dashboard" className="quiz-primary-link">Quay lại dashboard</Link>
                </div>
            </main>
        );
    }

    if (reviewError && stateData?.score === undefined && !waitingForFeedback) {
        return (
            <main className="result-shell result-shell--center">
                <div className="result-state-card">
                    <BarChart3 size={36} />
                    <h2>Không thể tải kết quả</h2>
                    <p>{reviewError}</p>
                    <Link to="/dashboard" className="quiz-primary-link">Quay lại dashboard</Link>
                </div>
            </main>
        );
    }

    if (loadingReview && stateData?.score === undefined && stateData?.canReviewAnswers !== false) {
        return (
            <main className="result-shell result-shell--center">
                <div className="result-state-card">
                    <BarChart3 size={36} />
                    <h2>Đang tải kết quả</h2>
                    <p>Hệ thống đang khôi phục tổng kết bài làm của bạn.</p>
                </div>
            </main>
        );
    }

    if (waitingForFeedback) {
        const message = reviewData?.message || attempt?.feedbackMessage || stateData?.feedbackMessage || PENDING_FEEDBACK_MESSAGE;

        return (
            <main className="result-shell">
                <section className="result-hero is-pending">
                    <div className="result-hero__quick-actions">
                        <button type="button" onClick={goBack}>
                            <ArrowLeft size={14} />
                            Trở lại
                        </button>
                    </div>
                    <div className="result-hero__copy">
                        <span className="result-hero__kicker">{stateData?.submittedByTimer ? 'Đã tự động nộp khi hết giờ' : 'Bài làm đã nộp'}</span>
                        <h1>Chờ giảng viên phản hồi</h1>
                        <p>{message}</p>
                    </div>
                    <div className="result-pending-orb">
                        <Clock3 size={34} />
                        <span>Đang chờ</span>
                    </div>
                </section>

                <section className="result-content-grid result-content-grid--single">
                    <div className="result-panel">
                        <div className="result-panel__head">
                            <ShieldCheck size={19} />
                            <div>
                                <h2>Trạng thái bài nộp</h2>
                                <p>Điểm số, đáp án đúng và nhận xét chi tiết sẽ xuất hiện khi giảng viên công bố.</p>
                            </div>
                        </div>
                        <div className="result-privacy-list">
                            <div><span>1</span><p>Bài làm đã lưu thành công, bạn không cần nộp lại.</p></div>
                            <div><span>2</span><p>Hệ thống đang ẩn điểm và đáp án để bảo toàn cấu hình của bài kiểm tra.</p></div>
                            <div><span>3</span><p>Hãy quay lại mục lịch sử sau khi giảng viên hoàn tất rà soát.</p></div>
                        </div>
                        <div className="result-actions">
                            <Link to="/dashboard">Quay lại dashboard</Link>
                            <Link to="/dashboard?tab=history" className="is-muted">Lịch sử làm bài</Link>
                        </div>
                    </div>
                </section>
            </main>
        );
    }

    return (
        <main className="result-bento-shell">
            {/* VÙNG TỔNG QUAN - BENTO GRID */}
            <section className="bento-grid">
                
                {/* HỘP 1: KẾT QUẢ & HÀNH ĐỘNG */}
                <div className={`bento-card bento-card--hero ${passed ? 'is-passed' : 'is-failed'}`}>
                    <div className="bento-hero-top">
                        <div className="bento-radial-progress" style={{ '--progress': `${score}%` }}>
                            <div className="bento-radial-progress__inner">
                                <strong>{formatScorePercent(score)}</strong>
                            </div>
                        </div>
                        <div className="bento-hero-text">
                            <span className="bento-kicker">{stateData?.submittedByTimer ? 'Hết giờ' : feedback.kicker}</span>
                            <h2>{feedback.title}</h2>
                            <p>{feedback.body}</p>
                        </div>
                    </div>

                    <div className="bento-hero-metrics">
                        <div className="bento-metric-pill"><CheckCircle2 size={16} /><span>{correctAnswers} Đúng</span></div>
                        <div className="bento-metric-pill"><XCircle size={16} /><span>{wrong} Sai</span></div>
                        <div className="bento-metric-pill"><Clock3 size={16} /><span>{formatDuration(timeTaken)}</span></div>
                    </div>

                    <div className="bento-hero-actions">
                        <Link to={`/quiz/${id}/play`} className="bento-btn bento-btn--primary">
                            <RotateCcw size={16} /> Làm lại
                        </Link>
                        <button type="button" className="bento-btn bento-btn--ghost" onClick={goBack}>
                            <ArrowLeft size={16} /> Trở lại
                        </button>
                    </div>
                </div>

                {/* HỘP 2: KHUYẾN NGHỊ */}
                <div className="bento-card bento-card--insights">
                    <div className="bento-card-header">
                        <Sparkles size={18} />
                        <h3>Khuyến nghị AI</h3>
                    </div>
                    <div className="bento-card-body">
                        {loadingReview ? (
                            <div className="bento-empty">Đang phân tích bài làm...</div>
                        ) : suggestions.length === 0 ? (
                            <div className="bento-empty">Tuyệt vời! Bạn không có điểm yếu nào.</div>
                        ) : (
                            <ul className="bento-insight-list">
                                {suggestions.map((suggestion, idx) => (
                                    <li key={idx}><span>{idx + 1}</span><p>{suggestion}</p></li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>

                {/* HỘP 3: XẾP HẠNG */}
                <div className="bento-card bento-card--leaderboard">
                    <div className="bento-card-header">
                        <Trophy size={18} />
                        <h3>Bảng xếp hạng</h3>
                    </div>
                    <div className="bento-card-body">
                        {leaderboard.length === 0 ? (
                            <div className="bento-empty">Chưa có dữ liệu.</div>
                        ) : (
                            <div className="bento-leaderboard-list">
                                {leaderboard.map((user, index) => {
                                    const rank = index + 1;
                                    const rowScore = Number(user.score);
                                    const isPassedScore = Number.isFinite(rowScore) && rowScore >= Number(passingScore || 0);
                                    return (
                                        <div key={`${user.attemptId}-${index}`} className={`bento-leaderboard-item ${user.isMe ? 'is-me' : ''}`}>
                                            <div className={`rank rank-${rank <= 3 ? rank : 'default'}`}>#{rank}</div>
                                            <div className="user">
                                                <strong>{user.name}</strong>
                                                {user.isMe && <em className="badge-me">Bạn</em>}
                                            </div>
                                            <div className="time">{user.time || '-'}</div>
                                            <div className={`score ${isPassedScore ? 'score-passed' : 'score-failed'}`}>
                                                {formatScorePercent(user.score)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* ĐÁNH GIÁ CỘNG ĐỒNG */}
            {communityFeedback?.available && (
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
                </section>
            )}

            {/* VÙNG CHI TIẾT - CÂU HỎI */}
            <section className="bento-questions-section">
                <div className="bento-questions-container">
                    <div className="review-toolbar">
                        <div className="review-filter-tabs">
                            {filters.map((filter) => (
                                <button
                                    type="button"
                                    key={filter.id}
                                    className={activeFilter === filter.id ? 'is-active' : ''}
                                    onClick={() => setActiveFilter(filter.id)}
                                >
                                    {filter.label}
                                </button>
                            ))}
                        </div>
                        <div className="review-search">
                            <Search size={17} />
                            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm nội dung câu hỏi..." />
                        </div>
                    </div>

                    <div className="review-question-list">
                        {visibleQuestions.length === 0 ? (
                            <div className="panel-empty">Không có câu hỏi phù hợp bộ lọc.</div>
                        ) : visibleQuestions.map((question) => {
                            const state = getQuestionState(question);
                            const qIndex = (reviewData?.questions || []).indexOf(question);
                            return (
                                <article key={question.id} className={`review-question-card is-${state}`}>
                                    <div className="review-question-card__head">
                                        <div>
                                            <span>Câu {qIndex + 1}</span>
                                            <h2>{question.content}</h2>
                                        </div>
                                        <b>{getQuestionLabel(state)}</b>
                                    </div>

                                    <div className="review-options">
                                        {(question.options || []).map((option, optionIndex) => {
                                            const selected = option.id === question.selected_option_id;
                                            const correct = !!option.is_correct;
                                            return (
                                                <div key={option.id} className={`${correct ? 'is-correct' : ''} ${selected && !correct ? 'is-wrong-choice' : ''}`}>
                                                    <span>{String.fromCharCode(65 + optionIndex)}</span>
                                                    <p>{option.option_text}</p>
                                                    {correct && <strong>Đáp án đúng</strong>}
                                                    {selected && !correct && <strong>Bạn chọn</strong>}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {question.explanation && (
                                        <div className="review-explanation">
                                            <span className="review-explanation__icon">
                                                <Lightbulb size={17} />
                                            </span>
                                            <div>
                                                <strong>Giải thích</strong>
                                                <p>{question.explanation}</p>
                                            </div>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                </div>
            </section>
        </main>
    );
}
