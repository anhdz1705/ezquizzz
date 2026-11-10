import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AppRoutes } from '../App';
import { TABS } from '@/widgets/admin-dashboard-shell/model/tabs';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

test('Admin Portal đã loại bỏ hoàn toàn mục Danh mục và tự động chuyển ?tab=categories về Tổng quan', async () => {
    expect(TABS.some((tab) => tab.key === 'categories' || tab.label === 'Danh mục')).toBe(false);

    seedAuth('admin');
    renderWithProviders(<AppRoutes />, {
        route: '/admin/dashboard?tab=categories',
        routes: [
            ...DEFAULT_API_ROUTES,
            {
                url: '/api/admin/dashboard',
                method: 'GET',
                body: { stats: {}, attemptTrend: [], bloomDistribution: [], topClasses: [], recentActivities: [] },
            },
        ],
    });

    expect((await screen.findAllByText('Tổng quan đào tạo & khảo thí', {}, { timeout: 10000 })).length).toBeGreaterThan(0);
    expect(screen.queryByText('Danh mục')).not.toBeInTheDocument();
});
