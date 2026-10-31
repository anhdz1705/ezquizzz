import { Clock3, ListChecks, Maximize2, RotateCcw, School, ShieldCheck, UserRound } from 'lucide-react';
import { formatScore10WithMax, safeNumber } from '@/features/student/shared/lib/utils';

const examTypeConfig = {
    quiz: { label: 'Kiểm tra thường xuyên', tone: 'quiz' },
    midterm: { label: 'Thi giữa kỳ', tone: 'midterm' },
    final: { label: 'Thi cuối kỳ', tone: 'final' },
    practice: { label: 'Tự luyện lớp', tone: 'practice' },
};

export default function MyQuizRow({ quiz, navigate, onStartQuiz }) {
    const status = quiz.participantStatus || 'joined';
    const latestAttemptId = quiz.latestAttempt?.id;
    const statusLabel = {
        joined: 'Chưa làm',
        in_progress: 'Đang làm',
        submitted: 'Đã nộp',
    }[status] || 'Đã ghi danh';

    const examType = examTypeConfig[quiz.examType] || examTypeConfig.quiz;
    const isBeforeOpen = quiz.openTime ? new Date() < new Date(quiz.openTime) : false;
    const isAfterClose = quiz.closeTime ? new Date() > new Date(quiz.closeTime) : false;

    const maxAttempts = safeNumber(quiz.maxAttempts, 0);
    const completedCount = safeNumber(quiz.completedAttemptCount, status === 'submitted' ? 1 : 0);
    const isPractice = quiz.examType === 'practice';
    const canRetake = status === 'submitted'
        && !isBeforeOpen
        && !isAfterClose
        && (isPractice || (maxAttempts > 1 && completedCount < maxAttempts));

    const canShowScore = status === 'submitted'
        && quiz.latestAttempt?.score !== null
        && quiz.latestAttempt?.score !== undefined
        && (quiz.showResultAfter !== 'after_close' || isAfterClose);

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
                        <span className="clo-code-pill" title={quiz.courseName || ''}>
                            {quiz.courseCode}
                        </span>
                    )}
                    {quiz.classCode && (
                        <span className="student-quiz-tag student-quiz-tag--class" title={quiz.className || ''}>
                            <School size={12} /> {quiz.classCode}
                        </span>
                    )}
                    <span
                        className={`student-quiz-tag student-quiz-tag--${examType.tone}`}
                        title={quiz.componentName ? `Thành phần đánh giá: ${quiz.componentName}` : undefined}
                    >
                        {quiz.componentName || examType.label}
                    </span>

                    {isBeforeOpen && (
                        <span className="student-quiz-tag student-quiz-tag--upcoming">
                            Mở lúc: {new Date(quiz.openTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                        </span>
                    )}
                    {!isBeforeOpen && !isAfterClose && quiz.openTime && (
                        <span className="student-quiz-tag student-quiz-tag--open">
                            <span className="student-live-dot" />
                            Đang mở ca thi
                        </span>
                    )}
                    {isAfterClose && (
                        <span className="student-quiz-tag student-quiz-tag--closed">
                            Đã đóng
                        </span>
                    )}

                    {Boolean(quiz.antiCheatEnabled) && (
                        <span className="student-quiz-tag student-quiz-tag--security" title="Ca thi có bật giám sát chống gian lận">
                            <ShieldCheck size={12} /> Giám sát thi
                        </span>
                    )}
                    {Boolean(quiz.fullscreenMode) && (
                        <span className="student-quiz-tag student-quiz-tag--security" title="Yêu cầu chế độ toàn màn hình khi làm bài">
                            <Maximize2 size={11} /> Toàn màn hình
                        </span>
                    )}
                </div>

                <div className="student-quiz-card__heading">
                    <h3 className="quiz-card-title">{quiz.title}</h3>
                    <span className={`student-status student-status--${status}`}>{statusLabel}</span>
                    {canShowScore && (
                        <span className="student-quiz-score-pill">
                            Điểm gần nhất: {formatScore10WithMax(quiz.latestAttempt.score)}
                        </span>
                    )}
                </div>

                <p className="quiz-card-desc">
                    {quiz.description || (quiz.courseName
                        ? `Học phần ${quiz.courseName} — phân phối theo danh sách lớp học phần.`
                        : 'Bài kiểm tra do giảng viên phân phối cho sinh viên lớp học phần.')}
                </p>

                <div className="quiz-card-meta">
                    <span className="meta-item meta-item--teacher">
                        <UserRound size={14} strokeWidth={2.5} /> GV: {quiz.teacherName || 'Giảng viên phụ trách'}
                    </span>
                    <span className="meta-item meta-item--questions">
                        <ListChecks size={14} strokeWidth={2.5} /> {safeNumber(quiz.questions)} câu
                    </span>
                    <span className="meta-item meta-item--time">
                        <Clock3 size={14} strokeWidth={2.5} /> {safeNumber(quiz.duration)} phút
                    </span>
                    {maxAttempts > 1 && (
                        <span className="meta-item">
                            Lượt làm: {completedCount}/{maxAttempts}
                        </span>
                    )}
                </div>
            </div>

            <div className="quiz-card-actions">
                {status === 'submitted' ? (
                    <>
                        <button type="button" className="quiz-btn-secondary" onClick={goResult}>
                            Xem kết quả
                        </button>
                        {canRetake && (
                            <button type="button" className="quiz-btn-primary" onClick={() => onStartQuiz(quiz)}>
                                <RotateCcw size={13} />
                                {isPractice ? 'Luyện lại' : 'Làm lại'}
                            </button>
                        )}
                    </>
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
