import { Link } from 'react-router-dom';
import {
    ArrowRight,
    Award,
    BookOpen,
    Brain,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    GraduationCap,
    IdCard,
    KeyRound,
    Loader2,
    School,
    Target,
} from 'lucide-react';
import {
    formatScore10,
    formatScore10WithMax,
    getGreetingParams,
    normalizeCode,
    safeNumber,
} from '@/features/student/shared/lib/utils';
import { examTypeLabel } from '@/features/student/shared/lib/labels';
import ExamTimelineSection from '@/features/student/my-quizzes/ui/ExamTimelineSection';
import OverviewMetric from './OverviewMetric';

export default function OverviewPanel({
    user,
    summary,
    joinCode = '',
    setJoinCode,
    onJoin,
    joining = false,
    myQuizzes = [],
    history,
    onNavigate,
    onStartQuiz,
}) {
    const recentHistory = (history?.data || []).slice(0, 5);
    const totalAttempts = safeNumber(history?.stats?.totalAttempts ?? summary?.stats?.completedCount);
    const pendingAttempts = safeNumber(history?.stats?.pendingFeedbackAttempts);
    const releasedAttempts = Math.max(totalAttempts - pendingAttempts, 0);
    const rawAverageScore = history?.stats?.averageScore ?? summary?.stats?.averageScore;
    const averageScore = releasedAttempts > 0 && rawAverageScore !== undefined && rawAverageScore !== null
        ? safeNumber(rawAverageScore)
        : null;

    const enrolledClassesCount = safeNumber(
        summary?.enrolledClassesCount ?? summary?.stats?.enrolledClassesCount,
        0
    );
    const dueSmartReviewCount = safeNumber(
        summary?.dueSmartReviewCount ?? summary?.stats?.dueSmartReviewCount,
        0
    );

    const actionableQuizzes = myQuizzes
        .filter((quiz) => {
            const isClosed = quiz.closeTime ? new Date() > new Date(quiz.closeTime) : false;
            if (isClosed) return false;
            return quiz.participantStatus === 'in_progress'
                || quiz.participantStatus === 'joined'
                || quiz.examType === 'practice';
        })
        .sort((a, b) => {
            const rank = (item) => (item.participantStatus === 'in_progress' ? 0 : item.participantStatus === 'joined' ? 1 : 2);
            return rank(a) - rank(b);
        })
        .slice(0, 5);

    const todoCount = myQuizzes.filter(
        (quiz) => quiz.participantStatus === 'in_progress' || quiz.participantStatus === 'joined'
    ).length;

    const greetingParams = getGreetingParams();
    const now = new Date();
    const todayLabel = new Intl.DateTimeFormat('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(now);

    return (
        <div className="student-view">
            <header className="student-overview-hero">
                <div className="student-overview-hero__intro">
                    <span className="student-overview-hero__eyebrow">Cổng khảo thí học vụ</span>
                    <div className="student-overview-identity-row">
                        <h1 className="student-dynamic-greeting">
                            {greetingParams.text}, <span>{user?.name || 'Sinh viên'}</span>
                        </h1>
                        {user?.studentCode ? (
                            <span className="student-academic-badge" title="Mã số sinh viên định danh học vụ">
                                <IdCard size={13} />
                                MSSV: {user.studentCode}
                            </span>
                        ) : (
                            <span className="student-academic-badge">
                                <GraduationCap size={13} />
                                Sinh viên chính quy
                            </span>
                        )}
                        {user?.cohortClass && (
                            <span className="student-academic-badge student-academic-badge--cohort" title="Lớp sinh hoạt / Niên khóa">
                                <GraduationCap size={13} />
                                {user.cohortClass}
                            </span>
                        )}
                    </div>
                    <time dateTime={now.toISOString().slice(0, 10)}>{todayLabel}</time>
                </div>
                <form className="student-quick-join" onSubmit={onJoin}>
                    <div className="student-quick-join__header">
                        <KeyRound size={15} />
                        <span>Tham gia bằng mã</span>
                    </div>
                    <div className="student-quick-join__body">
                        <input
                            value={joinCode}
                            onChange={(event) => setJoinCode(normalizeCode(event.target.value))}
                            placeholder="Nhập mã ca thi / bài tập"
                            aria-label="Mã bài kiểm tra"
                        />
                        <button type="submit" disabled={joining || !joinCode.trim()}>
                            {joining ? <Loader2 className="student-spin" size={16} /> : <><KeyRound size={16} /> Tham gia</>}
                        </button>
                    </div>
                </form>
            </header>

            <section className="student-overview-metrics" aria-label="Chỉ số học vụ">
                <OverviewMetric
                    icon={BookOpen}
                    label="Bài thi & Tự luyện"
                    value={myQuizzes.length}
                    tone="blue"
                    actionLabel={todoCount > 0 ? `${todoCount} bài cần hoàn thành` : 'Xem danh sách'}
                    onAction={() => onNavigate('quizzes')}
                />
                <OverviewMetric
                    icon={School}
                    label="Lớp học phần"
                    value={enrolledClassesCount}
                    tone="green"
                    actionLabel="Xem bảng điểm & CLO"
                    onAction={() => onNavigate('gradebook')}
                />
                <OverviewMetric
                    icon={Brain}
                    label="Câu cần ôn tập"
                    value={dueSmartReviewCount}
                    tone="violet"
                    actionLabel={dueSmartReviewCount > 0 ? 'Ôn tập khắc phục ngay' : 'Mở thẻ ghi nhớ CLO'}
                    onAction={() => onNavigate('smart-review')}
                />
                <OverviewMetric
                    icon={Target}
                    label="Điểm TB (Hệ 10)"
                    value={averageScore === null ? '—' : formatScore10(averageScore)}
                    suffix={averageScore === null ? '' : '/10'}
                    tone="amber"
                    progress={averageScore}
                />
            </section>

            <ExamTimelineSection onStartQuiz={onStartQuiz} />

            <section className="student-overview-columns">
                <article className="student-panel student-overview-list-card">
                    <div className="student-panel__head">
                        <div className="student-panel__head-title">
                            <h2>Bài thi & Bài tập cần hoàn thành</h2>
                            {actionableQuizzes.length > 0 && (
                                <span className="student-panel__count-badge">{actionableQuizzes.length}</span>
                            )}
                        </div>
                        <button type="button" onClick={() => onNavigate('quizzes')}>Xem tất cả</button>
                    </div>
                    {actionableQuizzes.length ? (
                        <div className="student-mini-list student-mini-list--overview">
                            {actionableQuizzes.map((quiz) => {
                                const isInProgress = quiz.participantStatus === 'in_progress';
                                const typeText = quiz.componentName || examTypeLabel[quiz.examType] || 'Kiểm tra';
                                const classTag = [quiz.courseCode, quiz.classCode].filter(Boolean).join(' · ') || quiz.categoryName || 'Lớp học phần';
                                return (
                                    <button
                                        type="button"
                                        className="student-overview-row-item"
                                        onClick={() => onStartQuiz(quiz)}
                                        key={quiz.id}
                                    >
                                        <span className={`student-overview-item-icon ${isInProgress ? 'is-live' : ''}`} aria-hidden="true">
                                            {isInProgress ? <Clock size={16} /> : <BookOpen size={16} />}
                                        </span>
                                        <div className="student-overview-item-main">
                                            <div className="student-overview-item-head">
                                                <strong>{quiz.title}</strong>
                                                {isInProgress && (
                                                    <span className="student-overview-live-pill">Đang làm dở</span>
                                                )}
                                            </div>
                                            <span className="student-overview-practice-meta">
                                                <span className="student-overview-practice-category">{classTag}</span>
                                                <span className="student-overview-practice-count">{typeText}</span>
                                                <span className="student-overview-practice-count">
                                                    {safeNumber(quiz.questions)} câu · {safeNumber(quiz.duration)} phút
                                                </span>
                                            </span>
                                        </div>
                                        <span className={`student-overview-item-cta ${isInProgress ? 'is-live' : ''}`}>
                                            <span>{isInProgress ? 'Tiếp tục' : 'Làm bài'}</span>
                                            <ArrowRight size={13} />
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="student-overview-empty">
                            <span className="student-overview-empty__icon is-success" aria-hidden="true">
                                <CheckCircle2 size={20} />
                            </span>
                            <strong>Đã hoàn thành tất cả bài kiểm tra</strong>
                            <p className="student-muted">
                                Bạn đã hoàn thành toàn bộ bài kiểm tra hiện có. Nhập mã ca thi mới ở trên hoặc mở Bảng điểm & CLO để theo dõi chuẩn đầu ra.
                            </p>
                        </div>
                    )}
                </article>

                <article className="student-panel student-overview-list-card">
                    <div className="student-panel__head">
                        <div className="student-panel__head-title">
                            <h2>Kết quả nộp bài gần đây</h2>
                            {recentHistory.length > 0 && (
                                <span className="student-panel__count-badge">{recentHistory.length}</span>
                            )}
                        </div>
                        <button type="button" onClick={() => onNavigate('history')}>Xem lịch sử</button>
                    </div>
                    {recentHistory.length ? (
                        <div className="student-mini-list student-mini-list--overview">
                            {recentHistory.map((item) => {
                                const canReview = item.canReviewAnswers !== false;
                                const score = safeNumber(item.score);
                                const isPassed = canReview && item.status === 'Đạt';
                                const classMeta = [item.courseCode, item.classCode].filter(Boolean).join(' · ');
                                return (
                                    <Link
                                        to={`/quiz/${item.id}/result/${item.attemptId}`}
                                        className="student-overview-row-item"
                                        key={`${item.attemptId}-${item.id}`}
                                    >
                                        <span className="student-overview-item-icon is-result" aria-hidden="true">
                                            <Award size={16} />
                                        </span>
                                        <div className="student-overview-item-main">
                                            <strong>{item.title}</strong>
                                            <span className="student-overview-result-meta">
                                                {classMeta && (
                                                    <span className="student-overview-practice-category">{classMeta}</span>
                                                )}
                                                <span className="student-overview-result-date">{item.date}</span>
                                            </span>
                                        </div>
                                        <span className="student-overview-result-badges">
                                            {canReview ? (
                                                <>
                                                    <span className={`student-overview-result-score ${isPassed ? 'is-passed' : 'is-failed'}`}>
                                                        {formatScore10WithMax(score)}
                                                    </span>
                                                    <span className={`student-overview-result-status ${isPassed ? 'is-passed' : 'is-failed'}`}>
                                                        {item.status}
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="student-overview-result-status is-pending">Chờ công bố</span>
                                            )}
                                        </span>
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="student-overview-empty">
                            <span className="student-overview-empty__icon" aria-hidden="true">
                                <ClipboardCheck size={20} />
                            </span>
                            <strong>Chưa có lịch sử nộp bài</strong>
                            <p className="student-muted">
                                Bạn chưa có lượt nộp bài nào. Kết quả điểm hệ 10 và mức đạt chuẩn CLO sẽ hiển thị ngay sau khi nộp bài.
                            </p>
                        </div>
                    )}
                </article>
            </section>
        </div>
    );
}
