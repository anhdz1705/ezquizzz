import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import CommunityContributionsPanel from '@/features/admin/community-moderation/ui/CommunityContributionsPanel';
import { mockApi } from './testUtils';

test('community moderation uses compact status tabs and aligned table content', async () => {
    const fetchMock = mockApi([
        {
            url: '/api/admin/community-contributions',
            method: 'GET',
            body: {
                data: [{
                    id: 11,
                    title: 'Kiểm tra React căn bản',
                    categoryName: 'Công nghệ',
                    teacherName: 'Nguyễn Văn An',
                    teacherEmail: 'teacher@example.com',
                    questionCount: 10,
                    difficulty: 'medium',
                    duration: 20,
                    communityStatus: 'pending',
                    submittedAt: '2026-08-14T07:00:00.000Z',
                    rewardGrantedAt: '2026-08-14T08:00:00.000Z',
                    rewardCredits: 5,
                }],
                stats: { pending: 1, approved: 5, rejected: 1, withdrawn: 0 },
                pagination: { page: 1, totalPages: 1, total: 1 },
            },
        },
    ]);

    const { container } = render(<CommunityContributionsPanel onChanged={vi.fn()} />);

    expect(await screen.findByText('Kiểm tra React căn bản')).toBeInTheDocument();
    const statusFilters = screen.getByRole('group', { name: /Lọc quiz theo trạng thái/i });
    expect(within(statusFilters).getAllByRole('button')).toHaveLength(4);
    expect(within(statusFilters).getByRole('button', { name: /Chờ duyệt/i })).toHaveAttribute('aria-pressed', 'true');
    expect(within(statusFilters).getByRole('button', { name: /Tất cả/i })).toBeInTheDocument();
    expect(container.querySelector('.admin-community-status-cell')).toHaveTextContent('+5 credits');
    expect(screen.getByText('Tìm kiếm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Làm mới/i })).not.toBeInTheDocument();

    fireEvent.click(within(statusFilters).getByRole('button', { name: /Đang công khai/i }));

    await waitFor(() => {
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes('status=approved'))).toBe(true);
    });
});
