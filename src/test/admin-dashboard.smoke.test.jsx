import { test, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../App';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

const ADMIN_TAB_LABELS = ['Tổng quan', 'Người dùng', 'Danh mục', 'Quiz cộng đồng', 'Giao dịch'];

test('Admin Dashboard render đủ 5 tab sidebar (import graph nguyên vẹn)', async () => {
    seedAuth('admin');
    renderWithProviders(<AppRoutes />, {
        route: '/admin/dashboard',
        routes: DEFAULT_API_ROUTES,
    });

    for (const label of ADMIN_TAB_LABELS) {
        // findAllByText: một label có thể xuất hiện ở cả sidebar lẫn topbar.
        expect((await screen.findAllByText(label, {}, { timeout: 15000 })).length).toBeGreaterThan(0);
    }
}, 30000);
