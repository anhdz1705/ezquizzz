import { useEffect, useRef } from 'react';
import { Flag, ShieldAlert, X } from 'lucide-react';
import {
    getQuestionTone,
    securityLevelLabel,
} from '../lib/quizPlayMeta';

export function QuizNavigationPanel({
    current,
    questions,
    answers,
    flagged,
    answered,
    flaggedCount,
    securityCounts,
    securitySettings,
    securityLevel,
    securityTone,
    onSelectQuestion,
    onToggleFlag,
    showFlagAction = false,
}) {
    return (
        <>
            {showFlagAction && (
                <button
                    type="button"
                    className={`quiz-sheet-flag ${flagged[current] ? 'is-active' : ''}`}
                    onClick={onToggleFlag}
                >
                    <Flag size={17} fill={flagged[current] ? 'currentColor' : 'none'} />
                    {flagged[current] ? 'Bỏ cắm cờ câu hiện tại' : 'Cắm cờ câu hiện tại'}
                </button>
            )}

            <div className="quiz-side-summary">
                <div><strong>{answered}</strong><span>Đã làm</span></div>
                <div><strong>{questions.length - answered}</strong><span>Còn lại</span></div>
                <div><strong>{flaggedCount}</strong><span>Cắm cờ</span></div>
            </div>

            <div className={`quiz-security-summary ${securityTone}`}>
                <div>
                    <ShieldAlert size={16} />
                    <strong>Giám sát phiên thi</strong>
                </div>
                <span>Mức vi phạm: {securityLevelLabel[securityLevel] || securityLevelLabel.none}</span>
                <span>Rời tab: {securityCounts.tabSwitches}/{securitySettings.maxTabSwitches}</span>
                <span>Copy/shortcut: {securityCounts.copyCount}</span>
                <span>Chuột phải: {securityCounts.rightClicks}</span>
                {securitySettings.fullscreenMode && <span>Thoát fullscreen: {securityCounts.fullscreenExits}</span>}
                <span>Mất tín hiệu: {securityCounts.presenceGapSeconds || 0}s</span>
                <span>Thiết bị khác: {securityCounts.concurrentSessionCount || 0}</span>
            </div>

            <div className="quiz-nav-grid" role="navigation" aria-label="Điều hướng câu hỏi">
                {questions.map((question, index) => (
                    <button
                        type="button"
                        key={question.id}
                        className={getQuestionTone(index, current, answers, flagged)}
                        onClick={() => onSelectQuestion(index)}
                        aria-current={index === current ? 'step' : undefined}
                        aria-label={`Câu ${index + 1}${answers[index] ? ', đã trả lời' : ''}${flagged[index] ? ', đã cắm cờ' : ''}`}
                    >
                        {index + 1}
                        {flagged[index] && <Flag size={10} fill="currentColor" />}
                    </button>
                ))}
            </div>

            <div className="quiz-legend" aria-hidden="true">
                <span><i className="is-current" />Đang làm</span>
                <span><i className="is-answered" />Đã trả lời</span>
                <span><i className="is-flagged" />Cắm cờ</span>
            </div>
        </>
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
                        <h2 id="quiz-navigation-sheet-title">Câu hỏi & giám sát</h2>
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
