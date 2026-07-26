import { AlertTriangle } from 'lucide-react';

export default function StartQuizConfirmModal({ quiz, onCancel, onConfirm }) {
    if (!quiz) return null;

    const isInProgress = quiz.participantStatus === 'in_progress';

    return (
        <div className="student-confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
            <section className="student-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="start-quiz-title">
                <div className="student-confirm-icon">
                    <AlertTriangle size={24} />
                </div>
                <div>
                    <h2 id="start-quiz-title">{isInProgress ? 'Tiếp tục bài đang làm?' : 'Bạn chắc chắn muốn vào bài?'}</h2>
                    <p>Sau khi xác nhận, hệ thống sẽ đưa bạn thẳng vào màn hình làm bài.</p>
                </div>
                <div className="student-confirm-actions">
                    <button type="button" onClick={onCancel}>Chưa, ở lại</button>
                    <button type="button" className="is-primary" onClick={onConfirm}>
                        {isInProgress ? 'Tiếp tục' : 'Chắc chắn vào bài'}
                    </button>
                </div>
            </section>
        </div>
    );
}
