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
            course_id: 10,
            course_code: 'IT101',
            course_name: 'Lập trình Java',
            class_id: 101,
            class_code: 'IT101.N01',
            total_attempts: 10,
            unique_students: 8,
            average_score: 9.8,
            passed_attempts: 1,
        },
        {
            id: 2,
            title: 'English Advanced',
            status: 'published',
            course_id: 20,
            course_code: 'EN201',
            course_name: 'Tiếng Anh chuyên ngành',
            class_id: 201,
            class_code: 'EN201.N01',
            total_attempts: 5,
            unique_students: 4,
            average_score: 90,
            passed_attempts: 5,
        },
        {
            id: 3,
            title: 'Bài thi chưa có lượt nộp',
            status: 'draft',
            course_id: 10,
            course_code: 'IT101',
            course_name: 'Lập trình Java',
            class_id: null,
            class_code: null,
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
    expect(screen.getByText('Tăng 0.31 điểm')).toBeInTheDocument();
    expect(container.querySelector('.teacher-report-summary-card--danger')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Biểu đồ thanh ngang lượt nộp theo bài thi' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Báo cáo theo bài thi' })).toBeInTheDocument();
    expect(screen.getByText('0.98/10')).toHaveClass('teacher-report-score--low');
    expect(screen.getByText('9.00/10')).toHaveClass('teacher-report-score--high');
    expect(screen.getByRole('button', { name: 'Xem chi tiết báo cáo Kiểm tra Java căn bản' })).toHaveClass('teacher-report-action');

    const courseSelect = screen.getByLabelText('Lọc báo cáo theo học phần');
    expect(screen.getByText('Học phần', { selector: '.teacher-report-filter-field > span' })).toBeInTheDocument();
    expect(screen.queryByText(/danh mục/i)).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: '[EN201] Tiếng Anh chuyên ngành' })).toBeInTheDocument();

    await user.selectOptions(courseSelect, '20');
    expect(screen.queryByText('Kiểm tra Java căn bản')).not.toBeInTheDocument();
    expect(screen.getByText('English Advanced')).toBeInTheDocument();
    expect(screen.getAllByText('Theo bộ lọc hiện tại')).toHaveLength(4);

    await user.selectOptions(screen.getByLabelText('Lọc báo cáo theo thời gian'), '7d');
    await waitFor(() => {
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes('period=7d'))).toBe(true);
    });
});

test('Chi tiết báo cáo phân biệt trạng thái với hành động, hỗ trợ xuất Excel (.xlsx) và hiển thị kết quả thang 10', async () => {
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
                            student_code: '22520001',
                            class_code: 'IT101.N01',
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
    expect(screen.getByRole('button', { name: /Xuất Excel \(\.xlsx\)/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Danh sách sinh viên' })).toBeInTheDocument();
    expect(screen.getByText('minh.anh.long.email@example.com')).toBeInTheDocument();
    expect(screen.getByText('22520001')).toBeInTheDocument();
    expect(screen.getByText('7.50/10')).toHaveClass('teacher-attempts-table__score');
    expect(container.querySelector('.teacher-report-results-analytics')).toBeInTheDocument();
    expect(container.querySelector('.teacher-report-stat-bar')).toBeInTheDocument();
    expect(container.querySelector('.teacher-results-table-panel')).toBeInTheDocument();
    expect(container.querySelector('.teacher-wrong-progress i')).toHaveStyle({ width: '67%' });

    await user.click(screen.getByRole('button', { name: /Chống gian lận/i }));
    expect(await screen.findByText('Tổng phiên')).toBeInTheDocument();
    expect(container.querySelector('.teacher-report-stat-bar')).not.toBeInTheDocument();
});
