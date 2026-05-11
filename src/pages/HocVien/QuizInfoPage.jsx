import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getQuizInfo } from '../../services/studentDashboardService';

const difficultyLabel = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };

export default function QuizInfoPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [quiz, setQuiz] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        setLoading(true);
        getQuizInfo(id)
            .then(res => setQuiz(res.data))
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, [id]);

    if (loading) {
        return (
            <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
                <div className="text-center">
                    <div className="text-4xl mb-3 animate-pulse">⏳</div>
                    <p className="text-text-muted">Đang tải thông tin bài thi...</p>
                </div>
            </div>
        );
    }

    if (error || !quiz) {
        return (
            <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
                <div className="text-center">
                    <div className="text-5xl mb-3">😞</div>
                    <p className="text-text-muted mb-4">{error || 'Không tìm thấy bài thi'}</p>
                    <Link to="/dashboard" className="btn-gradient text-sm">Quay lại</Link>
                </div>
            </div>
        );
    }

    const rules = [
        'Không được sử dụng tài liệu tham khảo',
        'Mỗi câu hỏi chỉ có một đáp án đúng',
        'Có thể quay lại câu hỏi trước đó',
        'Bài thi tự động nộp khi hết thời gian',
    ];

    return (
        <div className="min-h-[calc(100vh-72px)] w-full flex items-center justify-center py-12" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6">
                {/* Breadcrumb */}
                <div className="flex items-center gap-2 text-xs text-text-muted mb-6 animate-fade-in">
                    <Link to="/dashboard" className="hover:text-primary transition-colors">Bài thi</Link>
                    <span>/</span>
                    <span className="text-text-heading font-medium">{quiz.title}</span>
                </div>

                {/* Card */}
                <div className="card-flat overflow-hidden animate-fade-in" style={{ animationDelay: '0.1s' }}>
                    {/* Header */}
                    <div className="bg-gradient-main p-6 sm:p-8 text-white">
                        <div className="flex items-start gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-3xl backdrop-blur-sm">
                                {quiz.categoryIcon || '📝'}
                            </div>
                            <div>
                                <span className="text-xs font-medium bg-white/20 rounded-full px-3 py-1 inline-block mb-2">{quiz.categoryName}</span>
                                <h1 className="text-xl sm:text-2xl font-bold">{quiz.title}</h1>
                                <p className="text-sm text-white/80 mt-1">{quiz.description || 'Bài kiểm tra trắc nghiệm.'}</p>
                            </div>
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6 border-b border-border">
                        {[
                            { icon: '📝', label: 'Câu hỏi', value: `${quiz.question_count} câu` },
                            { icon: '⏱️', label: 'Thời gian', value: `${quiz.duration} phút` },
                            { icon: '🎯', label: 'Điểm đạt', value: `${quiz.passing_score}%` },
                            { icon: '⭐', label: 'Đánh giá', value: quiz.rating },
                        ].map((stat, i) => (
                            <div key={i} className="text-center p-3 bg-surface-secondary rounded-xl">
                                <div className="text-lg mb-0.5">{stat.icon}</div>
                                <div className="text-base font-bold text-text-heading">{stat.value}</div>
                                <div className="text-xs text-text-muted">{stat.label}</div>
                            </div>
                        ))}
                    </div>

                    {/* Attempt info */}
                    {quiz.settings?.maxAttempts > 0 && (
                        <div className="px-6 py-3 bg-blue-50 border-b border-border flex items-center gap-2 text-sm">
                            <span className="text-blue-600 font-semibold">ℹ️ Giới hạn:</span>
                            <span className="text-blue-700">Tối đa {quiz.settings.maxAttempts} lượt thi — Bạn đã dùng {quiz.studentAttempts} lượt</span>
                        </div>
                    )}

                    {/* Rules */}
                    <div className="p-6">
                        <h3 className="text-sm font-semibold text-text-heading mb-3">📋 Quy định thi</h3>
                        <div className="space-y-2.5">
                            {rules.map((rule, i) => (
                                <div key={i} className="flex items-start gap-2.5">
                                    <div className="w-5 h-5 rounded-md bg-gradient-main flex items-center justify-center mt-0.5 flex-shrink-0">
                                        <span className="text-white text-[10px] font-bold">{i + 1}</span>
                                    </div>
                                    <span className="text-sm text-text-body">{rule}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 p-6 border-t border-border">
                        <Link to="/dashboard" className="btn-secondary text-sm flex-1 justify-center">⬅ Quay lại</Link>
                        {quiz.canAttempt ? (
                            <button onClick={() => navigate(`/quiz/${id}/play`)} className="btn-gradient text-sm flex-1 justify-center">
                                {quiz.inProgressAttemptId ? 'Tiếp tục làm bài ➡' : 'Bắt đầu làm bài ➡'}
                            </button>
                        ) : (
                            <button disabled className="btn-gradient text-sm flex-1 justify-center opacity-50 cursor-not-allowed">
                                Đã hết lượt thi
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
