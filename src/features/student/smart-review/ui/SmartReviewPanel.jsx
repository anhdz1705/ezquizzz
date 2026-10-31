import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    Brain,
    Check,
    CheckCircle2,
    Lightbulb,
    Loader2,
    LogOut,
    Repeat2,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import MathRenderer from '@/shared/ui/MathRenderer';
import { difficultyLabel } from '@/features/student/shared/lib/labels';
import { answerReviewCard, getDueReviewCards } from '../api/smartReviewApi';

const isMultipleChoice = (card) => card?.questionType === 'multiple_choice';
const isFillBlank = (card) => card?.questionType === 'fill_blank';

export default function SmartReviewPanel({ onExit }) {
    const [cards, setCards] = useState([]);
    const [answers, setAnswers] = useState({});
    const [feedbackByCard, setFeedbackByCard] = useState({});
    const [activeIndex, setActiveIndex] = useState(0);
    const [direction, setDirection] = useState('next');
    const [loading, setLoading] = useState(true);
    const [busyCardId, setBusyCardId] = useState(null);
    const submittingCardRef = useRef(null);

    const load = useCallback(() => {
        setLoading(true);
        getDueReviewCards()
            .then((response) => {
                setCards(response.data || []);
                setAnswers({});
                setFeedbackByCard({});
                setActiveIndex(0);
                setDirection('next');
            })
            .catch((error) => toast.error(error.message))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const activeCard = cards[activeIndex] || null;
    const activeAnswer = activeCard ? (answers[activeCard.id] || {}) : {};
    const activeFeedback = activeCard ? feedbackByCard[activeCard.id] : null;
    const completedCount = Object.keys(feedbackByCard).length;
    const progress = cards.length ? ((activeIndex + 1) / cards.length) * 100 : 0;

    const moveTo = useCallback((nextIndex) => {
        if (!cards.length || nextIndex < 0 || nextIndex >= cards.length) return;
        setDirection(nextIndex > activeIndex ? 'next' : 'previous');
        setActiveIndex(nextIndex);
    }, [activeIndex, cards.length]);

    const submitAnswer = useCallback(async (card, answer) => {
        if (!card || submittingCardRef.current === card.id || feedbackByCard[card.id]) return;
        submittingCardRef.current = card.id;
        setBusyCardId(card.id);
        try {
            const response = await answerReviewCard(card.id, answer);
            setFeedbackByCard((current) => ({ ...current, [card.id]: response }));
        } catch (error) {
            toast.error(error.message);
        } finally {
            submittingCardRef.current = null;
            setBusyCardId(null);
        }
    }, [feedbackByCard]);

    const chooseOption = useCallback((card, optionId) => {
        if (!card || feedbackByCard[card.id] || submittingCardRef.current === card.id) return;

        if (isMultipleChoice(card)) {
            const selected = new Set(answers[card.id]?.selectedOptionIds || []);
            if (selected.has(optionId)) selected.delete(optionId);
            else selected.add(optionId);
            setAnswers((current) => ({
                ...current,
                [card.id]: { selectedOptionIds: [...selected] },
            }));
            return;
        }

        const nextAnswer = { selectedOptionId: optionId };
        setAnswers((current) => ({ ...current, [card.id]: nextAnswer }));
        submitAnswer(card, nextAnswer);
    }, [answers, feedbackByCard, submitAnswer]);

    useEffect(() => {
        if (!activeFeedback || activeIndex >= cards.length - 1) return undefined;
        const timer = window.setTimeout(() => moveTo(activeIndex + 1), 3200);
        return () => window.clearTimeout(timer);
    }, [activeFeedback, activeIndex, cards.length, moveTo]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            const tagName = event.target?.tagName;
            const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName);

            if (event.key === 'Escape' && onExit) {
                event.preventDefault();
                onExit();
                return;
            }
            if (!activeCard || isTyping) return;
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                moveTo(activeIndex - 1);
                return;
            }
            if (event.key === 'ArrowRight') {
                event.preventDefault();
                moveTo(activeIndex + 1);
                return;
            }
            const optionIndex = event.key.toUpperCase().charCodeAt(0) - 65;
            if (optionIndex >= 0 && optionIndex < Math.min(activeCard.options?.length || 0, 4)) {
                event.preventDefault();
                chooseOption(activeCard, activeCard.options[optionIndex].id);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeCard, activeIndex, chooseOption, moveTo, onExit]);

    const selectedMultipleCount = activeAnswer.selectedOptionIds?.length || 0;
    const feedbackMessage = useMemo(() => {
        if (!activeFeedback) return '';
        if (activeFeedback.explanation) return activeFeedback.explanation;
        return activeFeedback.correct
            ? 'Bạn đã chọn đúng. Hệ thống lặp lại ngắt quãng sẽ giãn chu kỳ ôn cho chuẩn đầu ra này.'
            : 'Đáp án đúng đã được đánh dấu để củng cố kiến thức trước phiên ôn tập tiếp theo.';
    }, [activeFeedback]);

    const cloCodes = useMemo(() => {
        if (!activeCard) return [];
        if (Array.isArray(activeCard.cloCodes) && activeCard.cloCodes.length > 0) {
            return activeCard.cloCodes;
        }
        if (Array.isArray(activeCard.clos) && activeCard.clos.length > 0) {
            return activeCard.clos.map((item) => item?.code).filter(Boolean);
        }
        return [];
    }, [activeCard]);

    return (
        <div className="smart-review-session">
            <header className="smart-review-session__header">
                <div className="smart-review-session__title">
                    <Brain size={20} aria-hidden="true" />
                    <div>
                        <h1>Ôn tập thông minh (Spaced Repetition)</h1>
                        <p>{loading ? 'Đang chuẩn bị phiên ôn tập cá nhân hóa' : `${completedCount}/${cards.length} câu đến hạn đã hoàn thành`}</p>
                    </div>
                </div>

                <div className="smart-review-progress" aria-label={cards.length ? `Câu ${activeIndex + 1} trên ${cards.length}` : 'Chưa có câu hỏi'}>
                    <div className="smart-review-progress__copy">
                        <span>Tiến độ phiên</span>
                        <strong>{cards.length ? `Câu ${activeIndex + 1}/${cards.length}` : '0 câu'}</strong>
                    </div>
                    <div className="smart-review-progress__track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress)}>
                        <span style={{ width: `${progress}%` }} />
                    </div>
                </div>

                <button type="button" className="smart-review-exit" onClick={onExit} disabled={!onExit}>
                    <LogOut size={16} aria-hidden="true" />
                    Thoát
                </button>
            </header>

            <main className="smart-review-stage">
                {loading ? (
                    <div className="smart-review-state" role="status">
                        <Loader2 className="teacher-spin" />
                        <strong>Đang lập lịch ôn tập chuẩn đầu ra...</strong>
                        <span>Hệ thống đang tổng hợp các câu hỏi sai đến hạn lặp lại hôm nay.</span>
                    </div>
                ) : cards.length === 0 ? (
                    <div className="smart-review-state smart-review-state--done">
                        <CheckCircle2 />
                        <strong>Hôm nay bạn đã hoàn thành toàn bộ thẻ ôn tập</strong>
                        <span>Không còn câu hỏi sai nào đến hạn. Hệ thống sẽ tự động nhắc lại theo chu kỳ ghi nhớ tối ưu.</span>
                    </div>
                ) : (
                    <>
                        <button
                            type="button"
                            className="smart-review-nav smart-review-nav--previous"
                            onClick={() => moveTo(activeIndex - 1)}
                            disabled={activeIndex === 0}
                            aria-label="Câu trước"
                        >
                            <ArrowLeft aria-hidden="true" />
                        </button>

                        <div className="smart-review-stage__viewport">
                            <section
                                key={activeCard.id}
                                className={`smart-review-card smart-review-card--enter-${direction}`}
                                aria-labelledby={`smart-review-question-${activeCard.id}`}
                            >
                                <div className="smart-review-card__meta">
                                    <div className="smart-review-meta" aria-label="Phân loại học phần và chuẩn đầu ra">
                                        {activeCard.courseCode ? (
                                            <span className="clo-code-pill" title={activeCard.courseName || ''}>
                                                {activeCard.courseCode}
                                            </span>
                                        ) : (
                                            <span className="smart-review-meta__topic">
                                                {activeCard.categoryName || activeCard.topic || 'Học phần chung'}
                                            </span>
                                        )}
                                        {cloCodes.map((code) => (
                                            <span key={code} className="smart-review-meta__clo">
                                                {code}
                                            </span>
                                        ))}
                                        <span className="smart-review-meta__difficulty">
                                            {difficultyLabel[activeCard.difficulty] || activeCard.difficulty || 'Trung bình'}
                                        </span>
                                    </div>
                                    <span className="smart-review-repetition">
                                        <Repeat2 size={14} aria-hidden="true" />
                                        Chu kỳ #{activeCard.repetitions}
                                    </span>
                                </div>

                                <div className="smart-review-card__question">
                                    <span>Câu {activeIndex + 1}</span>
                                    <h2 id={`smart-review-question-${activeCard.id}`}>
                                        <MathRenderer content={activeCard.content} />
                                    </h2>
                                    {isMultipleChoice(activeCard) && <p>Chọn tất cả phương án đúng.</p>}
                                </div>

                                {isFillBlank(activeCard) ? (
                                    <form
                                        className="smart-review-fill"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            const textAnswer = activeAnswer.textAnswer?.trim();
                                            if (textAnswer) submitAnswer(activeCard, { textAnswer });
                                        }}
                                    >
                                        <label htmlFor={`smart-review-answer-${activeCard.id}`}>Câu trả lời của bạn</label>
                                        <div>
                                            <input
                                                id={`smart-review-answer-${activeCard.id}`}
                                                value={activeAnswer.textAnswer || ''}
                                                onChange={(event) => setAnswers((current) => ({
                                                    ...current,
                                                    [activeCard.id]: { textAnswer: event.target.value },
                                                }))}
                                                placeholder="Nhập câu trả lời rồi nhấn Enter"
                                                disabled={Boolean(activeFeedback) || busyCardId === activeCard.id}
                                                autoFocus
                                            />
                                            <button type="submit" disabled={!activeAnswer.textAnswer?.trim() || Boolean(activeFeedback) || busyCardId === activeCard.id}>
                                                {busyCardId === activeCard.id ? <Loader2 className="teacher-spin" /> : <ArrowRight />}
                                                Xác nhận
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <div className="smart-review-options">
                                        {(activeCard.options || []).map((option, optionIndex) => {
                                            const selected = isMultipleChoice(activeCard)
                                                ? (activeAnswer.selectedOptionIds || []).includes(option.id)
                                                : activeAnswer.selectedOptionId === option.id;
                                            const isCorrectAnswer = activeFeedback?.correctOptionIds?.includes(option.id);
                                            const isWrongAnswer = Boolean(activeFeedback && selected && !isCorrectAnswer);
                                            const optionClassName = [
                                                selected ? 'is-selected' : '',
                                                isCorrectAnswer ? 'is-correct' : '',
                                                isWrongAnswer ? 'is-wrong' : '',
                                                activeFeedback && !isCorrectAnswer && !isWrongAnswer ? 'is-muted' : '',
                                            ].filter(Boolean).join(' ');

                                            return (
                                                <button
                                                    type="button"
                                                    className={optionClassName}
                                                    key={option.id}
                                                    onClick={() => chooseOption(activeCard, option.id)}
                                                    aria-pressed={selected}
                                                    aria-label={`Phương án ${String.fromCharCode(65 + optionIndex)}: ${option.optionText}`}
                                                    disabled={Boolean(activeFeedback) || busyCardId === activeCard.id}
                                                >
                                                    <kbd>{String.fromCharCode(65 + optionIndex)}</kbd>
                                                    <span><MathRenderer content={option.optionText} inline /></span>
                                                    {isCorrectAnswer && <Check aria-label="Đáp án đúng" />}
                                                    {isWrongAnswer && <X aria-label="Đáp án đã chọn chưa đúng" />}
                                                    {!activeFeedback && busyCardId === activeCard.id && selected && <Loader2 className="teacher-spin" aria-label="Đang chấm" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {isMultipleChoice(activeCard) && !activeFeedback && (
                                    <div className="smart-review-multi-action">
                                        <span>Đã chọn {selectedMultipleCount} phương án</span>
                                        <button
                                            type="button"
                                            onClick={() => submitAnswer(activeCard, activeAnswer)}
                                            disabled={!selectedMultipleCount || busyCardId === activeCard.id}
                                        >
                                            {busyCardId === activeCard.id && <Loader2 className="teacher-spin" />}
                                            Xác nhận lựa chọn
                                        </button>
                                    </div>
                                )}

                                {activeFeedback && (
                                    <aside className={`smart-review-feedback ${activeFeedback.correct ? 'is-correct' : 'is-wrong'}`} aria-live="polite">
                                        <div className="smart-review-feedback__icon">
                                            {activeFeedback.correct ? <CheckCircle2 /> : <Lightbulb />}
                                        </div>
                                        <div>
                                            <div className="smart-review-feedback__head">
                                                <strong>{activeFeedback.correct ? 'Chính xác' : 'Ghi nhớ đáp án này'}</strong>
                                                {activeIndex < cards.length - 1 && <span>Tự chuyển sau 3 giây</span>}
                                            </div>
                                            <p><MathRenderer content={feedbackMessage} /></p>
                                            {activeFeedback.acceptedAnswers?.length > 0 && (
                                                <small>Đáp án chấp nhận: {activeFeedback.acceptedAnswers.join(', ')}</small>
                                            )}
                                        </div>
                                    </aside>
                                )}
                            </section>
                        </div>

                        <button
                            type="button"
                            className="smart-review-nav smart-review-nav--next"
                            onClick={() => moveTo(activeIndex + 1)}
                            disabled={activeIndex === cards.length - 1}
                            aria-label="Câu tiếp theo"
                        >
                            <ArrowRight aria-hidden="true" />
                        </button>
                    </>
                )}
            </main>

            {!loading && cards.length > 0 && (
                <footer className="smart-review-shortcuts">
                    <span><kbd>A</kbd>–<kbd>D</kbd> chọn đáp án</span>
                    <span><kbd>←</kbd><kbd>→</kbd> chuyển câu</span>
                    {onExit && <span><kbd>Esc</kbd> thoát phiên</span>}
                </footer>
            )}
        </div>
    );
}
