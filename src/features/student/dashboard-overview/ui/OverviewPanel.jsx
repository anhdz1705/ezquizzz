import { useEffect, useState } from 'react';
import {
    ArrowRight,
    BookOpen,
    CheckCircle2,
    Clock,
    GraduationCap,
    IdCard,
    PlayCircle,
    School,
} from 'lucide-react';
import {
    getGreetingParams,
    safeNumber,
} from '@/features/student/shared/lib/utils';
import ExamTimelineSection from '@/features/student/my-quizzes/ui/ExamTimelineSection';
import OverviewMetric from './OverviewMetric';

export default function OverviewPanel({
    user,
    summary,
    myQuizzes = [],
    onNavigate,
    onStartQuiz,
}) {
    const [nowMs, setNowMs] = useState(() => Date.now());
    useEffect(() => {
        const hasWindow = myQuizzes.some((q) => q.openTime || q.closeTime);
        if (!hasWindow) return undefined;
        const timer = window.setInterval(() => setNowMs(Date.now()), 10000);
        return () => window.clearInterval(timer);
    }, [myQuizzes]);

    const enrolledClassesCount = safeNumber(
        summary?.enrolledClassesCount ?? summary?.stats?.enrolledClassesCount,
        0
    );

    // Lấy các bài thi chưa nộp hoặc còn lượt làm lại (chưa đóng ca thi) để nhắc nhở sinh viên
    const actionableQuizzes = myQuizzes
        .filter((quiz) => {
            const isClosed = quiz.closeTime ? nowMs >= new Date(quiz.closeTime).getTime() : false;
            if (isClosed) return false;
            if (quiz.participantStatus === 'submitted') {
                const maxAttempts = quiz.maxAttempts === undefined || quiz.maxAttempts === null
                    ? 1
                    : Number(quiz.maxAttempts);
                const completed = Number(quiz.completedAttemptCount ?? 1);
                const isPractice = quiz.examType === 'practice' || quiz.quizType === 'practice';
                const canRetake = (maxAttempts === 0 && isPractice) || (maxAttempts > 1 && completed < maxAttempts);
                return canRetake;
            }
            return true;
        })
        .sort((a, b) => {
            const rank = (item) => (item.participantStatus === 'in_progress' ? 0 : 1);
            return rank(a) - rank(b);
        });

    const inProgressCount = actionableQuizzes.filter((q) => q.participantStatus === 'in_progress').length;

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
            </header>

            <section
                className="student-overview-metrics"
                aria-label="Chỉ số học vụ"
            >
                <OverviewMetric
                    icon={BookOpen}
                    label="Bài thi cần làm"
                    value={actionableQuizzes.length}
                    tone="blue"
                    actionLabel={actionableQuizzes.length > 0 ? 'Mở danh sách bài thi' : 'Xem tất cả'}
                    onAction={() => onNavigate('quizzes')}
                />
                <OverviewMetric
                    icon={PlayCircle}
                    label="Đang làm dở"
                    value={inProgressCount}
                    tone="amber"
                    actionLabel={inProgressCount > 0 ? 'Tiếp tục làm bài' : 'Không có bài làm dở'}
                    onAction={() => onNavigate('quizzes')}
                />
                <OverviewMetric
                    icon={School}
                    label="Lớp học phần"
                    value={enrolledClassesCount}
                    tone="green"
                    actionLabel="Xem bảng điểm"
                    onAction={() => onNavigate('gradebook')}
                />
            </section>

            <ExamTimelineSection onStartQuiz={onStartQuiz} />

            <section className="student-overview-columns" style={{ gridTemplateColumns: '1fr' }}>
                <article className="student-panel student-overview-list-card">
                    <div className="student-panel__head">
                        <div className="student-panel__head-title">
                            <h2>Nhắc nhở Bài thi Đang mở &amp; Sắp diễn ra</h2>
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
                                const isBeforeOpen = quiz.openTime ? nowMs < new Date(quiz.openTime).getTime() : false;
                                const classTag = [quiz.courseCode, quiz.classCode ? `Lớp ${quiz.classCode}` : null]
                                    .filter(Boolean)
                                    .join(' · ') || 'Lớp học phần';
                                return (
                                    <button
                                        type="button"
                                        className="student-overview-row-item"
                                        onClick={() => !isBeforeOpen && onStartQuiz(quiz)}
                                        disabled={isBeforeOpen}
                                        title={isBeforeOpen ? 'Chưa đến thời gian mở ca thi' : undefined}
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
                                                {isBeforeOpen && !isInProgress && (
                                                    <span className="student-overview-live-pill" style={{ background: '#f1f5f9', color: '#475569' }}>Chưa đến giờ</span>
                                                )}
                                            </div>
                                            <span className="student-overview-practice-meta">
                                                <span className="student-overview-practice-category">{classTag}</span>
                                                {quiz.courseName && (
                                                    <span className="student-overview-practice-count">{quiz.courseName}</span>
                                                )}
                                                <span className="student-overview-practice-count">
                                                    {safeNumber(quiz.questions)} câu · {safeNumber(quiz.duration)} phút
                                                </span>
                                            </span>
                                        </div>
                                        <span className={`student-overview-item-cta ${isInProgress ? 'is-live' : isBeforeOpen ? 'is-disabled' : ''}`}>
                                            <span>{isInProgress ? 'Tiếp tục' : isBeforeOpen ? 'Chưa đến giờ' : 'Vào phòng thi'}</span>
                                            {!isBeforeOpen && <ArrowRight size={13} />}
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
                            <strong>Hiện không có bài thi nào đang chờ làm</strong>
                            <p className="student-muted">
                                Khi có ca thi mới được mở cho lớp học phần của bạn, thông báo nhắc nhở sẽ hiển thị ngay tại đây.
                            </p>
                        </div>
                    )}
                </article>
            </section>
        </div>
    );
}
