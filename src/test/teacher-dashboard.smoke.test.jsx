import { test, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../App';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

const TEACHER_TAB_LABELS = [
    'Tổng quan',
    'Học phần & CLO',
    'Lớp học phần',
    'Ngân hàng câu hỏi',
    'Quản lý bài thi',
    'Đóng góp cộng đồng',
    'Báo cáo thống kê',
    'Hồ sơ',
];

test('Teacher Dashboard render đủ các tab sidebar (import graph nguyên vẹn)', async () => {
    seedAuth('teacher');
    renderWithProviders(<AppRoutes />, {
        route: '/teacher/dashboard',
        routes: [
            ...DEFAULT_API_ROUTES,
            { url: '/api/teacher/dashboard', body: { success: true } },
        ],
    });

    // Trang lazy — chờ chunk nạp xong rồi kiểm tra từng label sidebar.
    // findAllByText: một label có thể xuất hiện ở nhiều vị trí (sidebar + heading).
    for (const label of TEACHER_TAB_LABELS) {
        expect((await screen.findAllByText(label, {}, { timeout: 25000 })).length).toBeGreaterThan(0);
    }
}, 45000);
