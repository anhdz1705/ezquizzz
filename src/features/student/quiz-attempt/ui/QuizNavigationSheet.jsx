import { useEffect, useRef } from 'react';
import { CircleHelp, ShieldCheck, X } from 'lucide-react';
import {
    getQuestionTone,
    hasQuestionAnswer,
} from '../lib/quizPlayMeta';
import SubmitQuizButton from './SubmitQuizButton';

export function QuizNavigationPanel({
    current,
    questions,
    answers,
    flagged,
    answered,
    flaggedCount,
    monitoringEnabled,
    submitting,
    onSelectQuestion,
    onToggleFlag,
    onSubmit,
    showFlagAction = false,
}) {
    const gridDensityClass = questions.length >= 43
        ? 'is-ultra-dense'
        : questions.length >= 21
            ? 'is-dense'
            : '';

    return (
        <div className="quiz-nav-panel">
            {showFlagAction && (
                <button
                    type="button"
                    className={`quiz-sheet-flag ${flagged[current] ? 'is-active' : ''}`}
                    onClick={onToggleFlag}
                >
                    <CircleHelp size={17} strokeWidth={flagged[current] ? 2.5 : 2} />
                    {flagged[current] ? 'Bỏ phân vân câu hiện tại' : 'Đánh dấu phân vân câu hiện tại'}
                </button>
            )}

            <div className="quiz-side-summary">
                <div><strong>{answered}</strong><span>Đã làm</span></div>
                <div><strong>{questions.length - answered}</strong><span>Còn lại</span></div>
                <div><strong>{flaggedCount}</strong><span>Phân vân</span></div>
            </div>

            {monitoringEnabled && (
                <div className="quiz-monitoring-badge" role="status">
                    <ShieldCheck size={16} />
                    <span>Giám sát phòng thi đang bật</span>
                </div>
            )}

            <div className="quiz-nav-grid-scroll">
                <div
                    className={`quiz-nav-grid${gridDensityClass ? ` ${gridDensityClass}` : ''}`}
                    role="navigation"
                    aria-label="Điều hướng câu hỏi"
                >
                    {questions.map((question, index) => (
                        <button
                            type="button"
                            key={question.id}
                            className={getQuestionTone(index, current, answers, flagged)}
                            onClick={() => onSelectQuestion(index)}
                            aria-current={index === current ? 'step' : undefined}
                            aria-label={`Câu ${index + 1}${hasQuestionAnswer(answers[index]) ? ', đã trả lời' : ', chưa trả lời'}${flagged[index] ? ', đã đánh dấu phân vân' : ''}`}
                        >
                            {index + 1}
                            {flagged[index] && <span className="quiz-nav-flag-corner" aria-hidden="true" />}
                        </button>
                    ))}
                </div>
            </div>

            <div className="quiz-side-footer">
                <div className="quiz-legend" aria-hidden="true">
                    <span><i className="is-current" />Đang làm</span>
                    <span><i className="is-answered" />Đã trả lời</span>
                    <span><i className="is-unanswered" />Chưa trả lời</span>
                    <span><i className="is-flagged" />Phân vân</span>
                </div>

                <SubmitQuizButton
                    className="quiz-side-submit"
                    onClick={onSubmit}
                    disabled={submitting}
                />
            </div>
        </div>
    );
}

export default function QuizNavigationSheet({ open, onClose, ...panelProps }) {
    const closeButtonRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        closeButtonRef.current?.focus();
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [onClose, open]);

    if (!open) return null;

    return (
        <div
            className="quiz-sheet-backdrop"
            onClick={(event) => event.target === event.currentTarget && onClose()}
        >
            <section
                className="quiz-navigation-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="quiz-navigation-sheet-title"
            >
                <header>
                    <div>
                        <span>Tổng quan bài làm</span>
                        <h2 id="quiz-navigation-sheet-title">Câu hỏi & tiến độ</h2>
                    </div>
                    <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Đóng tổng quan">
                        <X size={20} />
                    </button>
                </header>
                <div className="quiz-navigation-sheet__body">
                    <QuizNavigationPanel {...panelProps} showFlagAction />
                </div>
            </section>
        </div>
    );
}
