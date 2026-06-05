import { Link } from 'react-router-dom';

const difficultyConfig = {
    'Dễ': 'bg-emerald-50 text-emerald-600',
    'Trung bình': 'bg-amber-50 text-amber-600',
    'Khó': 'bg-red-50 text-red-600',
};

export default function QuizCard({ quiz, delay = 0 }) {
    return (
        <div className="card p-5 animate-fade-in" style={{ animationDelay: `${delay}s` }}>
            <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-surface-secondary border border-border flex items-center justify-center text-xl">
                    {quiz.icon}
                </div>
                <span className={`badge ${difficultyConfig[quiz.difficulty] || 'bg-slate-50 text-slate-600'}`}>
                    {quiz.difficulty}
                </span>
            </div>
            <h3 className="text-base font-semibold text-text-heading mb-1.5">{quiz.title}</h3>
            <p className="text-xs text-text-muted leading-relaxed mb-4 line-clamp-2">{quiz.description}</p>

            <div className="flex items-center gap-3 text-xs text-text-muted mb-3">
                <span className="flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {quiz.duration} phút
                </span>
                <span className="flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {quiz.questions} câu
                </span>
                <span className="flex items-center gap-1">
                    <svg className="w-3.5 h-3.5 text-yellow-400" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                    {quiz.rating}
                </span>
            </div>

            <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted">�?ạt: {quiz.passRate}%</span>
                <Link to={`/quiz/${quiz.id}/play`} className="text-gradient text-sm font-semibold inline-flex items-center gap-1 hover:gap-2 transition-all">
                    Làm bài →
                </Link>
            </div>
        </div>
    );
}

