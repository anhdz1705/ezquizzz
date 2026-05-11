import { useParams, useLocation, Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { reviewAttempt } from '../../services/studentDashboardService';

export default function ReviewPage() {
    const { id } = useParams();
    const location = useLocation();
    const attemptId = location.state?.attemptId;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [reviewData, setReviewData] = useState(null);

    useEffect(() => {
        if (!attemptId) {
            setError('Không có mã lượt thi để xem lại.');
            setLoading(false);
            return;
        }

        reviewAttempt(attemptId)
            .then(res => setReviewData(res))
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, [attemptId]);

    if (loading) {
        return (
            <div className="min-h-[calc(100vh-72px)] w-full flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-3 animate-pulse">⏳</div>
                    <p className="text-text-muted">Đang tải chi tiết bài làm...</p>
                </div>
            </div>
        );
    }

    if (error || !reviewData) {
        return (
            <div className="min-h-[calc(100vh-72px)] w-full flex items-center justify-center">
                <div className="text-center">
                    <div className="text-5xl mb-3">😞</div>
                    <p className="text-text-muted mb-4">{error || 'Không thể tải dữ liệu xem lại'}</p>
                    <Link to="/dashboard" className="btn-gradient text-sm">Quay lại</Link>
                </div>
            </div>
        );
    }

    const { attempt, questions } = reviewData;

    return (
        <div className="min-h-[calc(100vh-72px)] w-full" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6 animate-fade-in w-full">
                    <div>
                        <h1 className="text-xl font-bold text-text-heading">Xem lại đáp án</h1>
                        <p className="text-sm text-text-muted mt-0.5">
                            Kết quả: <span className="text-gradient font-bold">{attempt.score}%</span> 
                            ({attempt.correctAnswers}/{attempt.totalQuestions} câu)
                        </p>
                    </div>
                    <Link to={`/quiz/${id}/result`} state={{ attemptId }} className="btn-secondary text-sm">⬅ Quay lại</Link>
                </div>

                {/* Questions */}
                <div className="space-y-4 w-full">
                    {questions.map((q, i) => {
                        const userAnswerId = q.selected_option_id;
                        const isCorrect = !!q.studentIsCorrect;
                        // Determine if the question was left blank
                        const isBlank = userAnswerId == null;

                        return (
                            <div key={q.id} className="card-flat overflow-hidden animate-fade-in w-full" style={{ animationDelay: `${Math.min(i * 0.05, 0.5)}s` }}>
                                <div className={`px-5 py-3 flex items-center gap-3 ${isBlank ? 'bg-slate-100' : isCorrect ? 'bg-emerald-50' : 'bg-red-50'}`}>
                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold ${isBlank ? 'bg-slate-400' : isCorrect ? 'bg-success' : 'bg-danger'}`}>
                                        {isBlank ? '?' : isCorrect ? '✓' : '✗'}
                                    </div>
                                    <span className="text-sm font-semibold text-text-heading">Câu {i + 1}</span>
                                    <span className={`ml-auto text-xs font-medium ${isBlank ? 'text-slate-500' : isCorrect ? 'text-success' : 'text-danger'}`}>
                                        {isBlank ? 'Chưa trả lời' : isCorrect ? 'Đúng' : 'Sai'}
                                    </span>
                                </div>

                                <div className="p-5">
                                    <p className="text-sm font-medium text-text-heading mb-4">{q.content}</p>
                                    <div className="space-y-2">
                                        {(q.options || []).map((option, j) => {
                                            const isSelected = option.id === userAnswerId;
                                            const isOptionCorrect = !!option.is_correct;
                                            
                                            let cls = 'option-btn py-3';
                                            if (isOptionCorrect) cls += ' option-correct';
                                            else if (isSelected && !isOptionCorrect) cls += ' option-incorrect';

                                            return (
                                                <div key={option.id} className={cls} style={{ cursor: 'default' }}>
                                                    <div className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold ${isOptionCorrect ? 'bg-success text-white' : isSelected && !isOptionCorrect ? 'bg-danger text-white' : 'bg-surface-secondary text-text-muted'}`}>
                                                        {String.fromCharCode(65 + j)}
                                                    </div>
                                                    <span className="text-sm text-text-heading flex-1">{option.option_text}</span>
                                                    {isOptionCorrect && <span className="ml-auto text-xs text-success font-medium">✓ Đáp án đúng</span>}
                                                    {isSelected && !isOptionCorrect && <span className="ml-auto text-xs text-danger font-medium">✗ Bạn chọn</span>}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {q.explanation && (
                                        <div className="mt-4 p-3 bg-primary-50 rounded-lg border border-primary-100">
                                            <span className="text-xs font-semibold text-primary">💡 Giải thích:</span>
                                            <p className="text-xs text-text-body mt-0.5">{q.explanation}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
