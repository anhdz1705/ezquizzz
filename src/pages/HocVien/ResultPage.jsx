import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    BarChart3,
    CheckCircle2,
    Clock3,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    Target,
    Trophy,
    XCircle,
} from 'lucide-react';
import { reviewAttempt } from '../../services/studentDashboardService';
import './StudentQuizExperience.css';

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
    const [loadingReview, setLoadingReview] = useState(!!attemptId);
    const [reviewError, setReviewError] = useState('');

    useEffect(() => {
        if (!attemptId) return;

        reviewAttempt(attemptId)
            .then((res) => {
                setReviewData(res);
                setLeaderboard(res.canReviewAnswers === false ? [] : (res.leaderboard || []));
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
    const accuracy = total ? Math.round((correctAnswers / total) * 100) : 0;
    const feedback = buildResultFeedback(score, passingScore, passed);
    const suggestions = useMemo(() => buildFocusSuggestions(reviewData?.questions || []), [reviewData]);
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
        <main className="result-shell">
            <section className={`result-hero ${passed ? 'is-passed' : 'is-failed'}`}>
                <div className="result-hero__copy">
                    <span className="result-hero__kicker">{stateData?.submittedByTimer ? 'Đã tự động nộp khi hết giờ' : feedback.kicker}</span>
                    <h1>{feedback.title}</h1>
                    <p>{feedback.body}</p>
                </div>

                <div className="result-score-orb">
                    <strong>{formatScorePercent(score)}</strong>
                    <span>Điểm số</span>
                </div>
            </section>

            <section className="result-metrics">
                <div>
                    <CheckCircle2 size={22} />
                    <span>Đúng</span>
                    <strong>{correctAnswers}</strong>
                </div>
                <div>
                    <XCircle size={22} />
                    <span>Sai/chưa làm</span>
                    <strong>{wrong}</strong>
                </div>
                <div>
                    <Target size={22} />
                    <span>Độ chính xác</span>
                    <strong>{accuracy}%</strong>
                </div>
                <div>
                    <Clock3 size={22} />
                    <span>Thời gian</span>
                    <strong>{formatDuration(timeTaken)}</strong>
                </div>
            </section>

            <section className="result-content-grid">
                <div className="result-panel">
                    <div className="result-panel__head">
                        <Sparkles size={19} />
                        <div>
                            <h2>Gợi ý ôn lại</h2>
                            <p>Ưu tiên xử lý các điểm mất điểm nhiều nhất.</p>
                        </div>
                    </div>

                    {loadingReview ? (
                        <div className="result-empty">Đang phân tích bài làm...</div>
                    ) : suggestions.length === 0 ? (
                        <div className="result-empty">Không có câu sai. Bạn có thể chuyển sang bài tiếp theo.</div>
                    ) : (
                        <div className="result-suggestions">
                            {suggestions.map((suggestion, index) => (
                                <div key={suggestion}>
                                    <span>{index + 1}</span>
                                    <p>{suggestion}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="result-actions">
                        {attemptId && (
                            <button type="button" onClick={() => navigate(`/quiz/${id}/review`, { state: { attemptId } })}>
                                Xem đáp án
                                <ArrowRight size={16} />
                            </button>
                        )}
                        <Link to={`/quiz/${id}/play`}>
                            <RotateCcw size={16} />
                            Làm lại
                        </Link>
                        <button type="button" className="is-muted" onClick={goBack}>
                            <ArrowLeft size={16} />
                            Trở lại
                        </button>
                    </div>
                </div>

                <aside className="result-panel result-leaderboard-panel">
                    <div className="result-panel__head">
                        <Trophy size={19} />
                        <div>
                            <h2>Bảng xếp hạng</h2>
                            <p>Top kết quả tốt nhất của bài thi.</p>
                        </div>
                    </div>
                    {leaderboard.length === 0 ? (
                        <div className="result-empty">Chưa có dữ liệu xếp hạng.</div>
                    ) : (
                        <div className="result-leaderboard-table">
                            <table>
                                <colgroup>
                                    <col className="rank-col" />
                                    <col />
                                    <col className="time-col" />
                                    <col className="score-col" />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <th>Hạng</th>
                                        <th>Học viên</th>
                                        <th>Thời gian</th>
                                        <th>Điểm</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {leaderboard.map((user, index) => {
                                        const rank = index + 1;
                                        const rowScore = Number(user.score);
                                        const isPassedScore = Number.isFinite(rowScore) && rowScore >= Number(passingScore || 0);
                                        return (
                                            <tr key={`${user.attemptId}-${index}`} className={user.isMe ? 'is-me' : ''}>
                                                <td>
                                                    <span className={`result-rank result-rank--${rank <= 3 ? rank : 'default'}`}>#{rank}</span>
                                                </td>
                                                <td>
                                                    <strong>{user.name}</strong>
                                                    {user.isMe && <small>Bạn</small>}
                                                </td>
                                                <td>{user.time || '-'}</td>
                                                <td>
                                                    <b className={isPassedScore ? 'is-passed' : 'is-failed'}>{formatScorePercent(user.score)}</b>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </aside>
            </section>
        </main>
    );
}
