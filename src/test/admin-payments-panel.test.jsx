import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import PaymentsPanel from '@/features/admin/payments/ui/PaymentsPanel';
import { mockApi } from './testUtils';

test('payment workspace formats financial data and uses the compact filter layout', async () => {
    mockApi([
        {
            url: '/api/admin/payments/summary',
            method: 'GET',
            body: {
                summary: {
                    successTransactions: 5,
                    pendingTransactions: 1,
                    failedTransactions: 1,
                    teacherProSubscriptions: 4,
                    organizationSubscriptions: 2,
                },
            },
        },
        {
            url: '/api/admin/payments',
            method: 'GET',
            body: {
                payments: [{
                    id: 17,
                    orderId: 'EZQUIZZZ-20260814-000017',
                    providerTransactionId: 'ZP-17',
                    teacherName: 'Nguyễn Văn An',
                    teacherEmail: 'teacher@example.com',
                    teacherAvatar: null,
                    planName: 'Teacher Pro',
                    planCode: 'teacher_pro',
                    amount: 400000,
                    provider: 'zalopay',
                    status: 'expired',
                    createdAt: '2026-08-14T07:00:00.000Z',
                    paidAt: null,
                }],
                pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
            },
        },
    ]);

    const { container } = render(<PaymentsPanel />);
    const table = await screen.findByRole('table');

    expect(container.querySelectorAll('.admin-payment-stat')).toHaveLength(5);
    expect(screen.getByText('Tìm kiếm')).toBeInTheDocument();
    expect(container.querySelectorAll('.admin-payments-filter-grid .admin-filter-field')).toHaveLength(6);
    expect(within(table).getByText('ZaloPay')).toBeInTheDocument();
    expect(within(table).getByText('Hết hạn')).toBeInTheDocument();
    expect(within(table).getByText('400.000đ')).toHaveClass('admin-payment-money-column');
    expect(within(table).getByRole('columnheader', { name: 'Số tiền' })).toHaveClass('admin-payment-money-column');
});
