// Meta hiển thị của trang làm bài — move nguyên văn từ QuizPlayPage (ARCH-023).

export function formatClock(totalSeconds = 0) {
    const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function hasQuestionAnswer(answer) {
    if (Array.isArray(answer)) return answer.length > 0;
    return String(answer ?? '').trim() !== '';
}

export function getQuestionTone(index, current, answers, flagged) {
    return [
        hasQuestionAnswer(answers[index]) ? 'is-answered' : '',
        index === current ? 'is-current' : '',
        flagged[index] ? 'is-flagged' : '',
    ].filter(Boolean).join(' ');
}
