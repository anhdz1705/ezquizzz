import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Timer from '../../components/Timer';
import QuestionNav from '../../components/QuestionNav';

const questionsData = {
    1: [
        { id: 1, question: 'Giải phương trình: 2x + 5 = 15', options: ['x = 3', 'x = 5', 'x = 7', 'x = 10'], correct: 1 },
        { id: 2, question: 'Tính: 3² + 4² = ?', options: ['7', '12', '25', '49'], correct: 2 },
        { id: 3, question: 'Số nghiệm của phương trình x² = -4?', options: ['0', '1', '2', '4'], correct: 0 },
        { id: 4, question: 'Tập nghiệm S={2} là của phương trình nào?', options: ['x+2=0', '2x-4=0', 'x²=2', '3x=2'], correct: 1 },
        { id: 5, question: 'log₂(8) = ?', options: ['2', '3', '4', '8'], correct: 1 },
        { id: 6, question: '�?ạo hàm f(x) = x³ là?', options: ['x²', '2x²', '3x²', '3x'], correct: 2 },
        { id: 7, question: '∫2x dx = ?', options: ['x²+C', '2x²+C', 'x+C', '2+C'], correct: 0 },
        { id: 8, question: 'sin(π/2) = ?', options: ['0', '1', '-1', '1/2'], correct: 1 },
        { id: 9, question: 'Tổ hợp C(5,2) = ?', options: ['5', '10', '15', '20'], correct: 1 },
        { id: 10, question: 'Số phức z=3+4i, |z|=?', options: ['3', '4', '5', '7'], correct: 2 },
    ],
};

[2, 3, 4, 5, 6].forEach(id => { questionsData[id] = questionsData[1]; });

export default function QuizPlayPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const questions = questionsData[id] || questionsData[1];
    const quizDuration = { 1: 30, 2: 25, 3: 20, 4: 35, 5: 20, 6: 30 }[id] || 30;

    const [current, setCurrent] = useState(0);
    const [answers, setAnswers] = useState({});
    const [showConfirm, setShowConfirm] = useState(false);

    const handleSelect = (optionIndex) => {
        setAnswers(prev => ({ ...prev, [current]: optionIndex }));
    };

    const handleSubmit = useCallback(() => {
        const score = questions.reduce((acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0), 0);
        navigate(`/quiz/${id}/result`, { state: { score, total: questions.length, answers, questions } });
    }, [answers, questions, id, navigate]);

    const answered = Object.keys(answers).length;
    const progress = Math.round((answered / questions.length) * 100);

    return (
        <div className="min-h-[calc(100vh-72px)]" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            {/* Progress bar */}
            <div className="h-1 bg-border">
                <div className="h-full bg-gradient-main transition-all duration-300 rounded-r-full" style={{ width: `${progress}%` }} />
            </div>

            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
                {/* Top bar */}
                <div className="flex items-center justify-between mb-6">
                    <div className="text-sm text-text-muted">
                        Câu <span className="font-bold text-text-heading">{current + 1}</span>/{questions.length}
                    </div>
                    <Timer duration={quizDuration} onTimeUp={handleSubmit} />
                    <div className="text-sm text-text-muted">
                        �?ã làm: <span className="font-bold text-text-heading">{answered}</span>/{questions.length}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_180px] gap-5">
                    {/* Main */}
                    <div className="card-flat p-6 sm:p-8">
                        <div className="mb-6">
                            <span className="inline-block text-xs font-semibold text-gradient mb-2">Câu hỏi {current + 1}</span>
                            <h2 className="text-lg font-semibold text-text-heading">{questions[current].question}</h2>
                        </div>

                        <div className="space-y-3 mb-8">
                            {questions[current].options.map((option, i) => (
                                <button key={i} onClick={() => handleSelect(i)}
                                    className={`option-btn ${answers[current] === i ? 'option-selected' : ''}`}>
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 ${answers[current] === i ? 'bg-gradient-main text-white' : 'bg-surface-secondary text-text-muted border border-border'}`}>
                                        {String.fromCharCode(65 + i)}
                                    </div>
                                    <span className="text-sm font-medium text-text-heading">{option}</span>
                                </button>
                            ))}
                        </div>

                        {/* Navigation */}
                        <div className="flex justify-between items-center">
                            <button onClick={() => setCurrent(Math.max(0, current - 1))} disabled={current === 0} className="btn-secondary text-sm disabled:opacity-30 cursor-pointer">
                                �? Trước
                            </button>
                            {current < questions.length - 1 ? (
                                <button onClick={() => setCurrent(current + 1)} className="btn-primary text-sm cursor-pointer">
                                    Tiếp theo →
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
                        <QuestionNav total={questions.length} current={current} answers={answers} onSelect={setCurrent} />
                    </div>
                </div>
            </div>

            {/* Confirm Modal */}
            {showConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
                    <div className="card-flat p-8 max-w-sm w-full text-center animate-scale-in">
                        <div className="text-4xl mb-3">�?</div>
                        <h3 className="text-lg font-bold text-text-heading mb-2">Xác nhận nộp bài?</h3>
                        <p className="text-sm text-text-muted mb-1">�?ã làm: {answered}/{questions.length} câu</p>
                        {answered < questions.length && (
                            <p className="text-xs text-warning font-medium mb-4">⚠�? Bạn còn {questions.length - answered} câu chưa trả lời</p>
                        )}
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setShowConfirm(false)} className="btn-secondary flex-1 text-sm cursor-pointer">Hủy</button>
                            <button onClick={handleSubmit} className="btn-gradient flex-1 text-sm cursor-pointer">Nộp bài</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


