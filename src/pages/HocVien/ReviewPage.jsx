import { useParams, useLocation, Link } from 'react-router-dom';

export default function ReviewPage() {
    const { id } = useParams();
    const location = useLocation();
    const { answers = {}, questions = [] } = location.state || {};

    if (!location.state || questions.length === 0) {
        return (
            <div className="min-h-[calc(100vh-72px)] w-full flex items-center justify-center">
                <div className="text-center">
                    <p className="text-text-muted mb-4">Không có dữ liệu để xem lại</p>
                    <Link to="/dashboard" className="btn-gradient text-sm">Quay lại</Link>
                </div>
            </div>
        );
    }

    const score = questions.reduce((acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0), 0);

    const explanations = [
        '2x + 5 = 15 → 2x = 10 → x = 5',
        '3² + 4² = 9 + 16 = 25',
        'x² = -4 không có nghiệm thực vì bình phương luôn ≥ 0',
        '2x - 4 = 0 → x = 2',
        'log₂(8) = log₂(2³) = 3',
        "f'(x) = 3x² theo công thức đạo hàm lũy thừa",
        '∫2x dx = x² + C theo công thức tích phân',
        'sin(π/2) = sin(90°) = 1',
        'C(5,2) = 5!/(2!×3!) = 10',
        '|z| = √(3² + 4²) = √25 = 5',
    ];

    return (
        <div className="min-h-[calc(100vh-72px)] w-full" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-6 animate-fade-in w-full">
                    <div>
                        <h1 className="text-xl font-bold text-text-heading">Xem lại đáp án</h1>
                        <p className="text-sm text-text-muted mt-0.5">Kết quả: <span className="text-gradient font-bold">{score}/{questions.length}</span> câu đúng</p>
                    </div>
                    <Link to="/dashboard" className="btn-secondary text-sm">⬅ Quay lại</Link>
                </div>

                {/* Questions */}
                <div className="space-y-4 w-full">
                    {questions.map((q, i) => {
                        const userAnswer = answers[i];
                        const isCorrect = userAnswer === q.correct;

                        return (
                            <div key={i} className="card-flat overflow-hidden animate-fade-in w-full" style={{ animationDelay: `${i * 0.05}s` }}>
                                <div className={`px-5 py-3 flex items-center gap-3 ${isCorrect ? 'bg-emerald-50' : 'bg-red-50'}`}>
                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold ${isCorrect ? 'bg-success' : 'bg-danger'}`}>
                                        {isCorrect ? '✓' : '✗'}
                                    </div>
                                    <span className="text-sm font-semibold text-text-heading">Câu {i + 1}</span>
                                    <span className={`ml-auto text-xs font-medium ${isCorrect ? 'text-success' : 'text-danger'}`}>
                                        {isCorrect ? 'Đúng' : 'Sai'}
                                    </span>
                                </div>

                                <div className="p-5">
                                    <p className="text-sm font-medium text-text-heading mb-4">{q.question}</p>
                                    <div className="space-y-2">
                                        {q.options.map((option, j) => {
                                            let cls = 'option-btn py-3';
                                            if (j === q.correct) cls += ' option-correct';
                                            else if (j === userAnswer && !isCorrect) cls += ' option-incorrect';

                                            return (
                                                <div key={j} className={cls} style={{ cursor: 'default' }}>
                                                    <div className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold ${j === q.correct ? 'bg-success text-white' : j === userAnswer && !isCorrect ? 'bg-danger text-white' : 'bg-surface-secondary text-text-muted'}`}>
                                                        {String.fromCharCode(65 + j)}
                                                    </div>
                                                    <span className="text-sm text-text-heading flex-1">{option}</span>
                                                    {j === q.correct && <span className="ml-auto text-xs text-success font-medium">✓ Đáp án đúng</span>}
                                                    {j === userAnswer && !isCorrect && <span className="ml-auto text-xs text-danger font-medium">✗ Bạn chọn</span>}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {explanations[i] && (
                                        <div className="mt-3 p-3 bg-primary-50 rounded-lg border border-primary-100">
                                            <span className="text-xs font-semibold text-primary">💡 Giải thích:</span>
                                            <p className="text-xs text-text-body mt-0.5">{explanations[i]}</p>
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
