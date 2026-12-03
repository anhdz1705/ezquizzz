import { test, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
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

test('Navbar cho giảng viên tải thông báo và hiển thị thông tin giảng viên học thuật', async () => {
    seedAuth('teacher');
    const { fetchMock } = renderWithProviders(<Navbar />, {
        route: '/teacher/dashboard',
        routes: [
            { url: '/api/notifications', body: { data: [], unreadCount: 2 } },
        ],
    });

    // Tên user và nút thông báo hiển thị trên thanh điều hướng.
    expect((await screen.findAllByText('Giảng viên Smoke')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument();

    // Đã gọi API thông báo (không còn gọi subscription SaaS cũ).
    await waitFor(() => {
        const urls = fetchMock.mock.calls.map(([input]) => String(input));
        expect(urls.some((url) => url.includes('/api/notifications'))).toBe(true);
        expect(urls.some((url) => url.includes('/api/teacher/subscription'))).toBe(false);
    });
});
