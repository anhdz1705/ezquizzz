import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import SecurityPanel from '@/features/admin/security/ui/SecurityPanel';
import { mockApi } from './testUtils';

test('admin security presents 2FA warning and sessions as a unified list', async () => {
    mockApi([
        {
            url: '/api/auth/2fa/status',
            body: { enabled: false },
        },
        {
            url: '/api/auth/sessions',
            body: {
                data: [
                    {
                        id: 'current-session',
                        current: true,
                        userAgent: 'Mozilla/5.0 Chrome/120.0',
                        ipAddress: '::1',
                        lastUsedAt: '2026-08-21T07:00:00.000Z',
                    },
                    {
                        id: 'other-session',
                        current: false,
                        userAgent: 'Mozilla/5.0 Firefox/140.0',
                        ipAddress: '192.168.1.20',
                        lastUsedAt: '2026-08-20T07:00:00.000Z',
                    },
                ],
            },
        },
    ]);

    const { container } = render(<SecurityPanel />);

    expect(await screen.findByText('Chưa bật')).toHaveClass('is-off');
    expect(await screen.findByText(/Thiết bị cục bộ/)).toBeInTheDocument();
    expect(screen.getByText('Phiên hiện tại')).toBeInTheDocument();
    expect(screen.getByText(/192\.168\.1\.20/)).toBeInTheDocument();

    const sessionList = container.querySelector('.auth-session-manager__list');
    expect(sessionList).toBeInTheDocument();
    expect(sessionList.querySelectorAll('.auth-session-manager__item')).toHaveLength(2);
    expect(within(sessionList).getByRole('button', { name: /Thu hồi/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thiết lập ứng dụng TOTP/i }).querySelector('svg')).toBeTruthy();
});
