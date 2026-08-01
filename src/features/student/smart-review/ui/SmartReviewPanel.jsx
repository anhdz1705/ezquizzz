import { useEffect, useState } from 'react';
import { Brain, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'react-toastify';
import { answerReviewCard, getDueReviewCards } from '../api/smartReviewApi';

export default function SmartReviewPanel() {
    const [cards, setCards] = useState([]);
    const [answers, setAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);

    const load = () => {
        setLoading(true);
        getDueReviewCards()
            .then((response) => setCards(response.data || []))
            .catch((error) => toast.error(error.message))
            .finally(() => setLoading(false));
    };

    useEffect(load, []);

    const choose = (card, optionId) => {
        setAnswers((current) => {
            if (card.questionType !== 'multiple_choice') {
                return { ...current, [card.id]: { selectedOptionId: optionId } };
            }
            const selected = new Set(current[card.id]?.selectedOptionIds || []);
            if (selected.has(optionId)) selected.delete(optionId);
            else selected.add(optionId);
            return { ...current, [card.id]: { selectedOptionIds: [...selected] } };
        });
    };

    const submit = async (card) => {
        setBusy(card.id);
        try {
            const response = await answerReviewCard(card.id, answers[card.id] || {});
            toast[response.correct ? 'success' : 'warning'](
                response.correct
                    ? 'Chính xác — lịch ôn tiếp theo đã được giãn ra.'
                    : 'Chưa đúng — câu này sẽ quay lại sớm hơn.'
            );
            setCards((items) => items.filter((item) => item.id !== card.id));
        } catch (error) {
            toast.error(error.message);
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="feat-stack">
            <div className="student-page-head">
                <div>
                    <h1>Ôn tập thông minh</h1>
                    <p>Lặp lại ngắt quãng các câu từng trả lời sai, đúng lúc bạn cần nhớ lại.</p>
                </div>
                <button type="button" className="feat-button feat-button--quiet" onClick={load}><RotateCcw size={15} /> Làm mới</button>
            </div>
            {loading ? (
                <div className="feat-card feat-empty"><Loader2 className="teacher-spin" /> Đang lập lịch ôn tập...</div>
            ) : cards.length === 0 ? (
                <div className="feat-card feat-empty">
                    <CheckCircle2 color="#16a34a" />
                    Bạn đã hoàn thành toàn bộ câu đến hạn hôm nay.
                </div>
            ) : cards.map((card, index) => {
                const answer = answers[card.id] || {};
                return (
                    <section className="feat-card" key={card.id}>
                        <div className="feat-card__head">
                            <div>
                                <h3><Brain size={19} /> Câu {index + 1}</h3>
                                <p>{card.topic || 'Chưa gắn chủ đề'} · {card.difficulty}</p>
                            </div>
                            <span className="feat-status">Lần lặp {card.repetitions}</span>
                        </div>
                        <strong style={{ display: 'block', marginBottom: 14 }}>{card.content}</strong>
                        {card.questionType === 'fill_blank' ? (
                            <input
                                className="feat-answer-input"
                                value={answer.textAnswer || ''}
                                onChange={(event) => setAnswers((current) => ({
                                    ...current,
                                    [card.id]: { textAnswer: event.target.value },
                                }))}
                                placeholder="Nhập câu trả lời"
                            />
                        ) : (
                            <div className="feat-review-options">
                                {card.options.map((option) => {
                                    const selected = card.questionType === 'multiple_choice'
                                        ? (answer.selectedOptionIds || []).includes(option.id)
                                        : answer.selectedOptionId === option.id;
                                    return (
                                        <button type="button" className={selected ? 'is-selected' : ''} key={option.id} onClick={() => choose(card, option.id)}>
                                            <span>{selected ? '✓' : '○'}</span>{option.optionText}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        <button type="button" className="feat-button" onClick={() => submit(card)} disabled={busy === card.id}>
                            {busy === card.id ? <Loader2 size={16} className="teacher-spin" /> : null} Kiểm tra
                        </button>
                    </section>
                );
            })}
        </div>
    );
}
