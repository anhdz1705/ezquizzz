import { expect, test } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReportPanel from '@/features/teacher/reports/ui/ReportPanel';
import { renderWithProviders, seedAuth } from './testUtils';

const reportResponse = {
    data: [
        {
            id: 1,
            title: 'Kiểm tra Java căn bản',
            status: 'published',
            category_id: 10,
            category_name: 'Công nghệ',
            total_attempts: 10,
            unique_students: 8,
            average_score: 9.8,
            passed_attempts: 1,
        },
        {
            id: 2,
            title: 'English Advanced',
            status: 'published',
            category_id: 20,
            category_name: 'Tiếng Anh',
            total_attempts: 5,
            unique_students: 4,
            average_score: 90,
            passed_attempts: 5,
        },
        {
            id: 3,
            title: 'Bài thi chưa có lượt nộp',
            status: 'draft',
            category_id: 10,
            category_name: 'Công nghệ',
            total_attempts: 0,
            unique_students: 0,
            average_score: 0,
            passed_attempts: 0,
        },
    ],
    summary: {
        trends: { studentsCount: 12, attemptsCount: -2, averageScore: 3.1, passRate: -4 },
        trendLabels: {
            studentsCount: 'so với tháng trước',
            attemptsCount: 'so với tháng trước',
            averageScore: 'so với tháng trước',
            passRate: 'so với tháng trước',
        },
        range: { period: 'month' },
    },
};

test('Báo cáo thống kê có bộ lọc, xu hướng, biểu đồ và phân cấp dữ liệu bảng', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    const { container, fetchMock } = renderWithProviders(<ReportPanel />, {
        route: '/teacher/dashboard?tab=reports',
        routes: [{ url: '/api/teacher/reports?', body: reportResponse }],
    });

    expect(await screen.findByRole('heading', { name: 'Báo cáo & Thống kê' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Báo cáo & Thống kê' }).parentElement).toHaveClass('teacher-heading-text--portal-page');
    expect(screen.getByText('Tăng 12% so với tháng trước')).toBeInTheDocument();
    expect(screen.getByText('Giảm 2% so với tháng trước')).toBeInTheDocument();
    expect(screen.getByText('Tăng 3.1 điểm')).toBeInTheDocument();
    expect(container.querySelector('.teacher-report-summary-card--danger')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Biểu đồ thanh ngang lượt nộp theo bài thi' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Báo cáo theo bài thi' })).toBeInTheDocument();
    expect(screen.getByText('9.8/100')).toHaveClass('teacher-report-score--low');
    expect(screen.getByText('90/100')).toHaveClass('teacher-report-score--high');
    expect(screen.getByRole('button', { name: 'Xem chi tiết báo cáo Kiểm tra Java căn bản' })).toHaveClass('teacher-report-action');

    await user.selectOptions(screen.getByLabelText('Lọc báo cáo theo danh mục'), '20');
    expect(screen.queryByText('Kiểm tra Java căn bản')).not.toBeInTheDocument();
    expect(screen.getByText('English Advanced')).toBeInTheDocument();
    expect(screen.getAllByText('Theo bộ lọc hiện tại')).toHaveLength(4);

    await user.selectOptions(screen.getByLabelText('Lọc báo cáo theo thời gian'), '7d');
    await waitFor(() => {
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes('period=7d'))).toBe(true);
    });
});
