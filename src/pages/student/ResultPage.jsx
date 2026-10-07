import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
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
    SearchX,
    Lightbulb,
} from 'lucide-react';
import { reviewAttempt } from '@/features/student/quiz-attempt/api/attemptApi';
import CommunityReviewsSection from '@/features/student/quiz-result/ui/CommunityReviewsSection';
import StudentCloAttainmentCard from '@/features/student/quiz-result/ui/StudentCloAttainmentCard';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import MathRenderer from '@/shared/ui/MathRenderer';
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
    const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    if (safeSeconds < 60) return `${safeSeconds} giây`;

    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const remain = safeSeconds % 60;
    if (hours > 0) {
        return `${hours} giờ${minutes ? ` ${minutes} phút` : ''}`;
    }
    return `${minutes} phút${remain ? ` ${remain} giây` : ''}`;
}

function formatScoreOutOf100(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '-';
    const rounded = Math.round(numeric * 100) / 100;
    return `${rounded}/100`;
}

function formatLeaderboardDuration(user) {
    const rawSeconds = Number(user?.time_taken_seconds);
    if (Number.isFinite(rawSeconds)) return formatDuration(rawSeconds);

    const clockMatch = String(user?.time || '').match(/^(\d+):([0-5]\d)$/);
    if (clockMatch) {
        return formatDuration((Number(clockMatch[1]) * 60) + Number(clockMatch[2]));
    }
    return user?.time || '-';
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
            ? `Bạn còn thiếu khoảng ${gap} điểm để đạt ngưỡng. Ưu tiên xem lại các câu sai rồi thử lại khi đã chắc hơn.`
            : 'Kết quả đang dưới ngưỡng đạt. Hãy bắt đầu từ các câu sai nhiều điểm mất nhất trước khi làm lại.',
    };
}

export default function ResultPage() {
    const { id, attemptId: routeAttemptId } = useParams();
    const location = useLocation();
    const navigate = useGuardedNavigate();
    const stateData = location.state;
    const attemptId = routeAttemptId || stateData?.attemptId;

    const [reviewData, setReviewData] = useState(null);
    const [leaderboard, setLeaderboard] = useState([]);
    const [communityFeedback, setCommunityFeedback] = useState(null);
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
    const hasQuestionFilter = activeFilter !== 'all' || Boolean(search.trim());
    const activeFilterLabel = filters.find((filter) => filter.id === activeFilter)?.label || 'Tất cả';

    const goToHistory = () => {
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
                        <button type="button" onClick={goToHistory}>
                            <ArrowLeft size={14} />
                            Về lịch sử làm bài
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
            <div className="result-page-container">
                {/* BẢNG TỔNG KẾT LIỀN MẠCH */}
                <section className={`result-overview-board ${passed ? 'is-passed' : 'is-failed'}`}>
                    <div className="result-overview-primary">
                        <div className="result-score-dial" style={{ '--progress': `${score}%` }}>
                            <div>
                                <span>Điểm số</span>
                                <strong>{formatScoreOutOf100(score)}</strong>
                            </div>
                        </div>

                        <div className="result-overview-copy">
                            <span className="result-overview-kicker">
                                {stateData?.submittedByTimer ? 'Đã tự động nộp khi hết giờ' : feedback.kicker}
                            </span>
                            <h1>{feedback.title}</h1>
                            <p>{feedback.body}</p>
                        </div>

                        <div className="result-overview-metrics" aria-label="Tóm tắt bài làm">
                            <span className="is-correct"><CheckCircle2 size={15} />{correctAnswers} đúng</span>
                            <span className="is-wrong"><XCircle size={15} />{wrong} sai</span>
                            <span><Clock3 size={15} />Hoàn thành trong {formatDuration(timeTaken)}</span>
                        </div>

                        <div className="result-overview-actions">
                            <Link to={`/quiz/${id}/play`} className="result-action result-action--primary">
                                <RotateCcw size={15} /> Làm lại
                            </Link>
                            <button type="button" className="result-action result-action--secondary" onClick={goToHistory}>
                                <ArrowLeft size={15} /> Lịch sử làm bài
                            </button>
                        </div>
                    </div>

                    <div className="result-overview-insights">
                        <div className="result-overview-section-title">
                            <Sparkles size={17} />
                            <div>
                                <h2>Khuyến nghị AI</h2>
                                <span>Ưu tiên ôn tập</span>
                            </div>
                        </div>
                        {loadingReview ? (
                            <div className="result-overview-empty">Đang phân tích bài làm...</div>
                        ) : suggestions.length === 0 ? (
                            <div className="result-achievement-empty">
                                <span aria-hidden="true"><Trophy size={22} /></span>
                                <div>
                                    <strong>Không có điểm yếu nổi bật</strong>
                                    <p>Tiếp tục duy trì nhịp học hiện tại.</p>
                                </div>
                            </div>
                        ) : (
                            <ol className="result-insight-list">
                                {suggestions.map((suggestion, idx) => (
                                    <li key={idx}><span>{idx + 1}</span><p>{suggestion}</p></li>
                                ))}
                            </ol>
                        )}
                    </div>

                    <div className="result-overview-ranking">
                        <div className="result-overview-section-title">
                            <Trophy size={17} />
                            <div>
                                <h2>Bảng xếp hạng</h2>
                                <span>Kết quả tốt nhất</span>
                            </div>
                        </div>
                        {leaderboard.length === 0 ? (
                            <div className="result-overview-empty">Chưa có dữ liệu xếp hạng.</div>
                        ) : (
                            <div className="result-ranking-table">
                                <div className="result-ranking-head" aria-hidden="true">
                                    <span>Học viên</span>
                                    <span>Thời gian</span>
                                    <span>Điểm</span>
                                </div>
                                <div className="result-ranking-list">
                                    {leaderboard.map((user, index) => {
                                        const rank = index + 1;
                                        const rowScore = Number(user.score);
                                        const isPassedScore = Number.isFinite(rowScore) && rowScore >= Number(passingScore || 0);
                                        return (
                                            <div key={`${user.attemptId}-${index}`} className={`result-ranking-row ${user.isMe ? 'is-me' : ''}`}>
                                                <span className={`result-rank result-rank--${rank <= 3 ? rank : 'default'}`}>#{rank}</span>
                                                <div className="result-ranking-user">
                                                    <strong title={user.name}>{user.name}</strong>
                                                    {user.isMe && <em>Bạn</em>}
                                                </div>
                                                <span className="result-ranking-time">{formatLeaderboardDuration(user)}</span>
                                                <strong className={isPassedScore ? 'is-passed' : 'is-failed'}>
                                                    {formatScoreOutOf100(user.score)}
                                                </strong>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* BẢN ĐỒ NĂNG LỰC CHUẨN ĐẦU RA (CLO ATTAINMENT) */}
                {reviewData?.cloAttainment && (
                    <StudentCloAttainmentCard cloAttainment={reviewData.cloAttainment} />
                )}

                {/* ĐÁNH GIÁ CỘNG ĐỒNG */}
                {communityFeedback?.available && (
                    <CommunityReviewsSection
                        quizId={id}
                        communityFeedback={communityFeedback}
                        setCommunityFeedback={setCommunityFeedback}
                    />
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
                            <div className="result-filter-empty" role="status">
                                <span className="result-filter-empty__icon" aria-hidden="true">
                                    <SearchX size={25} />
                                </span>
                                <strong>{hasQuestionFilter ? 'Không tìm thấy câu hỏi' : 'Chưa có dữ liệu câu hỏi'}</strong>
                                <p>
                                    {hasQuestionFilter
                                        ? `Không có câu hỏi phù hợp với bộ lọc “${activeFilterLabel}”${search.trim() ? ` và từ khóa “${search.trim()}”` : ''}.`
                                        : 'Bài làm này chưa có dữ liệu câu hỏi để hiển thị.'}
                                </p>
                                {hasQuestionFilter && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveFilter('all');
                                            setSearch('');
                                        }}
                                    >
                                        <RotateCcw size={14} />
                                        Xóa bộ lọc
                                    </button>
                                )}
                            </div>
                        ) : visibleQuestions.map((question) => {
                            const state = getQuestionState(question);
                            const qIndex = (reviewData?.questions || []).indexOf(question);
                            return (
                                <article key={question.id} className={`review-question-card is-${state}`}>
                                    <div className="review-question-card__head">
                                        <div>
                                            <span>Câu {qIndex + 1}</span>
                                            <h2><MathRenderer content={question.content} /></h2>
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
                                                    <p><MathRenderer content={option.option_text} inline /></p>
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
                                                <p><MathRenderer content={question.explanation} /></p>
                                            </div>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                    </div>
                </section>
            </div>
        </main>
    );
}
