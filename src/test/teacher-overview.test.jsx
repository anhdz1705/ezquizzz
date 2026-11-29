import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import OverviewPanel from '@/features/teacher/overview/ui/OverviewPanel';

test('Teacher Overview có việc tiếp theo và hiển thị đủ các bài thi gần đây', () => {
    const onNavigate = vi.fn();
    const onQuizAction = vi.fn();
    const recentQuizzes = [
        { id: 1, title: 'Đề kiểm tra chương 1', status: 'published', attempts: 12, question_count: 10, categoryName: 'Toán', quiz_type: 'exam', join_code: 'ABC123', join_enabled: 1 },
        { id: 2, title: 'Đề kiểm tra chương 2', status: 'draft', attempts: 0, question_count: 8, categoryName: 'Toán' },
        { id: 3, title: 'Đề kiểm tra chương 3', status: 'closed', attempts: 5, question_count: 12, categoryName: 'Toán' },
        { id: 4, title: 'Đề không hiển thị', status: 'published', attempts: 3, question_count: 6, categoryName: 'Toán' },
    ];

    render(
        <OverviewPanel
            stats={{
                quizzes: 4,
                students: 18,
                questions: 32,
                avgScore: 84,
                attempts: 17,
                published: 2,
                drafts: 1,
                weeklyComparison: {
                    quizzes: { current: 3, previous: 1 },
                    students: { current: 8, previous: 5 },
                    questions: { current: 12, previous: 4 },
                    attempts: { current: 17, previous: 10 },
                    avgScore: { current: 84, previous: 79 },
                },
                questionAnalysis: {
                    difficultyDistribution: [{ difficulty: 'easy', count: 20, percentage: 62.5 }],
                    categories: [{ categoryId: 1, label: 'Toán', totalQuestions: 20 }],
                },
            }}
            recentQuizzes={recentQuizzes}
            onNavigate={onNavigate}
            onQuizAction={onQuizAction}
        />,
    );

    expect(screen.getByRole('navigation', { name: 'Thao tác nhanh' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tổng quan Học vụ & Khảo thí' })).toBeInTheDocument();
    expect(screen.getByText('Theo dõi nhiệm vụ chuyên môn học kỳ, tiến độ ca thi các lớp phụ trách và chất lượng ngân hàng câu hỏi CLO.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Học phần & Nhiệm vụ chuyên môn' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ca thi các lớp phụ trách' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Phân tích Ngân hàng Câu hỏi & Cấu trúc Độ khó' })).toBeInTheDocument();
    expect(screen.getByText('Tỷ trọng độ khó câu hỏi')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Dễ: 20/ })).toBeInTheDocument();
    expect(screen.getByText('Sinh viên & Lượt nộp')).toBeInTheDocument();
    expect(screen.getByText('2 ca đang mở · 1 bản nháp')).toBeInTheDocument();
    expect(screen.getByText('Đề kiểm tra chương 3')).toBeInTheDocument();
    expect(screen.getByText('Đề không hiển thị')).toBeInTheDocument();
    expect(screen.queryByText('Sẵn sàng ra đề từ ngân hàng hiện có')).not.toBeInTheDocument();
    expect(screen.queryByText('CẦN XỬ LÝ')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ngân hàng câu hỏi/i }));
    expect(onNavigate).toHaveBeenCalledWith('questions');

    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả Đề kiểm tra chương 1' }));
    expect(onQuizAction).toHaveBeenCalledWith('results', recentQuizzes[0]);
});
