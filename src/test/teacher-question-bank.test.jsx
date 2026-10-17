import { expect, test } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import QuestionBankPanel from '@/features/teacher/question-bank/ui/QuestionBankPanel';
import { renderWithProviders, seedAuth } from './testUtils';

const questions = [
    {
        id: 7,
        content: 'Đặc điểm nào mô tả đúng về tính đóng gói trong OOP?',
        categoryName: 'Công nghệ',
        categoryColor: '#2563eb',
        difficulty: 'medium',
        question_type: 'single_choice',
        optionCount: 4,
        correctCount: 1,
        publishedQuizCount: 2,
    },
    {
        id: 8,
        content: 'Chọn các phát biểu đúng về React hooks.',
        categoryName: 'Công nghệ',
        categoryColor: '#2563eb',
        difficulty: 'hard',
        question_type: 'multiple_choice',
        optionCount: 3,
        correctCount: 1,
        publishedQuizCount: 0,
    },
    {
        id: 9,
        content: 'Điền từ còn thiếu trong câu tiếng Anh.',
        categoryName: 'Tiếng Anh',
        categoryColor: '#10b981',
        difficulty: 'easy',
        question_type: 'fill_blank',
        optionCount: 1,
        correctCount: 1,
        publishedQuizCount: 0,
    },
];

test('Ngân hàng câu hỏi hiển thị workspace cô đọng, trạng thái chất lượng và thao tác truy cập được', async () => {
    seedAuth('teacher');
    renderWithProviders(
        <QuestionBankPanel
            subscription={null}
            subscriptionLoading={false}
            subscriptionError=""
            onOpenBilling={() => {}}
            onSubscriptionChange={() => {}}
            onRefreshSubscription={() => {}}
        />,
        {
            route: '/teacher/dashboard?tab=questions',
            routes: [
                { url: '/api/teacher/categories', body: { data: [{ id: 1, name: 'Công nghệ' }, { id: 2, name: 'Tiếng Anh' }] } },
                { url: '/api/teacher/courses', body: { data: [] } },
                {
                    url: '/api/teacher/questions?',
                    body: {
                        data: questions,
                        pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
                        stats: { categoryCount: 2, needsCompletion: 1 },
                    },
                },
            ],
        }
    );

    expect(await screen.findByRole('table', { name: 'Danh sách câu hỏi' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Tỷ lệ câu hỏi sẵn sàng sử dụng' })).toHaveAttribute('aria-valuenow', '67');
    expect(screen.getByText('Cần bổ sung')).toBeInTheDocument();
    expect(screen.getByText('Nhiều đáp án')).toBeInTheDocument();
    expect(screen.getByText('2 bài thi đang dùng')).toBeInTheDocument();
    expect(screen.getByLabelText('Tìm kiếm')).toHaveAttribute('placeholder', 'Nhập nội dung câu hỏi...');
    expect(screen.getByLabelText('Danh mục')).toBeInTheDocument();
    expect(screen.getByLabelText('Độ khó')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sửa Q-0007' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nhân bản Q-0007' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xóa Q-0007' })).toBeInTheDocument();

    const questionTitle = screen.getByText(questions[0].content);
    fireEvent.mouseEnter(questionTitle);
    expect(screen.getByRole('tooltip')).toHaveTextContent(questions[0].content);
    fireEvent.mouseLeave(questionTitle);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    const mobileCategoryCell = screen.getByText('Tiếng Anh').closest('td');
    expect(mobileCategoryCell).toHaveAttribute('data-label', 'Danh mục');
});
