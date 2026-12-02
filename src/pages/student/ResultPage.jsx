import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
    AlertCircle,
    ArrowLeft,
    Award,
    BarChart3,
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

function buildResultFeedback(score, passingScore, passed, canRetake) {
    const passScale10 = percentToScale10(passingScore).toFixed(1);
    if (passed) {
        return {
            kicker: 'Đạt chuẩn đánh giá',
            title: score >= Math.max(85, passingScore) ? 'Kết quả xuất sắc' : 'Bạn đã đạt yêu cầu',
            body: `Điểm bài làm đạt ngưỡng chuẩn học vụ (${passScale10}/10). Đối chiếu chi tiết đáp án bên dưới.`,
        };
    }

    const gap10 = Math.max(percentToScale10(passingScore) - percentToScale10(score), 0).toFixed(1);
    return {
        kicker: 'Chưa đạt ngưỡng',
        title: canRetake ? 'Cần củng cố thêm' : 'Chưa đạt yêu cầu đề thi',
        body: `Thiếu ${gap10} điểm (ngưỡng đạt ${passScale10}/10). Hãy xem lại các câu sai bên dưới để khắc phục.`,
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
    const timeTaken = safeNumber(stateData?.timeTakenSeconds ?? attempt?.timeTakenSeconds, 0);
    const passingScore = safeNumber(stateData?.passingScore ?? attempt?.passingScore, 40);
    const passed = (stateData?.result ?? attempt?.result) === 'passed';
    const feedback = buildResultFeedback(score, passingScore, passed, canRetake);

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
    const canDisplayClassStats = showClassBenchmark
        && (classBenchmark.canShowClassComparison ?? (safeNumber(classBenchmark.totalParticipants) >= 10));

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

    if (reviewError && stateData?.score == null && !waitingForFeedback) {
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

    if (loadingReview && stateData?.score == null && stateData?.canReviewAnswers !== false) {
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
                        <div className="result-overview-top">
                            <div className="result-score-dial" style={{ '--progress': `${Math.min(Math.max(score, 0), 100)}%` }}>
                                <div>
                                    <span>Hệ 10</span>
                                    <strong>{formatScore10WithMax(score)}</strong>
                                    <small className="result-score-percent">Đạt {Math.round(score)}%</small>
                                </div>
                            </div>

                            <div className="result-overview-copy">
                                <div className="result-overview-kicker-row">
                                    <span className="result-overview-kicker">
                                        {stateData?.submittedByTimer ? 'Tự động nộp khi hết giờ' : feedback.kicker}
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
                        </div>

                        <div className="result-stat-tiles" aria-label="Tóm tắt bài làm">
                            <div className="result-stat-tile is-correct">
                                <span className="result-stat-tile__label"><CheckCircle2 size={14} /> Câu đúng</span>
                                <strong>{questionCounts.correct}<span>/{questionCounts.total}</span></strong>
                            </div>
                            <div className="result-stat-tile is-wrong">
                                <span className="result-stat-tile__label"><XCircle size={14} /> Câu sai</span>
                                <strong>{questionCounts.wrong}</strong>
                            </div>
                            <div className="result-stat-tile is-blank">
                                <span className="result-stat-tile__label"><AlertCircle size={14} /> Bỏ trống</span>
                                <strong>{questionCounts.blank}</strong>
                            </div>
                            <div className="result-stat-tile is-time">
                                <span className="result-stat-tile__label"><Clock3 size={14} /> Thời gian</span>
                                <strong>{formatDuration(timeTaken)}</strong>
                            </div>
                        </div>

                        <div className="result-overview-actions">
                            {canRetake ? (
                                <Link to={`/quiz/${id}/play`} className="result-action result-action--primary">
                                    <RotateCcw size={15} />
                                    Làm lại bài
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

                    <div className="result-overview-ranking">
                        {showClassBenchmark ? (
                            canDisplayClassStats ? (
                                <>
                                    <div className="result-overview-section-title">
                                        <BarChart3 size={17} />
                                        <div>
                                            <h2>Tương quan lớp học phần</h2>
                                            <span>
                                                {safeNumber(classBenchmark.totalParticipants)} sinh viên đã nộp bài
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
                                                        style={{ width: `${Math.min(Math.max(bar.scoreVal, 0), 100)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}

                                        <div className="result-benchmark-foot">
                                            <ShieldCheck size={14} />
                                            {classBenchmark.myRank ? (
                                                <span>
                                                    Xếp hạng: <strong>#{classBenchmark.myRank}/{classBenchmark.totalParticipants}</strong>
                                                    {classBenchmark.topPercent ? ` (Top ${classBenchmark.topPercent}%)` : ''} • Bảo mật danh tính lớp
                                                </span>
                                            ) : (
                                                <span>
                                                    Điểm cá nhân trong lớp được ẩn danh theo quy chế khảo thí.
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="result-overview-section-title">
                                        <ShieldCheck size={17} />
                                        <div>
                                            <h2>Tương quan lớp học phần</h2>
                                            <span>Bảo mật theo quy chế khảo thí</span>
                                        </div>
                                    </div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '10px',
                                            padding: '14px 16px',
                                            borderRadius: '11px',
                                            border: '1px solid #e2e8f0',
                                            background: '#f8fafc',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                                            <span
                                                style={{
                                                    width: '30px',
                                                    height: '30px',
                                                    borderRadius: '8px',
                                                    background: '#eff6ff',
                                                    color: '#2563eb',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <ShieldCheck size={16} />
                                            </span>
                                            <div style={{ fontSize: '0.82rem', color: '#334155', lineHeight: 1.5 }}>
                                                <strong style={{ display: 'block', color: '#0f172a', marginBottom: '2px' }}>
                                                    Tạm ẩn thống kê so sánh lớp ({safeNumber(classBenchmark.totalParticipants)}/10 sinh viên)
                                                </strong>
                                                Điểm trung bình và xếp hạng lớp chỉ hiển thị khi có từ <strong>10 sinh viên</strong> nộp bài trở lên nhằm bảo vệ quyền riêng tư dữ liệu cá nhân.
                                            </div>
                                        </div>
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                flexWrap: 'wrap',
                                                gap: '8px',
                                                paddingTop: '9px',
                                                borderTop: '1px dashed #cbd5e1',
                                                fontSize: '0.8rem',
                                                color: '#475569',
                                            }}
                                        >
                                            <span>Ngưỡng đạt yêu cầu của đề thi:</span>
                                            <strong style={{ color: '#0f172a' }}>
                                                {percentToScale10(passingScore).toFixed(1)}/10 ({passingScore}%)
                                            </strong>
                                        </div>
                                    </div>
                                </>
                            )
                        ) : (
                            <>
                                <div className="result-overview-section-title">
                                    <Trophy size={17} />
                                    <div>
                                        <h2>Thống kê điểm bài thi</h2>
                                        <span>Top kết quả cao nhất</span>
                                    </div>
                                </div>
                                {leaderboard.length === 0 ? (
                                    <div className="result-overview-empty">
                                        <Target size={22} />
                                        <span>Ngưỡng đạt chuẩn của đề: <strong>{percentToScale10(passingScore).toFixed(1)}/10</strong> ({passingScore}%)</span>
                                    </div>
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

                        {(reviewData?.questions || []).length > 0 && (
                            <div className="result-question-map" aria-label="Bản đồ câu hỏi">
                                <span className="result-question-map__label">Chuyển nhanh:</span>
                                <div className="result-question-map__grid">
                                    {(reviewData?.questions || []).map((q, idx) => {
                                        const qState = getQuestionState(q);
                                        return (
                                            <button
                                                type="button"
                                                key={q.id || idx}
                                                className={`result-question-map__btn is-${qState}`}
                                                onClick={() => {
                                                    if (activeFilter !== 'all' && activeFilter !== qState) {
                                                        setActiveFilter('all');
                                                    }
                                                    setTimeout(() => {
                                                        const el = document.getElementById(`review-q-${idx + 1}`);
                                                        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                    }, 30);
                                                }}
                                                title={`Câu ${idx + 1}: ${getQuestionLabel(qState)}`}
                                            >
                                                {idx + 1}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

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
                                    <article key={question.id} id={`review-q-${qIndex + 1}`} className={`review-question-card is-${state}`}>
                                        <div className="review-question-card__head">
                                            <div>
                                                <div className="review-question-card__eyebrow">
                                                    <span>Câu {qIndex + 1}</span>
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
