import { expect, test } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CommunityContributionPanel from '@/features/teacher/community-contributions/ui/CommunityContributionPanel';
import { renderWithProviders, seedAuth } from './testUtils';

const longAdminNote = 'Nội dung cần bổ sung nguồn tham khảo, sửa lại hai phương án gây nhiễu và diễn đạt rõ hơn mục tiêu đánh giá trước khi gửi duyệt lại.';

test('Đóng góp cộng đồng có thống kê, tìm lọc và phản hồi Admin an toàn với nội dung dài', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    const { container } = renderWithProviders(<CommunityContributionPanel />, {
        route: '/teacher/dashboard?tab=community',
        routes: [
            {
                url: '/api/teacher/community-contributions',
                body: {
                    data: [
                        {
                            id: 1,
                            title: 'Quiz Java nâng cao',
                            categoryName: 'Công nghệ',
                            difficulty: 'hard',
                            questionCount: 10,
                            attemptCount: 4,
                            duration: 20,
                            communityStatus: 'rejected',
                            adminNote: longAdminNote,
                        },
                        {
                            id: 2,
                            title: 'English Basics',
                            categoryName: 'Tiếng Anh',
                            difficulty: 'easy',
                            questionCount: 5,
                            attemptCount: 2,
                            duration: 10,
                            communityStatus: 'approved',
                        },
                    ],
                    stats: { total: 2, pending: 0, approved: 1, rejected: 1 },
                    minimumQuestions: 3,
                    approvalRewardCredits: 5,
                },
            },
        ],
    });

    expect(await screen.findByRole('table', { name: 'Danh sách quiz đóng góp cộng đồng' })).toBeInTheDocument();
    expect(screen.queryByText('Thư viện cộng đồng')).not.toBeInTheDocument();
    expect(screen.getByText('Danh sách đóng góp')).toBeInTheDocument();
    const filterToolbar = screen.getByRole('search', { name: 'Tìm kiếm và lọc quiz đóng góp' });
    expect(within(filterToolbar).getByText('Tìm kiếm')).toBeInTheDocument();
    expect(within(filterToolbar).getByText('Trạng thái duyệt')).toBeInTheDocument();
    expect(container.querySelectorAll('.teacher-community-stat')).toHaveLength(4);
    expect(container.querySelector('.teacher-community-guidelines')?.children).toHaveLength(2);
    expect(screen.getByTitle(longAdminNote)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt lại/ })).toHaveClass('teacher-community-submit');

    const statusFilter = screen.getByLabelText('Lọc theo trạng thái duyệt');
    await user.selectOptions(statusFilter, 'approved');
    expect(screen.queryByText('Quiz Java nâng cao')).not.toBeInTheDocument();
    expect(screen.getByText('English Basics')).toBeInTheDocument();
    expect(screen.getByText('1/2 quiz')).toBeInTheDocument();

    await user.selectOptions(statusFilter, 'all');
    await user.type(screen.getByLabelText('Tìm quiz đóng góp'), 'Java');
    expect(screen.getByText('Quiz Java nâng cao')).toBeInTheDocument();
    expect(screen.queryByText('English Basics')).not.toBeInTheDocument();
});
