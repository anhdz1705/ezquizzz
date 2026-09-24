import { test, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import Navbar from '@/widgets/navbar';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

test('Navbar cho khách hiển thị đủ link công khai', async () => {
    renderWithProviders(<Navbar />, { route: '/', routes: DEFAULT_API_ROUTES });

    for (const label of ['Tính năng', 'Bảng giá', 'Giới thiệu', 'FAQ', 'Liên hệ']) {
        expect((await screen.findAllByText(label)).length).toBeGreaterThan(0);
    }
});

test('Navbar cho giảng viên tải thông báo và hiển thị pill AI credits', async () => {
    seedAuth('teacher');
    const { fetchMock } = renderWithProviders(<Navbar />, {
        route: '/teacher/dashboard',
        routes: [
            { url: '/api/notifications', body: { data: [], unreadCount: 2 } },
            {
                url: '/api/teacher/subscription/me',
                body: {
                    success: true,
                    subscription: { planCode: 'teacher_pro', planName: 'Teacher Pro', remainingCredits: 123 },
                },
            },
        ],
    });

    // Tên user hiển thị trên chip hồ sơ.
    expect((await screen.findAllByText('Giảng viên Smoke')).length).toBeGreaterThan(0);

    // Đã gọi API thông báo + subscription (pill credits chỉ dành cho teacher).
    await waitFor(() => {
        const urls = fetchMock.mock.calls.map(([input]) => String(input));
        expect(urls.some((url) => url.includes('/api/notifications'))).toBe(true);
        expect(urls.some((url) => url.includes('/api/teacher/subscription/me'))).toBe(true);
    });

    // Credits được format hiển thị.
    expect((await screen.findAllByText('123')).length).toBeGreaterThan(0);
});

test('Navbar cho giảng viên gói Organization hiển thị badge ORG và avatar shell org', async () => {
    seedAuth('teacher');
    renderWithProviders(<Navbar />, {
        route: '/teacher/dashboard',
        routes: [
            { url: '/api/notifications', body: { data: [], unreadCount: 0 } },
            {
                url: '/api/teacher/subscription/me',
                body: {
                    success: true,
                    subscription: { planCode: 'organization', planName: 'Organization', remainingCredits: 1800 },
                },
            },
        ],
    });

    expect(await screen.findByTitle('Tài khoản Tổ chức (Organization)')).toBeInTheDocument();
});
