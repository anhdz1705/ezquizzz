import { Clock3, ListChecks, UserRound } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';

export default function MyQuizRow({ quiz, navigate, onStartQuiz }) {
    const status = quiz.participantStatus || 'joined';
    const latestAttemptId = quiz.latestAttempt?.id;

    const goResult = () => {
        if (latestAttemptId) {
            navigate(`/quiz/${quiz.id}/result`, { state: { attemptId: latestAttemptId } });
            return;
        }
        navigate('/dashboard?tab=history');
    };

    return (
        <article className="student-quiz-card">
            <div className="quiz-card-content">
                <h3 className="quiz-card-title">{quiz.title}</h3>
                
                <p className="quiz-card-desc">
                    {quiz.description || 'Bài kiểm tra do giảng viên giao qua mã hoặc link tham gia.'}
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
                    <button type="button" className="quiz-btn-primary" onClick={() => onStartQuiz(quiz)}>
                        {status === 'in_progress' ? 'Tiếp tục' : 'Vào bài'}
                    </button>
                )}
            </div>
        </article>
    );
}
