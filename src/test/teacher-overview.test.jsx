import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import OverviewPanel from '@/features/teacher/overview/ui/OverviewPanel';

test('Teacher Overview hiển thị việc cần làm theo vai trò, ca thi gần đây và cơ cấu độ khó', () => {
    const onNavigate = vi.fn();
    const onQuizAction = vi.fn();
    const recentQuizzes = [
        { id: 1, title: 'Đề kiểm tra chương 1', status: 'published', attempts: 12, question_count: 10, courseCode: 'CS101', courseName: 'Lập trình cơ bản', resultsReleased: false, highViolationCount: 1 },
        { id: 2, title: 'Đề kiểm tra chương 2', status: 'draft', attempts: 0, question_count: 8, courseCode: 'CS101', courseName: 'Lập trình cơ bản' },
        { id: 3, title: 'Đề kiểm tra chương 3', status: 'closed', attempts: 5, question_count: 12, courseCode: 'CS101', courseName: 'Lập trình cơ bản', resultsReleased: true },
        { id: 4, title: 'Đề kiểm tra chương 4', status: 'published', attempts: 3, question_count: 6, courseCode: 'CS101', courseName: 'Lập trình cơ bản', resultsReleased: true },
    ];

    render(
        <OverviewPanel
            stats={{
                quizzes: 4,
                students: 18,
                questions: 32,
                approvedQuestions: 28,
                pendingQuestions: 4,
                avgScore: 84,
                attempts: 17,
                published: 2,
                drafts: 1,
                roleFlags: {
                    canAuthor: true,
                    canReview: true,
                    canTeach: true,
                },
                workQueue: {
                    needsRevisionQuestions: 2,
                    pendingReviewToApprove: 5,
                    authorCoursesUnderQuota: 1,
                    authorUnderQuotaCodes: ['CS101'],
                    missingQuotaQuestions: 6,
                    liveQuizzes: 2,
                    unreleasedQuizzes: 1,
                    highViolationQuizzes: 1,
                    highViolationAttempts: 2,
                },
                questionAnalysis: {
                    difficultyDistribution: [{ difficulty: 'easy', count: 20, percentage: 62.5 }],
                    courses: [{ courseId: 1, label: 'CS101 — Lập trình cơ bản', totalQuestions: 20 }],
                },
            }}
            recentQuizzes={recentQuizzes}
            onNavigate={onNavigate}
            onQuizAction={onQuizAction}
        />,
    );

    expect(screen.getByRole('navigation', { name: 'Thao tác nhanh' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tổng quan Học vụ & Khảo thí' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Việc cần làm hôm nay' })).toBeInTheDocument();
    expect(screen.getByText('Câu hỏi chờ thẩm định')).toBeInTheDocument();
    expect(screen.getByText('Câu hỏi cần chỉnh sửa')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Học phần & Nhiệm vụ chuyên môn' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ca thi các lớp phụ trách' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Phân tích Ngân hàng Câu hỏi & Cơ cấu Độ khó' })).toBeInTheDocument();
    expect(screen.getByText('Tỷ trọng độ khó câu hỏi')).toBeInTheDocument();
    expect(screen.getByText('Mức Dễ')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Dễ: 20/ })).toBeInTheDocument();
    expect(screen.getByText('Lượt nộp bài')).toBeInTheDocument();
    expect(screen.getByText('Chờ trả điểm')).toBeInTheDocument();
    expect(screen.getByText('1 cảnh báo cao')).toBeInTheDocument();
    expect(screen.getByText('Đề kiểm tra chương 3')).toBeInTheDocument();
    expect(screen.getByText('Đề kiểm tra chương 4')).toBeInTheDocument();

    const quickNav = screen.getByRole('navigation', { name: 'Thao tác nhanh' });
    fireEvent.click(within(quickNav).getByRole('button', { name: /Ngân hàng đề/i }));
    expect(onNavigate).toHaveBeenCalledWith('questions');

    fireEvent.click(within(quickNav).getByRole('button', { name: /Phản biện/i }));
    expect(onNavigate).toHaveBeenCalledWith('question-review');

    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả Đề kiểm tra chương 1' }));
    expect(onQuizAction).toHaveBeenCalledWith('results', recentQuizzes[0]);
});
