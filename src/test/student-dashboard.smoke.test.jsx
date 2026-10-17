import { test, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../App';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

const STUDENT_TAB_LABELS = ['Tổng quan', 'Bài kiểm tra', 'Ôn tập', 'Lịch sử', 'Hồ sơ'];

test('Student Dashboard render đủ 5 tab sidebar (import graph nguyên vẹn)', async () => {
    seedAuth('student');
    renderWithProviders(<AppRoutes />, {
        route: '/dashboard',
        routes: DEFAULT_API_ROUTES,
    });

    for (const label of STUDENT_TAB_LABELS) {
        // findAllByText: một label có thể xuất hiện ở nhiều vị trí (sidebar + heading).
        expect((await screen.findAllByText(label, {}, { timeout: 15000 })).length).toBeGreaterThan(0);
    }
}, 30000);
