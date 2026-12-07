import { test, expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import Navbar from '@/widgets/navbar';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

test('Navbar cho khách không còn link công khai hay nút Đăng nhập hệ thống và logo trỏ về /login', async () => {
    renderWithProviders(<Navbar />, { route: '/login', routes: DEFAULT_API_ROUTES });

    const logoLink = await screen.findByRole('link', { name: /Logo Hệ thống Khảo thí/i });
    expect(logoLink).toHaveAttribute('href', '/login');

    for (const label of ['Tính năng', 'Giới thiệu', 'Quy chế & FAQ', 'Liên hệ', 'Đăng nhập hệ thống']) {
        expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /Mở menu/i })).not.toBeInTheDocument();
});

test('Navbar cho giảng viên tải thông báo, hiển thị thông báo phân công vai trò và đóng bằng Escape', async () => {
    seedAuth('teacher');
    const { fetchMock } = renderWithProviders(<Navbar />, {
        route: '/teacher/dashboard',
        routes: [
            {
                url: '/api/notifications',
                body: {
                    data: [
                        {
                            id: 101,
                            title: 'Phân công vai trò: Người tạo ngân hàng câu hỏi',
                            message: 'Bạn vừa được phân công vai trò "Người tạo ngân hàng câu hỏi" cho học phần [DBS201] Hệ cơ sở dữ liệu.',
                            type: 'info',
                            link: '/teacher/dashboard?tab=questions',
                            isRead: false,
                            createdAt: new Date().toISOString(),
                        },
                    ],
                    unreadCount: 1,
                },
            },
            { url: '/api/notifications/101/read', method: 'PUT', body: { success: true } },
        ],
    });

    // Tên user và nút thông báo hiển thị trên thanh điều hướng.
    expect((await screen.findAllByText('Giảng viên Smoke')).length).toBeGreaterThan(0);
    const bellButtons = screen.getAllByRole('button', { name: 'Thông báo' });
    expect(bellButtons.length).toBeGreaterThan(0);

    // Đã gọi API thông báo (không còn gọi subscription SaaS cũ).
    await waitFor(() => {
        const urls = fetchMock.mock.calls.map(([input]) => String(input));
        expect(urls.some((url) => url.includes('/api/notifications'))).toBe(true);
        expect(urls.some((url) => url.includes('/api/teacher/subscription'))).toBe(false);
    });

    // Mở dropdown thông báo -> thấy thông báo phân công vai trò
    fireEvent.click(bellButtons[0]);
    expect((await screen.findAllByText(/Phân công vai trò: Người tạo ngân hàng câu hỏi/i)).length).toBeGreaterThan(0);

    // Bấm Escape đóng dropdown sạch sẽ
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
        expect(screen.queryByText(/Phân công vai trò: Người tạo ngân hàng câu hỏi/i)).not.toBeInTheDocument();
    });
});
