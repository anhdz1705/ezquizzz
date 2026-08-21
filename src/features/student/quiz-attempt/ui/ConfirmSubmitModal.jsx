import { AlertTriangle, Flag, Send } from 'lucide-react';

// Modal xác nhận nộp bài — JSX move nguyên văn từ QuizPlayPage (ARCH-023).
export default function ConfirmSubmitModal({ answered, total, flaggedCount, submitting, onCancel, onSubmit }) {
    return (
        <div className="quiz-modal-backdrop">
            <div className="quiz-confirm-modal">
                <div className="quiz-confirm-icon">
                    <Send size={24} />
                </div>
                <h2>Xác nhận nộp bài?</h2>
                <p>Bạn đã trả lời {answered}/{total} câu. Sau khi nộp, bài làm sẽ được chấm điểm ngay.</p>
                {answered < total && (
                    <div className="quiz-confirm-warning">
                        <AlertTriangle size={16} />
                        Còn {total - answered} câu chưa trả lời.
                    </div>
                )}
                {flaggedCount > 0 && (
                    <div className="quiz-confirm-warning is-flag">
                        <Flag size={16} fill="currentColor" />
                        Có {flaggedCount} câu được đánh dấu phân vân để xem lại.
                    </div>
                )}
                <div className="quiz-confirm-actions">
                    <button type="button" onClick={onCancel}>Xem lại</button>
                    <button type="button" className="is-submit" onClick={onSubmit} disabled={submitting}>
                        {submitting ? 'Đang nộp...' : 'Nộp bài'}
                    </button>
                </div>
            </div>
        </div>
    );
}
