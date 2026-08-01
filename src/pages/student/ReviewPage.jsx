import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Clock3,
    Lightbulb,
    Loader2,
    Search,
    ShieldCheck,
    Target,
    XCircle,
} from 'lucide-react';
import { reviewAttempt } from '@/features/student/quiz-attempt/api/attemptApi';
import './StudentQuizExperience.css';

const filters = [
    { id: 'all', label: 'Tất cả' },
    { id: 'wrong', label: 'Câu sai' },
    { id: 'blank', label: 'Chưa trả lời' },
    { id: 'correct', label: 'Câu đúng' },
];

function getQuestionState(question) {
    const selectedIds = question.selected_option_ids?.length
        ? question.selected_option_ids
        : (question.selected_option_id == null ? [] : [question.selected_option_id]);
    const hasAnswer = question.questionType === 'fill_blank'
        ? Boolean(question.text_answer?.trim())
        : selectedIds.length > 0;
    if (!hasAnswer) return 'blank';
    return question.studentIsCorrect ? 'correct' : 'wrong';
}

function getQuestionLabel(state) {
    if (state === 'correct') return 'Đúng';
    if (state === 'blank') return 'Chưa trả lời';
    return 'Sai';
}

function buildReviewTips(questions = []) {
    const wrong = questions.filter((question) => getQuestionState(question) !== 'correct');
    if (!wrong.length) return ['Bạn không có câu sai trong lần làm này. Hãy chuyển sang bài khó hơn hoặc ôn tốc độ làm bài.'];

    const hardCount = wrong.filter((question) => question.difficulty === 'hard').length;
    const blankCount = wrong.filter((question) => getQuestionState(question) === 'blank').length;
    const tips = [`Bắt đầu với ${wrong.length} câu sai/chưa trả lời, đọc kỹ giải thích trước khi làm lại.`];

    if (blankCount > 0) tips.push(`Có ${blankCount} câu bỏ trống. Khi ôn lại, ưu tiên kỹ năng phân bổ thời gian.`);
    if (hardCount > 0) tips.push(`${hardCount} câu sai thuộc nhóm khó. Hãy luyện thêm biến thể tương tự trước khi thi lại.`);
    wrong.slice(0, 2).forEach((question) => tips.push(`Ghi chú câu: ${question.content.slice(0, 86)}${question.content.length > 86 ? '...' : ''}`));

    return tips;
}

export default function ReviewPage() {
    const { id } = useParams();
    const location = useLocation();
    const attemptId = location.state?.attemptId;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [reviewData, setReviewData] = useState(null);
    const [activeFilter, setActiveFilter] = useState('wrong');
    const [search, setSearch] = useState('');

    useEffect(() => {
        if (!attemptId) {
            setError('Không có mã lượt thi để xem lại.');
            setLoading(false);
            return;
        }

        reviewAttempt(attemptId)
            .then((res) => setReviewData(res))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, [attemptId]);

    const questions = useMemo(() => reviewData?.questions || [], [reviewData?.questions]);
    const attempt = reviewData?.attempt;
    const canReviewAnswers = reviewData?.canReviewAnswers ?? attempt?.canReviewAnswers ?? true;

    const stats = useMemo(() => {
        const total = questions.length;
        const correct = questions.filter((question) => getQuestionState(question) === 'correct').length;
        const blank = questions.filter((question) => getQuestionState(question) === 'blank').length;
        const wrong = Math.max(total - correct - blank, 0);
        return { total, correct, wrong, blank, accuracy: total ? Math.round((correct / total) * 100) : 0 };
    }, [questions]);

    const visibleQuestions = useMemo(() => {
        return questions.filter((question) => {
            const state = getQuestionState(question);
            const matchesFilter = activeFilter === 'all' || activeFilter === state;
            const matchesSearch = !search.trim() || question.content.toLowerCase().includes(search.trim().toLowerCase());
            return matchesFilter && matchesSearch;
        });
    }, [activeFilter, questions, search]);

    const tips = useMemo(() => buildReviewTips(questions), [questions]);

    if (loading) {
        return (
            <main className="review-shell review-shell--center">
                <div className="result-state-card">
                    <Loader2 className="quiz-spin" size={34} />
                    <h2>Đang tải bài xem lại</h2>
                    <p>Hệ thống đang kiểm tra quyền xem đáp án và kết quả từng câu.</p>
                </div>
            </main>
        );
    }

    if (error || !reviewData) {
        return (
            <main className="review-shell review-shell--center">
                <div className="result-state-card">
                    <AlertTriangle size={34} />
                    <h2>Không thể tải review</h2>
                    <p>{error || 'Không thể tải dữ liệu xem lại.'}</p>
                    <Link to="/dashboard" className="quiz-primary-link">Quay lại dashboard</Link>
                </div>
            </main>
        );
    }

    if (!canReviewAnswers) {
        return (
            <main className="review-shell review-shell--center">
                <div className="result-state-card result-state-card--wide">
                    <Clock3 size={36} />
                    <h2>Đáp án chưa được công bố</h2>
                    <p>{reviewData.message || attempt?.feedbackMessage || 'Giảng viên đang giữ phần đáp án và điểm số để rà soát. Vui lòng quay lại sau.'}</p>
                    <div className="result-state-actions">
                        <Link to={`/quiz/${id}/result/${attemptId}`} className="quiz-primary-link">Xem trạng thái</Link>
                        <Link to="/dashboard?tab=history">Lịch sử làm bài</Link>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="review-shell">
            <header className="review-header">
                <div>
                    <Link to={`/quiz/${id}/result/${attemptId}`}>
                        <ArrowLeft size={16} />
                        Kết quả
                    </Link>
                    <h1>{attempt?.quizTitle || 'Xem lại đáp án'}</h1>
                </div>
            </header>

            <section className="review-stats">
                <div><CheckCircle2 size={20} /><span>Đúng</span><strong>{stats.correct}</strong></div>
                <div><XCircle size={20} /><span>Sai</span><strong>{stats.wrong}</strong></div>
                <div><AlertTriangle size={20} /><span>Bỏ trống</span><strong>{stats.blank}</strong></div>
                <div><Target size={20} /><span>Tổng câu</span><strong>{stats.total}</strong></div>
                <div><ShieldCheck size={20} /><span>Độ chính xác</span><strong>{stats.accuracy}%</strong></div>
            </section>

            <section className="review-toolbar">
                <div className="review-filter-tabs">
                    {filters.map((filter) => (
                        <button
                            type="button"
                            key={filter.id}
                            className={activeFilter === filter.id ? 'is-active' : ''}
                            onClick={() => setActiveFilter(filter.id)}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>
                <div className="review-search">
                    <Search size={17} />
                    <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm nội dung câu hỏi..." />
                </div>
            </section>

            <div className="review-layout">
                <section className="review-question-list">
                    {visibleQuestions.length === 0 ? (
                        <div className="result-empty">Không có câu hỏi phù hợp bộ lọc.</div>
                    ) : visibleQuestions.map((question) => {
                        const state = getQuestionState(question);
                        const selectedIds = new Set(
                            (question.selected_option_ids?.length
                                ? question.selected_option_ids
                                : [question.selected_option_id])
                                .filter((optionId) => optionId != null)
                                .map(Number)
                        );
                        return (
                            <article key={question.id} className={`review-question-card is-${state}`}>
                                <div className="review-question-card__head">
                                    <div>
                                        <span>Câu {questions.indexOf(question) + 1}</span>
                                        <h2>{question.content}</h2>
                                    </div>
                                    <b>{getQuestionLabel(state)}</b>
                                </div>

                                {question.questionType === 'fill_blank' ? (
                                    <div className="review-text-answer">
                                        <div className={state === 'correct' ? 'is-correct' : 'is-wrong-choice'}>
                                            <span>Bạn trả lời</span>
                                            <strong>{question.text_answer?.trim() || 'Bỏ trống'}</strong>
                                        </div>
                                        <div className="is-correct">
                                            <span>Đáp án chấp nhận</span>
                                            <strong>
                                                {(question.options || [])
                                                    .filter((option) => option.is_correct)
                                                    .map((option) => option.option_text)
                                                    .join(' / ') || 'Chưa cấu hình'}
                                            </strong>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="review-options">
                                        {(question.options || []).map((option, optionIndex) => {
                                            const selected = selectedIds.has(Number(option.id));
                                            const correct = !!option.is_correct;
                                            return (
                                                <div key={option.id} className={`${correct ? 'is-correct' : ''} ${selected && !correct ? 'is-wrong-choice' : ''}`}>
                                                    <span>{String.fromCharCode(65 + optionIndex)}</span>
                                                    <p>{option.option_text}</p>
                                                    {correct && <strong>{selected ? 'Đáp án đúng · Bạn chọn' : 'Đáp án đúng'}</strong>}
                                                    {selected && !correct && <strong>Bạn chọn</strong>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {question.explanation && (
                                    <div className="review-explanation">
                                        <span className="review-explanation__icon">
                                            <Lightbulb size={17} />
                                        </span>
                                        <div>
                                            <strong>Giải thích</strong>
                                            <p>{question.explanation}</p>
                                        </div>
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </section>

                <aside className="review-tips-panel">
                    <div className="result-panel__head">
                        <ShieldCheck size={19} />
                        <div>
                            <h2>Ôn lại thông minh</h2>
                            <p>Gợi ý dựa trên câu sai và câu bỏ trống.</p>
                        </div>
                    </div>
                    <div className="result-suggestions">
                        {tips.map((tip, index) => (
                            <div key={tip}>
                                <span>{index + 1}</span>
                                <p>{tip}</p>
                            </div>
                        ))}
                    </div>
                </aside>
            </div>
        </main>
    );
}
