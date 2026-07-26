// Meta hiển thị của trang làm bài — move nguyên văn từ QuizPlayPage (ARCH-023).

export function formatClock(totalSeconds = 0) {
    const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getQuestionTone(index, current, answers, flagged) {
    if (index === current) return 'is-current';
    if (flagged[index]) return 'is-flagged';
    if (answers[index] !== undefined) return 'is-answered';
    return '';
}

export const securityLevelLabel = {
    none: 'Không có',
    low: 'Thấp',
    medium: 'Trung bình',
    high: 'Cao',
};
