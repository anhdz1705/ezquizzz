import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { startQuiz, submitQuiz, saveAnswer } from '../../services/studentDashboardService';
import Timer from '../../components/Timer';
import QuestionNav from '../../components/QuestionNav';

export default function QuizPlayPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [attemptId, setAttemptId] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [duration, setDuration] = useState(30);
    const [current, setCurrent] = useState(0);
    const [answers, setAnswers] = useState({}); // { questionIndex: optionId }
    const [flagged, setFlagged] = useState({});
    const [showConfirm, setShowConfirm] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const saveTimeoutRef = useRef({});

    // Load quiz questions from API
    useEffect(() => {
        setLoading(true);
        startQuiz(id)
            .then(res => {
                setAttemptId(res.attemptId);
                setQuestions(res.questions || []);
                setDuration(res.duration || 30);

                // Restore saved answers if resuming
                if (res.savedAnswers?.length > 0) {
                    const restoredAnswers = {};
                    const restoredFlags = {};
                    res.questions.forEach((q, idx) => {
                        const saved = res.savedAnswers.find(a => a.questionId === q.id);
                        if (saved) {
                            if (saved.selectedOptionId) restoredAnswers[idx] = saved.selectedOptionId;
                            if (saved.isFlagged) restoredFlags[idx] = true;
                        }
                    });
                    setAnswers(restoredAnswers);
                    setFlagged(restoredFlags);
                }
            })
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, [id]);

    // Auto-save answer to server (debounced)
    const autoSave = useCallback((questionIndex, optionId, isFlagged) => {
        if (!attemptId || !questions[questionIndex]) return;

        // Clear previous timeout for this question
        if (saveTimeoutRef.current[questionIndex]) {
            clearTimeout(saveTimeoutRef.current[questionIndex]);
        }

        saveTimeoutRef.current[questionIndex] = setTimeout(() => {
            saveAnswer({
                attemptId,
                questionId: questions[questionIndex].id,
                selectedOptionId: optionId || null,
                isFlagged: !!isFlagged,
            }).catch(() => {}); // silently fail
        }, 500);
    }, [attemptId, questions]);

    const handleSelect = (optionId) => {
        setAnswers(prev => {
            const next = { ...prev, [current]: optionId };
            autoSave(current, optionId, flagged[current]);
            return next;
        });
    };

    const toggleFlag = () => {
        setFlagged(prev => {
            const next = { ...prev, [current]: !prev[current] };
            autoSave(current, answers[current], !prev[current]);
            return next;
        });
    };

    const handleSubmit = useCallback(async () => {
        if (submitting) return;
        setSubmitting(true);

        try {
            // Build answers array: [{ questionId, selectedOptionId }]
            const answerPayload = questions.map((q, idx) => ({
                questionId: q.id,
                selectedOptionId: answers[idx] || null,
            }));

            const result = await submitQuiz(id, attemptId, answerPayload);

            // Navigate to result page with attempt data
            navigate(`/quiz/${id}/result`, {
                state: {
                    attemptId: result.attemptId,
                    score: result.score,
                    correctAnswers: result.correctAnswers,
                    totalQuestions: result.totalQuestions,
                    timeTakenSeconds: result.timeTakenSeconds,
                    result: result.result,
                    passingScore: result.passingScore,
                },
            });
        } catch (err) {
            alert(err.message || 'Lỗi khi nộp bài. Vui lòng thử lại.');
            setSubmitting(false);
        }
    }, [submitting, questions, answers, id, attemptId, navigate]);

    // Loading state
    if (loading) {
        return (
            <div className="min-h-[calc(100vh-72px)] w-full flex items-center justify-center" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
                <div className="text-center">
                    <div className="text-4xl mb-3 animate-pulse">📝</div>
                    <p className="text-text-muted font-medium">Đang tải câu hỏi...</p>
                </div>
            </div>
        );
    }

    if (error || questions.length === 0) {
        return (
            <div className="min-h-[calc(100vh-72px)] w-full flex items-center justify-center" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
                <div className="text-center">
                    <div className="text-4xl mb-3">😞</div>
                    <p className="text-text-muted mb-4">{error || 'Bài thi chưa có câu hỏi nào.'}</p>
                    <Link to="/dashboard" className="btn-gradient text-sm">Quay lại</Link>
                </div>
            </div>
        );
    }

    const answered = Object.keys(answers).length;
    const progress = Math.round((answered / questions.length) * 100);
    const currentQuestion = questions[current];

    return (
        <div className="min-h-[calc(100vh-72px)] w-full flex flex-col" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            {/* Progress bar */}
            <div className="h-1 bg-border shrink-0 w-full">
                <div className="h-full bg-gradient-main transition-all duration-300 rounded-r-full" style={{ width: `${progress}%` }} />
            </div>

            <div className="flex-1 w-full py-6">
                <div className="max-w-5xl mx-auto px-4 sm:px-6">
                    {/* Top bar */}
                    <div className="flex items-center justify-between mb-6">
                        <div className="text-sm text-text-muted">
                            Câu <span className="font-bold text-text-heading">{current + 1}</span>/{questions.length}
                        </div>
                        <Timer duration={duration} onTimeUp={handleSubmit} />
                        <div className="text-sm text-text-muted">
                            Đã làm: <span className="font-bold text-text-heading">{answered}</span>/{questions.length}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_180px] gap-5 items-start">
                        {/* Main */}
                        <div className="card-flat p-6 sm:p-8">
                            <div className="mb-6">
                                <div className="flex justify-between items-start mb-2">
                                    <span className="inline-block text-xs font-semibold text-gradient">Câu hỏi {current + 1}</span>
                                    <div className="flex gap-2">
                                        <button onClick={toggleFlag} className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded cursor-pointer transition-colors ${flagged[current] ? 'text-red-600 bg-red-50' : 'text-slate-500 hover:bg-slate-100'}`}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill={flagged[current] ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>
                                            {flagged[current] ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                                        </button>
                                    </div>
                                </div>
                                <h2 className="text-lg font-semibold text-text-heading">{currentQuestion.content}</h2>
                            </div>

                            <div className="space-y-3 mb-8">
                                {(currentQuestion.options || []).map((option) => (
                                    <button key={option.id} onClick={() => handleSelect(option.id)}
                                        className={`option-btn ${answers[current] === option.id ? 'option-selected' : ''}`}>
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 ${answers[current] === option.id ? 'bg-gradient-main text-white' : 'bg-surface-secondary text-text-muted border border-border'}`}>
                                            {String.fromCharCode(65 + (currentQuestion.options || []).indexOf(option))}
                                        </div>
                                        <span className="text-sm font-medium text-text-heading">{option.option_text}</span>
                                    </button>
                                ))}
                            </div>

                            {/* Navigation */}
                            <div className="flex justify-between items-center">
                                <button onClick={() => setCurrent(Math.max(0, current - 1))} disabled={current === 0} className="btn-secondary text-sm disabled:opacity-30 cursor-pointer">
                                    ⬅ Trước
                                </button>
                                {current < questions.length - 1 ? (
                                    <button onClick={() => setCurrent(current + 1)} className="btn-primary text-sm cursor-pointer">
                                        Tiếp theo ➡
                                    </button>
                                ) : (
                                    <button onClick={() => setShowConfirm(true)} className="btn-gradient text-sm cursor-pointer">
                                        Nộp bài ✓
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Question Nav */}
                        <div className="hidden lg:block">
                            <QuestionNav total={questions.length} current={current} answers={answers} flagged={flagged} onSelect={setCurrent} />
                        </div>
                    </div>
                </div>

                {/* Confirm Modal */}
                {showConfirm && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
                        <div className="card-flat p-8 max-w-sm w-full text-center animate-scale-in">
                            <div className="text-4xl mb-3">📋</div>
                            <h3 className="text-lg font-bold text-text-heading mb-2">Xác nhận nộp bài?</h3>
                            <p className="text-sm text-text-muted mb-1">Đã làm: {answered}/{questions.length} câu</p>
                            {answered < questions.length && (
                                <p className="text-xs text-warning font-medium mb-4">⚠️ Bạn còn {questions.length - answered} câu chưa trả lời</p>
                            )}
                            {Object.values(flagged).some(v => v) && (
                                <p className="text-xs text-red-500 font-medium mb-4">🚩 Bạn có {Object.values(flagged).filter(v => v).length} câu đang đánh dấu để xem lại</p>
                            )}
                            <div className="flex gap-3 mt-6">
                                <button onClick={() => setShowConfirm(false)} className="btn-secondary flex-1 text-sm cursor-pointer">Hủy</button>
                                <button onClick={handleSubmit} disabled={submitting} className="btn-gradient flex-1 text-sm cursor-pointer disabled:opacity-50">
                                    {submitting ? 'Đang nộp...' : 'Nộp bài'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
