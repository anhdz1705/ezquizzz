export const myQuizFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'official', label: 'Ca thi & Kiểm tra' },
    { value: 'practice', label: 'Tự luyện lớp' },
    { value: 'todo', label: 'Chưa hoàn thành' },
    { value: 'submitted', label: 'Đã nộp' },
];

export function matchesMyQuizFilter(quiz, filter) {
    if (!filter || filter === 'all') return true;
    if (filter === 'official') return quiz.examType !== 'practice';
    if (filter === 'practice') return quiz.examType === 'practice';
    if (filter === 'todo' || filter === 'joined') {
        return quiz.participantStatus === 'joined' || quiz.participantStatus === 'in_progress';
    }
    return quiz.participantStatus === filter;
}
