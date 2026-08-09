import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HistoryPanel from '@/features/student/history/ui/HistoryPanel';
import MyQuizRow from '@/features/student/my-quizzes/ui/MyQuizRow';
import PracticePanel from '@/features/student/practice-quizzes/ui/PracticePanel';

test('Bài của tôi hiển thị nhãn trạng thái và giữ hành động vào bài', () => {
    const onStartQuiz = vi.fn();

    render(
        <MyQuizRow
            quiz={{
                id: 8,
                title: 'Kiểm tra chương 1',
                participantStatus: 'joined',
                questions: 12,
                duration: 20,
                teacherName: 'Giảng viên Demo',
            }}
            navigate={vi.fn()}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByText('Chưa làm')).toHaveClass('student-status--joined');
    fireEvent.click(screen.getByRole('button', { name: 'Vào bài' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Toolbar ôn tập có tên truy cập rõ ràng cho từng bộ lọc', () => {
    render(
        <PracticePanel
            data={[]}
            categories={[{ id: 'all', label: 'Tất cả' }]}
            filters={{ keyword: '', categoryId: 'all', difficulty: 'all', sort: 'newest' }}
            setFilters={vi.fn()}
            loading={false}
            onStartQuiz={vi.fn()}
            onOpenDetail={vi.fn()}
            pagination={{ total: 0 }}
        />,
    );

    expect(screen.getByRole('textbox', { name: 'Tìm quiz ôn tập' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Danh mục quiz' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Độ khó' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Sắp xếp quiz' })).toBeInTheDocument();
});

test('Thẻ ôn tập dùng trạng thái cá nhân, accent và CTA theo ngữ cảnh', () => {
    const onStartQuiz = vi.fn();
    const { container } = render(
        <PracticePanel
            data={[{
                id: 12,
                title: 'Ôn tập Công nghệ',
                categoryName: 'Công nghệ',
                questions: 8,
                duration: 20,
                attemptCount: 12,
                difficulty: 'medium',
                learningStatus: 'completed',
                accent: '#2563eb',
                reviewCount: 0,
            }]}
            categories={[{ id: 'all', label: 'Tất cả' }]}
            filters={{ keyword: '', categoryId: 'all', difficulty: 'all', sort: 'newest' }}
            setFilters={vi.fn()}
            loading={false}
            onStartQuiz={onStartQuiz}
            onOpenDetail={vi.fn()}
            pagination={{ total: 1 }}
        />,
    );

    expect(screen.getByText('Đã ôn tập')).toBeInTheDocument();
    expect(screen.getByText('8 câu hỏi')).toBeInTheDocument();
    expect(container.querySelector('.student-practice-card')).toHaveStyle({ '--practice-accent': '#2563eb' });
    fireEvent.click(screen.getByRole('button', { name: 'Ôn lại' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Lịch sử cung cấp nhãn dữ liệu để chuyển thành card trên mobile', () => {
    const navigate = vi.fn();

    const { container } = render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 1, passedAttempts: 1, averageScore: 80, bestScore: 80, pendingFeedbackAttempts: 0 },
                data: [{
                    id: 3,
                    attemptId: 9,
                    title: 'Quiz responsive',
                    date: '02/08/2026',
                    score: 80,
                    correct: 8,
                    total: 10,
                    duration: '05:00',
                    status: 'Đạt',
                    canReviewAnswers: true,
                }],
            }}
            navigate={navigate}
        />,
    );

    expect(container.querySelector('[data-label="Ngày"]')).toHaveTextContent('02/08/2026');
    expect(container.querySelector('[data-label="Trạng thái"]')).toHaveTextContent('Đạt');
    expect(container.querySelector('.student-history-score i')).toHaveStyle({ width: '80%' });
    expect(screen.getByRole('textbox', { name: 'Tìm theo tên bài thi' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Lọc theo thời gian' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem lại đáp án' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/3/review', { state: { attemptId: 9 } });

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm theo tên bài thi' }), { target: { value: 'Không tồn tại' } });
    expect(screen.getByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
});

test('Lịch sử chỉ hiển thị xu hướng khi đủ dữ liệu hai tuần', () => {
    const formatDate = (date) => [
        String(date.getDate()).padStart(2, '0'),
        String(date.getMonth() + 1).padStart(2, '0'),
        date.getFullYear(),
    ].join('/');
    const currentDate = new Date();
    const previousWeekDate = new Date();
    previousWeekDate.setDate(previousWeekDate.getDate() - 8);

    render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 2, passedAttempts: 2, averageScore: 80, bestScore: 90, pendingFeedbackAttempts: 0 },
                data: [
                    { id: 1, attemptId: 1, title: 'Tuần này', date: formatDate(currentDate), score: 90, status: 'Đạt', canReviewAnswers: true },
                    { id: 2, attemptId: 2, title: 'Tuần trước', date: formatDate(previousWeekDate), score: 70, status: 'Đạt', canReviewAnswers: true },
                ],
            }}
            navigate={vi.fn()}
        />,
    );

    expect(screen.getByText('Tăng 20 điểm so với tuần trước')).toBeInTheDocument();
});
