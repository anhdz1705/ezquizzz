export default function QuestionNav({ questions, currentIndex, answers, onNavigate }) {
    const getStatus = (index) => {
        if (index === currentIndex) return 'current';
        if (answers[index] !== undefined) return 'answered';
        return 'unanswered';
    };

    const statusStyles = {
        current: 'bg-primary text-white shadow-sm',
        answered: 'bg-primary-50 text-primary border border-primary-100',
        unanswered: 'bg-surface text-text-muted border border-border hover:border-primary-100',
    };

    return (
        <div className="card-flat p-5">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">
                Câu hỏi
            </h3>
            <div className="grid grid-cols-5 gap-2">
                {questions.map((_, index) => (
                    <button
                        key={index}
                        onClick={() => onNavigate(index)}
                        className={`w-full aspect-square rounded-lg flex items-center justify-center text-sm font-semibold transition-all cursor-pointer ${statusStyles[getStatus(index)]}`}
                    >
                        {index + 1}
                    </button>
                ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
                    �?ang làm
                </div>
                <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary-50 border border-primary-100" />
                    �?ã trả lời
                </div>
                <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span className="w-2.5 h-2.5 rounded-sm bg-surface border border-border" />
                    Chưa làm
                </div>
            </div>
        </div>
    );
}

