import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, BarChart3, CheckCircle2, Clock3, RotateCcw, Sparkles, Target, Trophy, XCircle } from 'lucide-react';
import { reviewAttempt } from '../../services/studentDashboardService';
import './StudentQuizExperience.css';

function formatDuration(seconds = 0) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remain = safeSeconds % 60;
    return `${minutes}p ${String(remain).padStart(2, '0')}s`;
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

export default function ResultPage() {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const stateData = location.state;
    const attemptId = stateData?.attemptId;

    const [reviewData, setReviewData] = useState(null);
    const [leaderboard, setLeaderboard] = useState([]);
    const [loadingReview, setLoadingReview] = useState(!!attemptId);

    useEffect(() => {
        if (!attemptId) return;

        reviewAttempt(attemptId)
            .then((res) => {
                setReviewData(res);
                setLeaderboard(res.leaderboard || []);
            })
            .catch(() => {})
            .finally(() => setLoadingReview(false));
    }, [attemptId]);

    const attempt = reviewData?.attempt;
    const score = stateData?.score ?? attempt?.score ?? 0;
    const total = stateData?.totalQuestions ?? attempt?.totalQuestions ?? 0;
    const correctAnswers = stateData?.correctAnswers ?? attempt?.correctAnswers ?? 0;
    const wrong = Math.max(total - correctAnswers, 0);
    const timeTaken = stateData?.timeTakenSeconds ?? attempt?.timeTakenSeconds ?? 0;
    const passingScore = stateData?.passingScore ?? attempt?.passingScore ?? 60;
    const passed = (stateData?.result ?? attempt?.result) === 'passed';
    const accuracy = total ? Math.round((correctAnswers / total) * 100) : 0;
    const suggestions = useMemo(() => buildFocusSuggestions(reviewData?.questions || []), [reviewData]);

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

    if (loadingReview && stateData?.score === undefined) {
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

    return (
        <main className="result-shell">
            <section className={`result-hero ${passed ? 'is-passed' : 'is-failed'}`}>
                <div className="result-hero__copy">
                    <span>{stateData?.submittedByTimer ? 'Đã tự động nộp khi hết giờ' : 'Kết quả bài làm'}</span>
                    <h1>{passed ? 'Bạn đã đạt yêu cầu' : 'Chưa đạt yêu cầu'}</h1>
                    <p>{passed ? 'Bài làm đã hoàn thành tốt. Hãy xem lại câu sai để củng cố kiến thức.' : 'Bạn đã có dữ liệu rõ ràng để biết cần ôn phần nào trước khi làm lại.'}</p>
                </div>

                <div className="result-score-orb">
                    <strong>{score}%</strong>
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
                        <Link to={`/quiz/${id}`}>
                            <RotateCcw size={16} />
                            Làm lại
                        </Link>
                        <Link to="/dashboard" className="is-muted">Dashboard</Link>
                    </div>
                </div>

                <aside className="result-panel">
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
                        <div className="result-leaderboard">
                            {leaderboard.map((user, index) => (
                                <div key={`${user.attemptId}-${index}`} className={user.isMe ? 'is-me' : ''}>
                                    <span>{index + 1}</span>
                                    <div>
                                        <strong>{user.name}{user.isMe ? ' (Bạn)' : ''}</strong>
                                        <small>{user.time}</small>
                                    </div>
                                    <b>{user.score}%</b>
                                </div>
                            ))}
                        </div>
                    )}
                </aside>
            </section>
        </main>
    );
}
