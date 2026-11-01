import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
    AlertCircle,
    ArrowLeft,
    Award,
    BarChart3,
    Brain,
    CheckCircle2,
    Clock3,
    Lightbulb,
    RotateCcw,
    School,
    Search,
    SearchX,
    ShieldCheck,
    Target,
    Trophy,
    XCircle,
} from 'lucide-react';
import { reviewAttempt } from '@/features/student/quiz-attempt/api/attemptApi';
import StudentCloAttainmentCard from '@/features/student/quiz-result/ui/StudentCloAttainmentCard';
import { formatScore10WithMax, percentToScale10, safeNumber } from '@/features/student/shared/lib/utils';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import MathRenderer from '@/shared/ui/MathRenderer';
import './StudentQuizExperience.css';

const filters = [
    { id: 'all', label: 'Tất cả' },
    { id: 'wrong', label: 'Câu sai' },
    { id: 'blank', label: 'Chưa trả lời' },
    { id: 'correct', label: 'Câu đúng' },
];

function isQuestionBlank(question) {
    const qType = question.questionType || question.question_type || 'single_choice';
    if (qType === 'fill_blank') {
        return !String(question.text_answer || question.textAnswer || '').trim();
    }
    if (qType === 'multiple_choice') {
        const ids = Array.isArray(question.selected_option_ids)
            ? question.selected_option_ids
            : (Array.isArray(question.selectedOptionIds) ? question.selectedOptionIds : []);
        return ids.length === 0 && question.selected_option_id == null && question.selectedOptionId == null;
    }
    return question.selected_option_id == null && question.selectedOptionId == null;
}

function getQuestionState(question) {
    if (isQuestionBlank(question)) return 'blank';
    const isCorrect = Boolean(question.studentIsCorrect ?? question.is_correct ?? question.isCorrect);
    return isCorrect ? 'correct' : 'wrong';
}

function getQuestionLabel(state) {
    if (state === 'correct') return 'Đúng';
    if (state === 'blank') return 'Chưa trả lời';
    return 'Sai';
}

const PENDING_FEEDBACK_MESSAGE = 'Bài làm đã được ghi nhận. Giảng viên đang khóa điểm và đáp án cho đến khi kết thúc ca thi hoặc hoàn tất rà soát.';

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

function formatLeaderboardDuration(user) {
    const rawSeconds = Number(user?.time_taken_seconds);
    if (Number.isFinite(rawSeconds)) return formatDuration(rawSeconds);

    const clockMatch = String(user?.time || '').match(/^(\d+):([0-5]\d)$/);
    if (clockMatch) {
        return formatDuration((Number(clockMatch[1]) * 60) + Number(clockMatch[2]));
    }
    return user?.time || '-';
}

function buildFocusSuggestions(questions = [], cloAttainment = null) {
    const suggestions = [];

    const unattainedClos = (cloAttainment?.clos || []).filter((item) => !item.isPassed);
    if (unattainedClos.length > 0) {
        const codes = unattainedClos.map((item) => item.code).join(', ');
        suggestions.push(`Củng cố chuẩn đầu ra chưa đạt ngưỡng: ${codes} trong mục Ôn tập thông minh.`);
    }

    const wrongQuestions = questions.filter((question) => isQuestionBlank(question) || !question.studentIsCorrect);
    const byDifficulty = wrongQuestions.reduce((acc, question) => {
        acc[question.difficulty || 'medium'] = (acc[question.difficulty || 'medium'] || 0) + 1;
        return acc;
    }, {});

    const difficultyKey = Object.entries(byDifficulty).sort((a, b) => b[1] - a[1])[0]?.[0];

    if (wrongQuestions.length > 0) {
        suggestions.push(`Rà soát kỹ ${wrongQuestions.length} câu sai/bỏ trống bên dưới để nắm vững lời giải.`);
    }
    if (difficultyKey) {
        const label = { easy: 'cơ bản', medium: 'trung bình', hard: 'vận dụng cao' }[difficultyKey] || difficultyKey;
        suggestions.push(`Tập trung ôn nhóm câu hỏi mức ${label} — nhóm đang mất điểm nhiều nhất.`);
    }
    wrongQuestions.slice(0, 2).forEach((question) => {
        const cleanText = String(question.content || '').replace(/\s+/g, ' ').trim();
        if (cleanText) {
            suggestions.push(`Xem lại: ${cleanText.slice(0, 90)}${cleanText.length > 90 ? '...' : ''}`);
        }
    });

    return suggestions;
}

function buildResultFeedback(score, passingScore, passed, canRetake) {
    if (passed) {
        return {
            kicker: 'Kết quả đánh giá học vụ',
            title: 'Bạn đã đạt yêu cầu',
            body: score >= Math.max(90, passingScore)
                ? 'Kết quả nắm vững chuẩn kiến thức rất tốt. Bạn có thể xem chi tiết từng câu bên dưới để đối chiếu chuẩn đầu ra CLO.'
                : 'Kết quả đã vượt ngưỡng đạt của đề thi. Hãy xem lại các câu sai để củng cố trọn vẹn chuẩn đầu ra môn học.',
        };
    }

    const gap10 = Math.max(percentToScale10(passingScore) - percentToScale10(score), 0).toFixed(1);
    return {
        kicker: 'Kết quả đánh giá học vụ',
        title: canRetake ? 'Cần củng cố trước khi làm lại' : 'Chưa đạt ngưỡng yêu cầu của đề',
        body: canRetake
            ? `Còn thiếu khoảng ${gap10} điểm (hệ 10) để đạt chuẩn. Hãy rà soát các câu sai và luyện tập lại khi đã sẵn sàng.`
            : `Kết quả thấp hơn ngưỡng đạt khoảng ${gap10} điểm (hệ 10). Hệ thống đã đưa các câu sai vào mục Ôn tập thông minh để bạn khắc phục.`,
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
            })
            .catch((error) => setReviewError(error.message || 'Không thể tải kết quả bài làm.'))
            .finally(() => setLoadingReview(false));
    }, [attemptId]);

    const attempt = reviewData?.attempt;
    const retakePolicy = reviewData?.retakePolicy || null;
    const classBenchmark = reviewData?.classBenchmark || null;
    const canRetake = Boolean(retakePolicy?.canRetake);

    const canReviewAnswers = reviewData?.canReviewAnswers ?? attempt?.canReviewAnswers ?? stateData?.canReviewAnswers;
    const waitingForFeedback = canReviewAnswers === false || reviewData?.feedbackStatus === 'pending_teacher_review' || stateData?.feedbackStatus === 'pending_teacher_review';
    const score = safeNumber(stateData?.score ?? attempt?.score, 0);
    const total = safeNumber(stateData?.totalQuestions ?? attempt?.totalQuestions, 0);
    const correctAnswers = safeNumber(stateData?.correctAnswers ?? attempt?.correctAnswers, 0);
    const wrong = Math.max(total - correctAnswers, 0);
    const timeTaken = safeNumber(stateData?.timeTakenSeconds ?? attempt?.timeTakenSeconds, 0);
    const passingScore = safeNumber(stateData?.passingScore ?? attempt?.passingScore, 60);
    const passed = (stateData?.result ?? attempt?.result) === 'passed';
    const feedback = buildResultFeedback(score, passingScore, passed, canRetake);
    const suggestions = useMemo(
        () => buildFocusSuggestions(reviewData?.questions || [], reviewData?.cloAttainment),
        [reviewData?.cloAttainment, reviewData?.questions]
    );

    const questionCounts = useMemo(() => {
        const list = reviewData?.questions || [];
        let correct = 0;
        let wrongCount = 0;
        let blank = 0;
        list.forEach((q) => {
            const state = getQuestionState(q);
            if (state === 'correct') correct++;
            else if (state === 'blank') blank++;
            else wrongCount++;
        });
        return {
            correct: list.length > 0 ? correct : correctAnswers,
            wrong: list.length > 0 ? wrongCount : Math.max(total - correctAnswers, 0),
            blank,
            total: list.length || total,
        };
    }, [reviewData?.questions, correctAnswers, total]);

    const visibleQuestions = useMemo(() => {
        const qList = reviewData?.questions || [];
        return qList.filter((question) => {
            const state = getQuestionState(question);
            const matchesFilter = activeFilter === 'all' || activeFilter === state;
            const matchesSearch = !search.trim() || String(question.content || '').toLowerCase().includes(search.trim().toLowerCase());
            return matchesFilter && matchesSearch;
        });
    }, [activeFilter, reviewData?.questions, search]);
    const hasQuestionFilter = activeFilter !== 'all' || Boolean(search.trim());
    const activeFilterLabel = filters.find((filter) => filter.id === activeFilter)?.label || 'Tất cả';

    const academicContextLabel = [
        retakePolicy?.courseCode,
        retakePolicy?.classCode,
        retakePolicy?.componentName,
    ].filter(Boolean).join(' · ');

    const showClassBenchmark = Boolean(classBenchmark && !classBenchmark.isPracticeMode);

    const goToHistory = () => {
        navigate('/dashboard?tab=history');
    };

    if (!stateData && !attemptId) {
        return (
            <main className="result-shell result-shell--center">
                <div className="result-state-card">
                    <BarChart3 size={36} />
                    <h2>Không có dữ liệu kết quả</h2>
                    <p>Hãy quay lại cổng sinh viên và mở bài thi từ lịch sử nộp bài.</p>
                    <Link to="/dashboard" className="quiz-primary-link">Về cổng sinh viên</Link>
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
                    <Link to="/dashboard" className="quiz-primary-link">Về cổng sinh viên</Link>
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
                    <p>Hệ thống đang khôi phục tổng kết bài nộp của sinh viên.</p>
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
                            Về lịch sử nộp bài
                        </button>
                    </div>
                    <div className="result-hero__copy">
                        <span className="result-hero__kicker">{stateData?.submittedByTimer ? 'Đã tự động nộp khi hết giờ' : 'Bài thi đã ghi nhận'}</span>
                        <h1>Chờ công bố kết quả ca thi</h1>
                        <p>{message}</p>
                    </div>
                    <div className="result-pending-orb">
                        <Clock3 size={34} />
                        <span>Đang khóa điểm</span>
                    </div>
                </section>

                <section className="result-content-grid result-content-grid--single">
                    <div className="result-panel">
                        <div className="result-panel__head">
                            <ShieldCheck size={19} />
                            <div>
                                <h2>Trạng thái bài nộp học vụ</h2>
                                <p>Điểm số hệ 10, đáp án đúng và mức đạt chuẩn đầu ra CLO sẽ tự động mở khi ca thi kết thúc hoặc giảng viên công bố.</p>
                            </div>
                        </div>
                        <div className="result-privacy-list">
                            <div><span>1</span><p>Bài làm của bạn đã được lưu trữ an toàn trên hệ thống, không cần nộp lại.</p></div>
                            <div><span>2</span><p>Điểm và đáp án tạm khóa nhằm bảo đảm tính công bằng cho toàn bộ sinh viên trong ca thi.</p></div>
                            <div><span>3</span><p>Bạn có thể kiểm tra lại trạng thái bất cứ lúc nào tại mục Lịch sử nộp bài.</p></div>
                        </div>
                        <div className="result-actions">
                            <Link to="/dashboard">Về cổng sinh viên</Link>
                            <Link to="/dashboard?tab=history" className="is-muted">Lịch sử nộp bài</Link>
                        </div>
                    </div>
                </section>
            </main>
        );
    }

    return (
        <main className="result-bento-shell">
            <div className="result-page-container">
                <section className={`result-overview-board ${passed ? 'is-passed' : 'is-failed'}`}>
                    <div className="result-overview-primary">
                        <div className="result-score-dial" style={{ '--progress': `${Math.min(Math.max(score * 10, 0), 100)}%` }}>
                            <div>
                                <span>Hệ 10</span>
                                <strong>{formatScore10WithMax(score)}</strong>
                                <small className="result-score-percent">Thang 10 ({Math.round(score * 10)}%)</small>
                            </div>
                        </div>

                        <div className="result-overview-copy">
                            <div className="result-overview-kicker-row">
                                <span className="result-overview-kicker">
                                    {stateData?.submittedByTimer ? 'Đã tự động nộp khi hết giờ' : feedback.kicker}
                                </span>
                                {academicContextLabel && (
                                    <span className="result-academic-context">
                                        <School size={12} />
                                        {academicContextLabel}
                                    </span>
                                )}
                            </div>
                            <h1>{feedback.title}</h1>
                            <p>{feedback.body}</p>
                        </div>

                        <div className="result-overview-metrics" aria-label="Tóm tắt bài làm">
                            <span className="is-correct"><CheckCircle2 size={15} />{questionCounts.correct} đúng</span>
                            <span className="is-wrong"><XCircle size={15} />{questionCounts.wrong} sai</span>
                            {questionCounts.blank > 0 && (
                                <span className="is-blank" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <AlertCircle size={15} />{questionCounts.blank} chưa làm
                                </span>
                            )}
                            <span><Clock3 size={15} />Hoàn thành trong {formatDuration(timeTaken)}</span>
                        </div>

                        <div className="result-overview-actions">
                            {canRetake ? (
                                <Link to={`/quiz/${id}/play`} className="result-action result-action--primary">
                                    <RotateCcw size={15} />
                                    {retakePolicy?.isPracticeMode ? 'Luyện lại đề này' : 'Làm lại bài'}
                                </Link>
                            ) : wrong > 0 ? (
                                <Link to="/dashboard?tab=smart-review" className="result-action result-action--primary">
                                    <Brain size={15} /> Ôn tập câu sai
                                </Link>
                            ) : (
                                <Link to="/dashboard?tab=gradebook" className="result-action result-action--primary">
                                    <Award size={15} /> Bảng điểm & CLO
                                </Link>
                            )}
                            <button type="button" className="result-action result-action--secondary" onClick={goToHistory}>
                                <ArrowLeft size={15} /> Lịch sử nộp bài
                            </button>
                        </div>
                    </div>

                    <div className="result-overview-insights">
                        <div className="result-overview-section-title">
                            <Target size={17} />
                            <div>
                                <h2>Phân tích điểm yếu & Gợi ý ôn tập</h2>
                                <span>Đối chiếu kết quả & chuẩn đầu ra</span>
                            </div>
                        </div>
                        {loadingReview ? (
                            <div className="result-overview-empty">Đang tổng hợp phân tích học vụ...</div>
                        ) : suggestions.length === 0 ? (
                            <div className="result-achievement-empty">
                                <span aria-hidden="true"><Trophy size={22} /></span>
                                <div>
                                    <strong>Nắm vững toàn bộ nội dung đề</strong>
                                    <p>Bạn không có câu sai hoặc chuẩn đầu ra nào dưới ngưỡng cần khắc phục.</p>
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
                        {showClassBenchmark ? (
                            <>
                                <div className="result-overview-section-title">
                                    <BarChart3 size={17} />
                                    <div>
                                        <h2>Tương quan lớp học phần</h2>
                                        <span>
                                            Đối chiếu ẩn danh ({safeNumber(classBenchmark.totalParticipants)} sinh viên đã nộp)
                                        </span>
                                    </div>
                                </div>

                                <div className="result-benchmark-panel">
                                    {[
                                        {
                                            label: 'Điểm của bạn',
                                            scoreVal: score,
                                            tone: passed ? 'me-pass' : 'me-fail',
                                        },
                                        {
                                            label: 'Trung bình lớp',
                                            scoreVal: safeNumber(classBenchmark.classAverageScore),
                                            tone: 'avg',
                                        },
                                        {
                                            label: 'Cao nhất lớp',
                                            scoreVal: safeNumber(classBenchmark.highestScore),
                                            tone: 'top',
                                        },
                                    ].map((bar) => (
                                        <div className="result-benchmark-row" key={bar.label}>
                                            <div className="result-benchmark-row__head">
                                                <span>{bar.label}</span>
                                                <strong>{formatScore10WithMax(bar.scoreVal)}</strong>
                                            </div>
                                            <div className="result-benchmark-track">
                                                <span
                                                    className={`result-benchmark-fill is-${bar.tone}`}
                                                    style={{ width: `${Math.min(Math.max(bar.scoreVal * 10, 0), 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}

                                    <div className="result-benchmark-foot">
                                        <ShieldCheck size={14} />
                                        {classBenchmark.totalParticipants >= 5 && classBenchmark.myRank ? (
                                            <span>
                                                Vị trí cá nhân: <strong>#{classBenchmark.myRank}/{classBenchmark.totalParticipants}</strong>
                                                {classBenchmark.topPercent ? ` (Nhóm ${classBenchmark.topPercent}% đầu lớp)` : ''} — Ẩn danh sách điểm cá nhân theo quy chế thi.
                                            </span>
                                        ) : (
                                            <span>
                                                Điểm chi tiết của các sinh viên khác được bảo mật theo quy chế khảo thí đại học.
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="result-overview-section-title">
                                    <Trophy size={17} />
                                    <div>
                                        <h2>Bảng xếp hạng tự luyện</h2>
                                        <span>Top kết quả tốt nhất</span>
                                    </div>
                                </div>
                                {leaderboard.length === 0 ? (
                                    <div className="result-overview-empty">Chưa có dữ liệu xếp hạng cho đề tự luyện này.</div>
                                ) : (
                                    <div className="result-ranking-table">
                                        <div className="result-ranking-head" aria-hidden="true">
                                            <span>Sinh viên</span>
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
                                                            {Number.isFinite(rowScore) ? formatScore10WithMax(rowScore) : '—'}
                                                        </strong>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </section>

                {reviewData?.cloAttainment && (
                    <StudentCloAttainmentCard cloAttainment={reviewData.cloAttainment} />
                )}

                <section className="bento-questions-section">
                    <div className="bento-questions-container">
                        <div className="review-toolbar">
                            <div className="review-filter-tabs">
                                {filters.map((filter) => {
                                    let badgeCount = null;
                                    if (filter.id === 'all') badgeCount = questionCounts.total;
                                    else if (filter.id === 'correct') badgeCount = questionCounts.correct;
                                    else if (filter.id === 'wrong') badgeCount = questionCounts.wrong;
                                    else if (filter.id === 'blank') badgeCount = questionCounts.blank;

                                    return (
                                        <button
                                            type="button"
                                            key={filter.id}
                                            aria-label={filter.label}
                                            className={activeFilter === filter.id ? 'is-active' : ''}
                                            onClick={() => setActiveFilter(filter.id)}
                                        >
                                            <span>{filter.label}</span>
                                            {badgeCount !== null && (
                                                <span aria-hidden="true" style={{ marginLeft: 6, fontSize: '11px', opacity: 0.85 }}>
                                                    ({badgeCount})
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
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
                                const qType = question.questionType || question.question_type || 'single_choice';
                                const selectedIds = qType === 'multiple_choice'
                                    ? (Array.isArray(question.selected_option_ids) ? question.selected_option_ids.map(Number) : [])
                                    : (question.selected_option_id != null ? [Number(question.selected_option_id)] : []);
                                const acceptedTextAnswers = qType === 'fill_blank'
                                    ? (question.options || []).filter((opt) => opt.is_correct).map((opt) => opt.option_text)
                                    : [];

                                return (
                                    <article key={question.id} className={`review-question-card is-${state}`}>
                                        <div className="review-question-card__head">
                                            <div>
                                                <div className="review-question-card__eyebrow">
                                                    <span>Câu {qIndex + 1}</span>
                                                    {Array.isArray(question.cloCodes) && question.cloCodes.map((clo) => (
                                                        <em key={clo} className="review-question-clo-pill">{clo}</em>
                                                    ))}
                                                </div>
                                                <h2><MathRenderer content={question.content} /></h2>
                                            </div>
                                            <b>{getQuestionLabel(state)}</b>
                                        </div>

                                        {qType === 'fill_blank' ? (
                                            <div className="review-fill-answer">
                                                <div className={`review-fill-answer__box ${state === 'correct' ? 'is-correct' : 'is-wrong'}`}>
                                                    <span>Câu trả lời của bạn</span>
                                                    <strong>{String(question.text_answer || '').trim() || '(Chưa nhập câu trả lời)'}</strong>
                                                </div>
                                                {acceptedTextAnswers.length > 0 && (
                                                    <div className="review-fill-answer__box is-accepted">
                                                        <span>Đáp án chấp nhận</span>
                                                        <strong>{acceptedTextAnswers.join(' / ')}</strong>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="review-options">
                                                {(question.options || []).map((option, optionIndex) => {
                                                    const selected = selectedIds.includes(Number(option.id));
                                                    const correct = !!option.is_correct;
                                                    return (
                                                        <div key={option.id} className={`${correct ? 'is-correct' : ''} ${selected && !correct ? 'is-wrong-choice' : ''}`}>
                                                            <span>{String.fromCharCode(65 + optionIndex)}</span>
                                                            <p><MathRenderer content={option.option_text} inline /></p>
                                                            {correct && selected && <strong>Đúng · Bạn chọn</strong>}
                                                            {correct && !selected && <strong>Đáp án đúng</strong>}
                                                            {selected && !correct && <strong>Bạn chọn</strong>}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {question.explanation && (
                                            <div className="review-explanation">
                                                <span className="review-explanation__icon">
                                                    <Lightbulb size={17} />
                                                </span>
                                                <div>
                                                    <strong>Giải thích học thuật</strong>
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
