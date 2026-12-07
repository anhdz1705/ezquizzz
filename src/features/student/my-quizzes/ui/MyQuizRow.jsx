import { useEffect, useState } from 'react';
import { Ban, Clock3, ListChecks, School, UserRound } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';

function formatExamDateTime(value) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export default function MyQuizRow({ quiz, navigate, onStartQuiz }) {
    const status = quiz.participantStatus || 'joined';
    const latestAttemptId = quiz.latestAttempt?.id;
    const statusLabel = {
        joined: 'Chưa làm',
        in_progress: 'Đang làm',
        submitted: 'Đã nộp',
    }[status] || 'Chưa làm';

    const [nowMs, setNowMs] = useState(() => Date.now());
    useEffect(() => {
        if (!quiz.openTime && !quiz.closeTime) return undefined;
        const timer = window.setInterval(() => setNowMs(Date.now()), 10000);
        return () => window.clearInterval(timer);
    }, [quiz.openTime, quiz.closeTime]);

    const isBanned = Boolean(quiz.isBanned || quiz.enrollmentStatus === 'banned');
    const isBeforeOpen = quiz.openTime ? nowMs < new Date(quiz.openTime).getTime() : false;
    const isAfterClose = quiz.closeTime ? nowMs >= new Date(quiz.closeTime).getTime() : false;
    const maxAttempts = quiz.maxAttempts === undefined || quiz.maxAttempts === null
        ? 1
        : Number(quiz.maxAttempts);
    const completedCount = Number(quiz.completedAttemptCount ?? (status === 'submitted' ? 1 : 0));
    const isPractice = quiz.examType === 'practice' || quiz.quizType === 'practice';
    const remainingAttempts = maxAttempts === 0
        ? (isPractice ? null : 0)
        : Math.max(maxAttempts - completedCount, 0);
    const canRetakeNow = !isBanned
        && status === 'submitted'
        && !isBeforeOpen
        && !isAfterClose
        && ((maxAttempts === 0 && isPractice) || (maxAttempts > 1 && remainingAttempts > 0));

    const openTimeText = formatExamDateTime(quiz.openTime);
    const closeTimeText = formatExamDateTime(quiz.closeTime);
    const scheduleSummary = openTimeText && closeTimeText
        ? `Ca thi: ${openTimeText} — ${closeTimeText}`
        : closeTimeText
            ? `Hạn đóng: ${closeTimeText}`
            : openTimeText
                ? `Mở lúc: ${openTimeText}`
                : null;

    const summaryLine = [
        quiz.courseName ? `Học phần: ${quiz.courseName}` : null,
        scheduleSummary,
    ]
        .filter(Boolean)
        .join(' · ');

    const goResult = () => {
        if (latestAttemptId) {
            navigate(`/quiz/${quiz.id}/result/${latestAttemptId}`);
            return;
        }
        navigate('/dashboard?tab=history');
    };

    return (
        <article className="student-quiz-card">
            <div className="quiz-card-content">
                <div className="student-quiz-card__badges">
                    {quiz.courseCode && (
                        <span className="clo-code-pill" title={quiz.courseName || quiz.courseCode}>
                            {quiz.courseCode}
                        </span>
                    )}
                    {quiz.classCode && (
                        <span className="student-quiz-tag student-quiz-tag--class" title={quiz.className || quiz.classCode}>
                            <School size={12} /> Lớp {quiz.classCode}
                        </span>
                    )}

                    {isBanned && (
                        <span
                            className="student-quiz-tag"
                            style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', fontWeight: 700 }}
                            title={quiz.banReason ? `Lý do: ${quiz.banReason}` : 'Bạn đang bị cấm thi tại lớp học phần này'}
                        >
                            <Ban size={12} /> Bị cấm thi
                        </span>
                    )}
                    {!isBanned && isBeforeOpen && (
                        <span className="student-quiz-tag student-quiz-tag--upcoming">
                            Mở lúc {new Date(quiz.openTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                        </span>
                    )}
                    {!isBanned && !isBeforeOpen && !isAfterClose && quiz.openTime && status !== 'submitted' && (
                        <span className="student-quiz-tag student-quiz-tag--open">
                            <span className="student-live-dot" />
                            Đang mở
                        </span>
                    )}
                    {isAfterClose && (
                        <span className="student-quiz-tag student-quiz-tag--closed">
                            Đã đóng
                        </span>
                    )}
                </div>

                <div className="student-quiz-card__heading">
                    <h3 className="quiz-card-title">{quiz.title}</h3>
                    <span className={`student-status student-status--${status}`}>{statusLabel}</span>
                </div>

                {summaryLine && (
                    <p className="quiz-card-desc">
                        {summaryLine}
                    </p>
                )}

                {isBanned && (
                    <p style={{ margin: '4px 0 6px', fontSize: 12.5, color: '#b91c1c', fontWeight: 500, overflowWrap: 'anywhere' }}>
                        Bạn bị cấm thi tại lớp học phần này{quiz.banReason ? ` (${quiz.banReason})` : ''}.
                    </p>
                )}

                <div className="quiz-card-meta">
                    {quiz.teacherName && (
                        <span className="meta-item meta-item--teacher">
                            <UserRound size={13} strokeWidth={2.2} /> GV: {quiz.teacherName}
                        </span>
                    )}
                    <span className="meta-item meta-item--questions">
                        <ListChecks size={13} strokeWidth={2.2} /> {safeNumber(quiz.questions)} câu
                    </span>
                    <span className="meta-item meta-item--time">
                        <Clock3 size={13} strokeWidth={2.2} /> {safeNumber(quiz.duration)} phút
                    </span>
                </div>
            </div>

            <div className="quiz-card-actions">
                {status === 'submitted' ? (
                    <>
                        {canRetakeNow && (
                            <button
                                type="button"
                                className="quiz-btn-primary"
                                onClick={() => onStartQuiz(quiz)}
                            >
                                {remainingAttempts !== null ? `Làm lại (còn ${remainingAttempts} lượt)` : 'Làm lại'}
                            </button>
                        )}
                        <button type="button" className="quiz-btn-secondary" onClick={goResult}>
                            Xem kết quả
                        </button>
                    </>
                ) : isBanned ? (
                    <button
                        type="button"
                        className="quiz-btn-primary is-disabled-window"
                        disabled
                        title={quiz.banReason ? `Bị cấm thi — Lý do: ${quiz.banReason}` : 'Bạn đang bị cấm thi tại lớp học phần này'}
                        style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', cursor: 'not-allowed' }}
                    >
                        Bị cấm thi
                    </button>
                ) : (
                    <button
                        type="button"
                        className={`quiz-btn-primary${isBeforeOpen || isAfterClose ? ' is-disabled-window' : ''}`}
                        onClick={() => onStartQuiz(quiz)}
                        disabled={isBeforeOpen || isAfterClose}
                        title={isBeforeOpen ? 'Chưa đến thời gian mở ca thi' : isAfterClose ? 'Bài thi đã kết thúc thời gian làm bài' : ''}
                    >
                        {isBeforeOpen ? 'Chưa đến giờ' : isAfterClose ? 'Đã đóng' : status === 'in_progress' ? 'Tiếp tục làm' : 'Vào phòng thi'}
                    </button>
                )}
            </div>
        </article>
    );
}
