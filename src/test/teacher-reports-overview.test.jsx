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

test('Chi tiết báo cáo phân biệt trạng thái với hành động và đưa bảng học viên về toàn chiều rộng', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    const detailReportResponse = {
        ...reportResponse,
        data: reportResponse.data.map((quiz) => (
            quiz.id === 1 ? { ...quiz, results_released: 1 } : quiz
        )),
    };
    const { container } = renderWithProviders(
        <ReportPanel initialQuizId="1" />,
        {
            route: '/teacher/dashboard?tab=reports',
            routes: [
                { url: '/api/teacher/reports?', body: detailReportResponse },
                {
                    url: '/api/teacher/reports/1/attempts',
                    body: {
                        data: [{
                            id: 101,
                            name: 'Nguyễn Minh Anh',
                            email: 'minh.anh.long.email@example.com',
                            score: 75,
                            time_taken_seconds: 320,
                            result: 'passed',
                            violation_level: 'none',
                            submitted_at: '2026-08-11T08:00:00.000Z',
                        }],
                        versions: [{ version: 1, label: 'Phiên bản 1', attemptCount: 1 }],
                        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
                    },
                },
                {
                    url: '/api/teacher/reports/1/question-stats',
                    body: {
                        data: [{
                            id: 201,
                            content: 'Đâu là đặc điểm quan trọng của lập trình hướng đối tượng?',
                            wrong_count: 2,
                            answered_count: 3,
                            wrong_rate: 67,
                        }],
                    },
                },
                {
                    url: '/api/teacher/reports/1/security',
                    body: { summary: {}, attempts: [] },
                },
            ],
        }
    );

    expect(await screen.findByRole('heading', { name: 'Chi tiết bài thi: Kiểm tra Java căn bản' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quay lại danh sách báo cáo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đã trả điểm' })).not.toBeInTheDocument();
    expect(screen.getByText('Đã trả điểm')).toHaveClass('teacher-release-status--released');
    expect(await screen.findByRole('heading', { name: 'Danh sách học viên' })).toBeInTheDocument();
    expect(screen.getByText('minh.anh.long.email@example.com')).toBeInTheDocument();
    expect(screen.getByText('75.00/100')).toHaveClass('teacher-attempts-table__score');
    expect(container.querySelector('.teacher-report-results-analytics')).toBeInTheDocument();
    expect(container.querySelector('.teacher-report-stat-bar')).toBeInTheDocument();
    expect(container.querySelector('.teacher-results-table-panel')).toBeInTheDocument();
    expect(container.querySelector('.teacher-wrong-progress i')).toHaveStyle({ width: '67%' });

    await user.click(screen.getByRole('button', { name: /Chống gian lận/i }));
    expect(await screen.findByText('Tổng phiên')).toBeInTheDocument();
    expect(container.querySelector('.teacher-report-stat-bar')).not.toBeInTheDocument();
});
