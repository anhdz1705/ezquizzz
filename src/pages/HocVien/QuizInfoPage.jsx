import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    BarChart3,
    BookOpen,
    CheckCircle2,
    ChevronRight,
    Clock3,
    FileText,
    History,
    Loader2,
    Play,
    RotateCcw,
    Target,
    Trophy,
    XCircle,
} from 'lucide-react';
import { getQuizInfo } from '../../services/studentDashboardService';
import './QuizInfoPage.css';

const difficultyLabel = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };
const statusLabel = {
    new: 'Mới',
    todo: 'Chưa làm',
    in_progress: 'Đang làm dở',
    completed: 'Đã hoàn thành',
};

function getAttemptLimitText(quiz) {
    const maxAttempts = Number(quiz?.settings?.maxAttempts || 0);
    if (!maxAttempts) return 'Không giới hạn';
    return `${quiz.studentAttempts || 0}/${maxAttempts} lượt`;
}

function getRemainingText(quiz) {
    const maxAttempts = Number(quiz?.settings?.maxAttempts || 0);
    if (!maxAttempts) return 'Không giới hạn';
    return `${Math.max(Number(quiz.remainingAttempts || 0), 0)} lượt`;
}

function buildPrimaryAction(quiz, latestAttempt, navigate, quizId) {
    if (quiz?.inProgressAttemptId) {
        return {
            label: 'Tiếp tục làm bài',
            icon: Play,
            onClick: () => navigate(`/quiz/${quizId}/play`),
        };
    }

    if (quiz?.personalStatus === 'completed') {
        if (quiz.canAttempt) {
            return {
                label: 'Làm lại',
                icon: RotateCcw,
                onClick: () => navigate(`/quiz/${quizId}/play`),
            };
        }

        if (latestAttempt) {
            return {
                label: 'Xem kết quả',
                icon: BarChart3,
                onClick: () => navigate(`/quiz/${quizId}/result`, { state: { attemptId: latestAttempt.attemptId } }),
            };
        }
    }

    if (!quiz?.canAttempt) {
        return {
            label: 'Đã hết lượt thi',
            icon: XCircle,
            disabled: true,
        };
    }

    return {
        label: quiz?.personalStatus === 'new' ? 'Bắt đầu bài mới' : 'Bắt đầu làm bài',
        icon: Play,
        onClick: () => navigate(`/quiz/${quizId}/play`),
    };
}

function StateView({ type, message }) {
    const Icon = type === 'loading' ? Loader2 : AlertTriangle;
    return (
        <main className="quiz-info-shell quiz-info-shell--center">
            <div className="quiz-info-state-card">
                <Icon className={type === 'loading' ? 'quiz-info-spin' : ''} size={34} />
                <h1>{type === 'loading' ? 'Đang tải bài thi' : 'Không thể tải bài thi'}</h1>
                <p>{message}</p>
                {type !== 'loading' && <Link to="/dashboard">Quay lại dashboard</Link>}
            </div>
        </main>
    );
}

export default function QuizInfoPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [quiz, setQuiz] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let ignore = false;
        setLoading(true);
        setError('');

        getQuizInfo(id)
            .then((res) => {
                if (!ignore) setQuiz(res.data);
            })
            .catch((err) => {
                if (!ignore) setError(err.message);
            })
            .finally(() => {
                if (!ignore) setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [id]);

    const attempts = quiz?.attemptHistory || [];
    const latestAttempt = attempts[0] || null;
    const primaryAction = useMemo(() => buildPrimaryAction(quiz, latestAttempt, navigate, id), [id, latestAttempt, navigate, quiz]);
    const PrimaryIcon = primaryAction.icon;
    const personalStatus = quiz?.personalStatus || (quiz?.inProgressAttemptId ? 'in_progress' : attempts.length ? 'completed' : 'todo');
    const progress = Number(quiz?.progress || 0);

    if (loading) {
        return <StateView type="loading" message="Hệ thống đang lấy thông tin, trạng thái cá nhân và lịch sử làm bài." />;
    }

    if (error || !quiz) {
        return <StateView type="error" message={error || 'Không tìm thấy bài thi hoặc bài thi chưa được công khai.'} />;
    }

    const resultAction = latestAttempt
        ? () => navigate(`/quiz/${id}/result`, { state: { attemptId: latestAttempt.attemptId } })
        : null;

    const facts = [
        { icon: BookOpen, label: 'Môn', value: quiz.categoryName || 'Chưa phân loại' },
        { icon: Target, label: 'Độ khó', value: difficultyLabel[quiz.difficulty] || quiz.difficulty },
        { icon: Clock3, label: 'Thời lượng', value: `${quiz.duration} phút` },
        { icon: FileText, label: 'Số câu', value: `${quiz.question_count} câu` },
        { icon: CheckCircle2, label: 'Điểm đạt', value: `${quiz.passing_score}%` },
        { icon: Trophy, label: 'Lượt làm', value: `${Number(quiz.participants || 0).toLocaleString('vi-VN')}` },
    ];

    return (
        <main className="quiz-info-shell">
            <div className="quiz-info-page">
                <Link to="/dashboard" className="quiz-info-back">
                    <ArrowLeft size={16} />
                    Dashboard
                </Link>

                <section className="quiz-info-hero">
                    <div className="quiz-info-main">
                        <div className="quiz-info-eyebrow">
                            <span>{quiz.categoryName}</span>
                            <i className={`quiz-info-status quiz-info-status--${personalStatus}`}>
                                {quiz.personalStatusLabel || statusLabel[personalStatus]}
                            </i>
                        </div>

                        <h1>{quiz.title}</h1>
                        <p>{quiz.description || 'Bài kiểm tra trắc nghiệm giúp bạn đánh giá nhanh mức độ nắm kiến thức.'}</p>

                        <div className="quiz-info-facts">
                            {facts.map((fact) => {
                                const FactIcon = fact.icon;
                                return (
                                    <div key={fact.label}>
                                        <FactIcon size={18} />
                                        <span>{fact.label}</span>
                                        <strong>{fact.value}</strong>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <aside className="quiz-info-action-panel">
                        <div className="quiz-info-action-panel__head">
                            <div>
                                <span>Trạng thái cá nhân</span>
                                <strong>{quiz.personalStatusLabel || statusLabel[personalStatus]}</strong>
                            </div>
                            <b>{progress}%</b>
                        </div>

                        <div className="quiz-info-progress">
                            <span style={{ width: `${progress}%` }} />
                        </div>

                        <div className="quiz-info-personal-grid">
                            <div>
                                <span>Số lần làm</span>
                                <strong>{quiz.studentAttempts || 0}</strong>
                            </div>
                            <div>
                                <span>Còn lại</span>
                                <strong>{getRemainingText(quiz)}</strong>
                            </div>
                            <div>
                                <span>Điểm tốt nhất</span>
                                <strong>{quiz.bestScore ?? 0}%</strong>
                            </div>
                        </div>

                        {quiz.inProgressAttempt && (
                            <div className="quiz-info-resume-note">
                                Đã lưu {quiz.inProgressAttempt.savedAnswerCount}/{quiz.question_count} câu. Bạn có thể tiếp tục từ lượt đang làm.
                            </div>
                        )}

                        <div className="quiz-info-actions">
                            <button type="button" className="quiz-info-primary" onClick={primaryAction.onClick} disabled={primaryAction.disabled}>
                                <PrimaryIcon size={17} />
                                {primaryAction.label}
                            </button>
                            {latestAttempt && primaryAction.label !== 'Xem kết quả' && (
                                <button type="button" className="quiz-info-secondary" onClick={resultAction}>
                                    <BarChart3 size={17} />
                                    Xem kết quả
                                </button>
                            )}
                        </div>
                    </aside>
                </section>

                <section className="quiz-info-grid">
                    <div className="quiz-info-panel">
                        <div className="quiz-info-panel__head">
                            <FileText size={20} />
                            <div>
                                <h2>Thông tin bài thi</h2>
                                <p>Cấu hình hiện tại và những ràng buộc cần biết trước khi làm.</p>
                            </div>
                        </div>

                        <div className="quiz-info-rules">
                            <div><span>Giới hạn lượt</span><strong>{getAttemptLimitText(quiz)}</strong></div>
                            <div><span>Trộn câu hỏi</span><strong>{quiz.settings?.shuffleQuestions ? 'Có' : 'Không'}</strong></div>
                            <div><span>Trộn đáp án</span><strong>{quiz.settings?.shuffleOptions ? 'Có' : 'Không'}</strong></div>
                            <div><span>Hiển thị giải thích</span><strong>{quiz.settings?.showExplanation ? 'Có' : 'Không'}</strong></div>
                        </div>
                    </div>

                    <div className="quiz-info-panel quiz-info-history">
                        <div className="quiz-info-panel__head">
                            <History size={20} />
                            <div>
                                <h2>Lịch sử làm bài</h2>
                                <p>{attempts.length ? `${attempts.length} lượt đã nộp` : 'Chưa có lượt làm hoàn thành.'}</p>
                            </div>
                        </div>

                        {attempts.length ? (
                            <div className="quiz-info-attempts">
                                {attempts.map((attempt, index) => (
                                    <article key={attempt.attemptId} className="quiz-info-attempt">
                                        <div className="quiz-info-attempt__rank">{index + 1}</div>
                                        <div className="quiz-info-attempt__main">
                                            <strong>Lượt làm {attempts.length - index}</strong>
                                            <span>{attempt.submittedAt} · {attempt.duration}</span>
                                        </div>
                                        <div className={`quiz-info-attempt__result ${attempt.result === 'passed' ? 'is-pass' : 'is-fail'}`}>
                                            {attempt.result === 'passed' ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                                            <span>{attempt.statusLabel}</span>
                                        </div>
                                        <div className="quiz-info-attempt__score">
                                            <strong>{attempt.score}%</strong>
                                            <span>{attempt.correctAnswers}/{attempt.totalQuestions} câu</span>
                                        </div>
                                        <div className="quiz-info-attempt__actions">
                                            <button type="button" onClick={() => navigate(`/quiz/${id}/result`, { state: { attemptId: attempt.attemptId } })}>
                                                Kết quả
                                            </button>
                                            <button type="button" onClick={() => navigate(`/quiz/${id}/review`, { state: { attemptId: attempt.attemptId } })}>
                                                Review
                                                <ChevronRight size={14} />
                                            </button>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        ) : (
                            <div className="quiz-info-empty">
                                <BarChart3 size={26} />
                                <strong>Chưa có lịch sử</strong>
                                <span>Sau khi nộp bài, điểm số và link review từng lượt sẽ hiển thị ở đây.</span>
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </main>
    );
}
