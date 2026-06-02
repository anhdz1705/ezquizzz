export default function QuestionNav({ total, questions = [], current, currentIndex, answers, flagged = {}, onSelect, onNavigate }) {
    const totalItems = total || questions.length;
    const array = Array.from({ length: totalItems });
    const activeIndex = current !== undefined ? current : currentIndex;
    const navigateHandler = onSelect || onNavigate;
    const getStatus = (index) => {
        if (index === activeIndex) return 'current';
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
                {array.map((_, index) => (
                    <button
                        key={index}
                        onClick={() => navigateHandler(index)}
                        className={`relative w-full aspect-square rounded-lg flex items-center justify-center text-sm font-semibold transition-all cursor-pointer ${statusStyles[getStatus(index)]}`}
                    >
                        {index + 1}
                        {flagged[index] && (
                            <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                            </span>
                        )}
                    </button>
                ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
                    Đang làm
                </div>
                <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary-50 border border-primary-100" />
                    Đã trả lời
                </div>
                <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span className="w-2.5 h-2.5 rounded-sm bg-surface border border-border" />
                    Chưa làm
                </div>
                <div className="flex items-center gap-1.5 text-xs text-text-muted w-full mt-1">
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                    Đã đánh dấu (xem lại)
                </div>
            </div>
        </div>
    );
}
