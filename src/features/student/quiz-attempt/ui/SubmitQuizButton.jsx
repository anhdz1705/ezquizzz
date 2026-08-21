import { CheckCircle2 } from 'lucide-react';

export default function SubmitQuizButton({
    className = '',
    disabled = false,
    onClick,
}) {
    return (
        <button
            type="button"
            className={`quiz-submit-button ${className}`.trim()}
            onClick={onClick}
            disabled={disabled}
        >
            <CheckCircle2 size={17} />
            <span>Nộp bài</span>
        </button>
    );
}
