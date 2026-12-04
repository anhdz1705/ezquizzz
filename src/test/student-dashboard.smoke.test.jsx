import { test, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../App';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

const STUDENT_TAB_LABELS = [
    'Tổng quan',
    'Bài thi học phần',
    'Bảng điểm & Lịch sử',
    'Hồ sơ sinh viên',
];

test('Student Dashboard render đủ 4 tab học vụ đã gộp Bảng điểm & Lịch sử và không còn Smart Review hay Quiz công khai', async () => {
    seedAuth('student');
    renderWithProviders(<AppRoutes />, {
        route: '/dashboard',
        routes: DEFAULT_API_ROUTES,
    });

    for (const label of STUDENT_TAB_LABELS) {
        expect((await screen.findAllByText(label, {}, { timeout: 15000 })).length).toBeGreaterThan(0);
    }

    expect(screen.queryByText('Ôn tập thông minh')).not.toBeInTheDocument();
    expect(screen.queryByText('Quiz công khai')).not.toBeInTheDocument();
}, 30000);
