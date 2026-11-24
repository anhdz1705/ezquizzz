import { expect, test } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../App';
import { renderWithProviders } from './testUtils';

test('Admin login unlocks the TOTP step after the password challenge', async () => {
    const { fetchMock } = renderWithProviders(<AppRoutes />, {
        route: '/admin/login',
        routes: [
            {
                url: '/api/auth/login',
                method: 'POST',
                status: 202,
                body: {
                    requiresTwoFactor: true,
                    challengeToken: 'signed-test-challenge',
                },
            },
            {
                url: '/api/auth/2fa/verify-login',
                method: 'POST',
                body: {
                    token: 'admin-access-token',
                    user: {
                        id: 1,
                        name: 'Admin',
                        email: 'admin@example.com',
                        role: 'admin',
                    },
                },
            },
        ],
    });
    const user = userEvent.setup();
    await user.type(await screen.findByPlaceholderText('admin@dau.edu.vn', {}, { timeout: 15000 }), 'admin@example.com');
    await user.type(screen.getByPlaceholderText('Nhập mật khẩu'), 'StrongPassword123!');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const codeInput = await screen.findByPlaceholderText('000000', {}, { timeout: 15000 });
    expect(codeInput).toBeEnabled();
    await user.type(codeInput, '123456');
    const confirm = screen.getByRole('button', { name: 'Xác nhận mã TOTP' });
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    await waitFor(() => {
        const verificationCall = fetchMock.mock.calls.find(([url]) => (
            String(url).includes('/api/auth/2fa/verify-login')
        ));
        expect(verificationCall).toBeTruthy();
        expect(JSON.parse(verificationCall[1].body)).toEqual({
            challengeToken: 'signed-test-challenge',
            code: '123456',
        });
    });
}, 30000);
