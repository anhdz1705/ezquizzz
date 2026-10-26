import { Clock3, GraduationCap, ListChecks, School, UserRound } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';

const examTypeConfig = {
    quiz: { label: 'Thường kỳ', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    midterm: { label: 'Giữa kỳ', bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
    final: { label: 'Cuối kỳ', bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
    practice: { label: 'Tự luyện', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
};

export default function MyQuizRow({ quiz, navigate, onStartQuiz }) {
    const status = quiz.participantStatus || 'joined';
    const latestAttemptId = quiz.latestAttempt?.id;
    const statusLabel = {
        joined: 'Chưa làm',
        in_progress: 'Đang làm',
        submitted: 'Đã nộp',
    }[status] || 'Đã tham gia';

    const examType = examTypeConfig[quiz.examType] || examTypeConfig.quiz;
    const isBeforeOpen = quiz.openTime ? new Date() < new Date(quiz.openTime) : false;
    const isAfterClose = quiz.closeTime ? new Date() > new Date(quiz.closeTime) : false;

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
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    {quiz.classCode && (
                        <span
                            title={quiz.className || ''}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                background: '#e0e7ff',
                                color: '#4338ca',
                                border: '1px solid #c7d2fe',
                            }}
                        >
                            <School size={12} /> {quiz.classCode}
                        </span>
                    )}
                    <span
                        style={{
                            padding: '2px 8px',
                            borderRadius: '6px',
                            fontSize: '0.73rem',
                            fontWeight: 600,
                            background: examType.bg,
                            color: examType.color,
                            border: `1px solid ${examType.border}`,
                        }}
                        title={quiz.componentName ? `Thành phần đánh giá: ${quiz.componentName}` : undefined}
                    >
                        {quiz.componentName || examType.label}
                    </span>
                    {isBeforeOpen && (
                        <span
                            style={{
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                background: '#fef3c7',
                                color: '#b45309',
                                border: '1px solid #fde68a',
                            }}
                        >
                            Mở lúc: {new Date(quiz.openTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                        </span>
                    )}
                    {!isBeforeOpen && !isAfterClose && quiz.openTime && (
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: '#ecfdf5',
                                color: '#047857',
                                border: '1px solid #a7f3d0',
                            }}
                        >
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                            Đang mở ca thi
                        </span>
                    )}
                    {isAfterClose && (
                        <span
                            style={{
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                background: '#f1f5f9',
                                color: '#64748b',
                                border: '1px solid #e2e8f0',
                            }}
                        >
                            Đã đóng
                        </span>
                    )}
                </div>

                <div className="student-quiz-card__heading">
                    <h3 className="quiz-card-title">{quiz.title}</h3>
                    <span className={`student-status student-status--${status}`}>{statusLabel}</span>
                </div>
                
                <p className="quiz-card-desc">
                    {quiz.description || 'Bài kiểm tra do giảng viên giao qua mã hoặc lớp học phần.'}
                </p>
                
                <div className="quiz-card-meta">
                    <span className="meta-item meta-item--teacher">
                        <UserRound size={14} strokeWidth={2.5} /> {quiz.teacherName || 'Giảng viên'}
                    </span>
                    <span className="meta-item meta-item--questions">
                        <ListChecks size={14} strokeWidth={2.5} /> {safeNumber(quiz.questions)} câu
                    </span>
                    <span className="meta-item meta-item--time">
                        <Clock3 size={14} strokeWidth={2.5} /> {safeNumber(quiz.duration)} phút
                    </span>
                </div>
            </div>

            <div className="quiz-card-actions">
                {status === 'submitted' ? (
                    <button type="button" className="quiz-btn-secondary" onClick={goResult}>
                        Xem kết quả
                    </button>
                ) : (
                    <button
                        type="button"
                        className="quiz-btn-primary"
                        onClick={() => onStartQuiz(quiz)}
                        disabled={isBeforeOpen || isAfterClose}
                        title={isBeforeOpen ? 'Chưa đến thời gian mở ca thi' : isAfterClose ? 'Bài thi đã kết thúc thời gian làm bài' : ''}
                        style={isBeforeOpen || isAfterClose ? { opacity: 0.6, cursor: 'not-allowed', background: '#94a3b8' } : {}}
                    >
                        {isBeforeOpen ? 'Chưa mở' : isAfterClose ? 'Đã đóng' : status === 'in_progress' ? 'Tiếp tục' : 'Vào bài'}
                    </button>
                )}
            </div>
        </article>
    );
}
