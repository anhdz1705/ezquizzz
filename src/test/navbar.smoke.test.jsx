import { test, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import Navbar from '@/widgets/navbar';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

test('Navbar cho khách hiển thị đủ link công khai', async () => {
    renderWithProviders(<Navbar />, { route: '/', routes: DEFAULT_API_ROUTES });

    for (const label of ['Tính năng', 'Giới thiệu', 'Đánh giá', 'FAQ', 'Liên hệ']) {
        expect((await screen.findAllByText(label)).length).toBeGreaterThan(0);
    }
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
