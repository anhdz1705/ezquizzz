import { AlertTriangle, Maximize2 } from 'lucide-react';

// Cổng bắt buộc toàn màn hình — JSX move nguyên văn từ QuizPlayPage (ARCH-023).
export default function FullscreenGateModal({ fullscreenError, onEnter }) {
    return (
        <div className="quiz-modal-backdrop quiz-fullscreen-gate">
            <div className="quiz-confirm-modal">
                <div className="quiz-confirm-icon">
                    <Maximize2 size={24} />
                </div>
                <h2>Yêu cầu toàn màn hình</h2>
                <p>Bài thi này yêu cầu chế độ toàn màn hình. Nếu thoát chế độ toàn màn hình trong lúc làm bài, hệ thống sẽ ghi nhận vào nhật ký phiên thi.</p>
                {fullscreenError && (
                    <div className="quiz-confirm-warning">
                        <AlertTriangle size={16} />
                        {fullscreenError}
                    </div>
                )}
                <div className="quiz-confirm-actions">
                    <button type="button" className="is-submit" onClick={onEnter}>
                        <Maximize2 size={16} />
                        Vào toàn màn hình
                    </button>
                </div>
            </div>
        </div>
    );
}
