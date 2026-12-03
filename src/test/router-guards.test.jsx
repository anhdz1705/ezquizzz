import { test, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { AppRoutes } from '../App';
import LocationProbe from './LocationProbe';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

function renderAt(route) {
    return renderWithProviders(
        <>
            <AppRoutes />
            <LocationProbe />
        </>,
        { route, routes: DEFAULT_API_ROUTES }
    );
}

async function expectLocation(expected) {
    await waitFor(() => {
        expect(screen.getByTestId('location-probe').textContent).toBe(expected);
    });
}

test('khách vào /dashboard bị chuyển về /login kèm đường dẫn quay lại', async () => {
    renderAt('/dashboard');
    await expectLocation('/login||/dashboard');
});

test('khách vào /teacher/dashboard bị chuyển về /teacher/login, giữ nguyên query trong state.from', async () => {
    renderAt('/teacher/dashboard?tab=billing');
    await expectLocation('/teacher/login||/teacher/dashboard?tab=billing');
});

test('khách vào /admin/dashboard bị chuyển về /admin/login', async () => {
    renderAt('/admin/dashboard');
    await expectLocation('/admin/login||/admin/dashboard');
});

test('học viên vào khu giảng viên bị đưa về trang chủ theo vai trò (/dashboard)', async () => {
    seedAuth('student');
    renderAt('/teacher/dashboard');
    await expectLocation('/dashboard||');
});

test('giảng viên mở sâu trang làm bài bị chặn trước khi gọi API học viên', async () => {
    seedAuth('teacher');
    const { fetchMock } = renderAt('/quiz/7/play');

    await expectLocation('/teacher/dashboard||');
    expect(fetchMock.mock.calls.some(([url]) => (
        String(url).includes('/api/student-dashboard/quiz/7/start')
    ))).toBe(false);
});

test('admin mở mã tham gia dành cho học viên được đưa về dashboard đúng vai trò', async () => {
    seedAuth('admin');
    renderAt('/join/ABC123');
    await expectLocation('/admin/dashboard||');
});

test('giảng viên đã đăng nhập vào trang chủ được đưa thẳng tới /teacher/dashboard', async () => {
    seedAuth('teacher');
    renderAt('/');
    await expectLocation('/teacher/dashboard||');
});

test('admin vào đường dẫn không tồn tại được đưa về /admin/dashboard', async () => {
    seedAuth('admin');
    renderAt('/duong-dan-khong-ton-tai');
    await expectLocation('/admin/dashboard||');
});

test('khách vào đường dẫn gốc (/) được đưa thẳng vào cổng đăng nhập Sinh viên (/login)', async () => {
    renderAt('/');
    await expectLocation('/login||');
});

test('các đường dẫn công khai cũ (/features, /faq, /contact) đã bị gỡ và chuyển về /login', async () => {
    renderAt('/features');
    await expectLocation('/login||');
});

test('khách vào đường dẫn không tồn tại được đưa về /login', async () => {
    renderAt('/duong-dan-khong-ton-tai');
    await expectLocation('/login||');
});
