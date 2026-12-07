import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import AuditLogPanel from '@/features/admin/security/ui/AuditLogPanel';
import {
    formatAuditDateGroup,
    getAuditActionMeta,
    getAuditIpDisplay,
    getAuditRoleMeta,
    getAuditTarget,
} from '@/features/admin/security/lib/auditDisplay';
import { mockApi } from './testUtils';

test('audit log humanizes actions, targets and groups repeated dates', async () => {
    const refreshDashboard = vi.fn();
    mockApi([
        {
            url: '/api/admin/activity-logs',
            method: 'GET',
            body: {
                data: [
                    {
                        id: 3,
                        action: 'admin_2fa_disabled',
                        targetType: 'user',
                        targetId: 1,
                        targetName: 'Nguyễn Văn An',
                        targetEmail: 'admin@example.com',
                        userName: 'Nguyễn Văn An',
                        userEmail: 'admin@example.com',
                        userRole: 'admin',
                        ipAddress: '::1',
                        details: {},
                        createdAt: '2026-08-01T07:29:36.000Z',
                    },
                    {
                        id: 2,
                        action: 'admin_2fa_setup_started',
                        targetType: 'user',
                        targetId: 1,
                        targetName: 'Nguyễn Văn An',
                        targetEmail: 'admin@example.com',
                        userName: 'Nguyễn Văn An',
                        userEmail: 'admin@example.com',
                        userRole: 'admin',
                        ipAddress: '127.0.0.1',
                        details: {},
                        createdAt: '2026-08-01T06:10:00.000Z',
                    },
                    {
                        id: 1,
                        action: 'category_created',
                        targetType: 'category',
                        targetId: 9,
                        targetName: 'Công nghệ',
                        targetEmail: null,
                        userName: 'Nguyễn Văn An',
                        userEmail: 'admin@example.com',
                        userRole: 'admin',
                        ipAddress: '127.0.0.1',
                        details: { name: 'Công nghệ' },
                        createdAt: '2026-07-31T06:00:00.000Z',
                    },
                ],
                actions: [
                    { action: 'admin_2fa_disabled', total: 1 },
                    { action: 'admin_2fa_setup_started', total: 1 },
                    { action: 'category_created', total: 1 },
                ],
                pagination: { page: 1, totalPages: 1, total: 3 },
            },
        },
    ]);

    const { container } = render(<AuditLogPanel onRefreshDashboard={refreshDashboard} />);
    const table = await screen.findByRole('table');

    expect(container.querySelectorAll('.admin-audit-date-row')).toHaveLength(2);
    expect(within(table).getByText('Vô hiệu hóa 2FA')).toHaveClass('admin-audit-action--danger');
    expect(within(table).getByText('Bắt đầu thiết lập 2FA')).toHaveClass('admin-audit-action--info');
    expect(within(table).getByText('Tạo danh mục')).toHaveClass('admin-audit-action--success');
    expect(within(table).getAllByText('Nguyễn Văn An').length).toBeGreaterThan(0);
    expect(within(table).getAllByText('admin@example.com').length).toBeGreaterThan(0);
    expect(within(table).getAllByText('Quản trị viên')).toHaveLength(3);
    expect(within(table).queryByText('user #1')).not.toBeInTheDocument();
    expect(within(table).getAllByText('Thiết bị cục bộ')).toHaveLength(3);
    expect(within(table).queryByText('::1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật số liệu/i }));
    await waitFor(() => expect(refreshDashboard).toHaveBeenCalledOnce());
});

test('audit display helpers preserve useful fallbacks', () => {
    expect(getAuditActionMeta('admin_2fa_enabled')).toEqual({ label: 'Kích hoạt 2FA', tone: 'success' });
    expect(getAuditTarget({ targetType: 'category', targetId: 7, details: { name: 'Tiếng Anh' } })).toEqual({
        label: 'Tiếng Anh',
        description: 'Danh mục #7',
    });
    expect(getAuditIpDisplay('::ffff:127.0.0.1')).toEqual({ label: 'Thiết bị cục bộ', isLocal: true });
    expect(getAuditIpDisplay('::ffff:192.168.1.20')).toEqual({ label: '192.168.1.20', isLocal: false });
    expect(getAuditRoleMeta('student')).toEqual({ label: 'Sinh viên', tone: 'student' });
    expect(formatAuditDateGroup('2026-08-21T12:00:00', new Date('2026-08-21T18:00:00'))).toContain('Hôm nay');
});
