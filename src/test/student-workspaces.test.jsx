import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HistoryPanel from '@/features/student/history/ui/HistoryPanel';
import MyQuizRow from '@/features/student/my-quizzes/ui/MyQuizRow';
import PracticePanel from '@/features/student/practice-quizzes/ui/PracticePanel';
import PracticeDetailModal from '@/features/student/practice-quizzes/ui/PracticeDetailModal';
import SmartReviewPanel from '@/features/student/smart-review/ui/SmartReviewPanel';
import { mockApi } from './testUtils';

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

test('Modal chi tiết quiz dùng metadata nhẹ, version cạnh tiêu đề và đủ 5 sao', () => {
    const onClose = vi.fn();
    const onStartQuiz = vi.fn();
    const { container } = render(
        <PracticeDetailModal
            quiz={{
                id: 12,
                title: 'Kiểm tra giữa kỳ',
                description: 'Ôn tập kiến thức trọng tâm.',
                categoryName: 'Công nghệ',
                questions: 3,
                duration: 10,
                difficulty: 'medium',
                attemptCount: 17,
                averageScore: 10,
                teacherName: 'Nguyễn Văn An',
                versionLabel: 'v3',
                reviewCount: 0,
            }}
            loading={false}
            onClose={onClose}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByRole('heading', { name: 'Kiểm tra giữa kỳ' })).toBeInTheDocument();
    expect(screen.getByText('v3')).toBeInTheDocument();
    expect(container.querySelector('.student-practice-modal__stats')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.student-practice-modal__meta-row')).toHaveLength(2);
    expect(screen.getByText('10/100')).toBeInTheDocument();
    expect(screen.getByLabelText('Chưa có đánh giá sao').querySelectorAll('svg')).toHaveLength(5);
    expect(container.querySelector('.student-practice-modal__actions')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Làm quiz' }));
    expect(onStartQuiz).toHaveBeenCalledWith(expect.objectContaining({ id: 12 }));
});

test('Ôn tập thông minh hiển thị từng câu và tự chấm ngay khi chọn một đáp án', async () => {
    const fetchMock = mockApi([
        {
            url: '/api/student-dashboard/smart-review',
            method: 'GET',
            body: {
                data: [{
                    id: 21,
                    questionType: 'single_choice',
                    topic: 'Method',
                    difficulty: 'medium',
                    repetitions: 0,
                    content: 'Phương thức nào phù hợp?',
                    options: [
                        { id: 1, optionText: 'Đáp án A' },
                        { id: 2, optionText: 'Đáp án B' },
                    ],
                }],
            },
        },
        {
            url: '/api/student-dashboard/smart-review/21/answer',
            method: 'POST',
            body: {
                correct: true,
                correctOptionIds: [1],
                explanation: 'Đây là phương án phù hợp nhất.',
            },
        },
    ]);

    const onExit = vi.fn();
    const { container } = render(<SmartReviewPanel onExit={onExit} />);
    expect(await screen.findByText('Phương thức nào phù hợp?')).toBeInTheDocument();
    expect(screen.getByText('Method')).toHaveClass('smart-review-meta__topic');
    expect(screen.getByText('Trung bình')).toHaveClass('smart-review-meta__difficulty');
    expect(screen.getByLabelText('Câu 1 trên 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kiểm tra' })).not.toBeInTheDocument();

    const optionButton = screen.getByRole('button', { name: 'Phương án A: Đáp án A' });
    fireEvent.click(optionButton);

    expect(await screen.findByText('Chính xác')).toBeInTheDocument();
    expect(screen.getByText('Đây là phương án phù hợp nhất.')).toBeInTheDocument();
    expect(optionButton).toHaveClass('is-correct');
    expect(optionButton).toBeDisabled();
    expect(container.querySelector('.smart-review-card')).toBeInTheDocument();
    const submitCall = fetchMock.mock.calls.find(([url, options = {}]) => (
        String(url).includes('/smart-review/21/answer') && options.method === 'POST'
    ));
    expect(JSON.parse(submitCall[1].body)).toEqual({ selectedOptionId: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'Thoát' }));
    await waitFor(() => expect(onExit).toHaveBeenCalledOnce());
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
    expect(container.querySelector('[data-label="Thời gian làm"]')).toHaveTextContent('5 phút');
    expect(container.querySelector('.student-history-score strong')).toHaveTextContent('80/100');
    expect(screen.getAllByText('80/100').length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector('.student-history-score i')).toHaveStyle({ width: '80%' });
    expect(screen.getByRole('textbox', { name: 'Tìm theo tên bài thi' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Lọc theo thời gian' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/3/result/9');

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
