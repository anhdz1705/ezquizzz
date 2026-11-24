import { test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminDashboardShell from '@/widgets/admin-dashboard-shell';
import TeacherDashboardShell from '@/widgets/teacher-dashboard-shell';
import StudentDashboardShell from '@/widgets/student-dashboard-shell';

const portalCases = [
    {
        label: 'Admin',
        openLabel: 'Mở menu Admin',
        tabLabel: 'Giảng viên',
        expectedTab: 'users-teachers',
        render: (onTabChange) => <AdminDashboardShell user={{ name: 'Admin' }} activeTab="overview" onTabChange={onTabChange}>Nội dung</AdminDashboardShell>,
    },
    {
        label: 'Teacher',
        openLabel: 'Mở menu giảng viên',
        tabLabel: 'Ngân hàng câu hỏi',
        expectedTab: 'questions',
        render: (onTabChange) => <TeacherDashboardShell user={{ name: 'Teacher' }} activeTab="overview" onTabChange={onTabChange}>Nội dung</TeacherDashboardShell>,
    },
    {
        label: 'Student',
        openLabel: 'Mở menu sinh viên',
        tabLabel: 'Bài thi & Tự luyện',
        expectedTab: 'quizzes',
        render: (onTabChange) => <StudentDashboardShell user={{ name: 'Student', studentCode: '22520001' }} activeTab="overview" onTabChange={onTabChange}>Nội dung</StudentDashboardShell>,
    },
];

test.each(portalCases)('$label shell closes the mobile navigation by Escape or tab selection', async ({ openLabel, tabLabel, expectedTab, render: renderShell }) => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();
    const { container } = render(renderShell(onTabChange));
    const sidebar = container.querySelector('.portal-sidebar');

    expect(sidebar).not.toHaveClass('is-mobile-open');

    await user.click(screen.getByRole('button', { name: openLabel }));
    expect(sidebar).toHaveClass('is-mobile-open');
    expect(screen.getAllByRole('button', { name: /Đóng menu/i }).length).toBeGreaterThan(0);

    await user.keyboard('{Escape}');
    expect(sidebar).not.toHaveClass('is-mobile-open');

    await user.click(screen.getByRole('button', { name: openLabel }));
    await user.click(screen.getByRole('button', { name: tabLabel }));
    expect(onTabChange).toHaveBeenCalledWith(expectedTab);
    expect(sidebar).not.toHaveClass('is-mobile-open');
});
