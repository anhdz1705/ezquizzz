import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import UsersPanel from '@/features/admin/users/ui/UsersPanel';
import { mockApi } from './testUtils';

test('bảng người dùng đặt hành động khóa trong menu ba chấm', async () => {
    const onChanged = vi.fn();
    const fetchMock = mockApi([
        {
            url: '/api/admin/users/7/status',
            method: 'PATCH',
            body: { message: 'Đã khóa tài khoản.' },
        },
        {
            url: '/api/admin/users',
            method: 'GET',
            body: {
                data: [{
                    id: 7,
                    name: 'Nguyễn Văn A',
                    email: 'teacher@example.com',
                    role: 'teacher',
                    status: 'active',
                    quiz_count: 12,
                    attempt_count: 0,
                    last_login_at: '2026-08-14T07:00:00.000Z',
                }],
                summary: { all: 1, student: 0, teacher: 1, locked: 0 },
                pagination: { page: 1, totalPages: 1, total: 1 },
            },
        },
    ]);

    const { container } = render(<UsersPanel onChanged={onChanged} />);
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(screen.getByText('Tìm kiếm')).toBeInTheDocument();
    expect(screen.getAllByText('Vai trò')).toHaveLength(2);
    expect(screen.getAllByText('Trạng thái')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Làm mới|Cập nhật số liệu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Khóa tài khoản/i })).not.toBeInTheDocument();
    expect(container.querySelector('.admin-users-table__numeric')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mở thao tác cho Nguyễn Văn A' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Khóa tài khoản/i }));

    await waitFor(() => {
        const patchCall = fetchMock.mock.calls.find(([url, options = {}]) => (
            String(url).includes('/api/admin/users/7/status') && options.method === 'PATCH'
        ));
        expect(JSON.parse(patchCall[1].body)).toEqual({ status: 'locked' });
    });
    expect(onChanged).toHaveBeenCalledOnce();
});
