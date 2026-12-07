export const myQuizFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'joined', label: 'Chưa làm' },
    { value: 'in_progress', label: 'Đang làm dở' },
];

export function matchesMyQuizFilter(quiz, filter) {
    // Bài thi đã nộp không còn hiển thị trong danh sách Bài thi học phần
    if (quiz?.participantStatus === 'submitted') return false;
    if (!filter || filter === 'all' || filter === 'todo') return true;
    if (filter === 'joined') return !quiz.participantStatus || quiz.participantStatus === 'joined';
    if (filter === 'in_progress') return quiz.participantStatus === 'in_progress';
    return quiz.participantStatus === filter;
}
